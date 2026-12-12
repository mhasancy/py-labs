import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { queryFixture } from "../db/queries/fixture";

const state = vi.hoisted(() => ({ user: null as { id: number } | null, allowed: true, calls: [] as string[] }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/session", () => ({ currentUser: async () => state.user }));
vi.mock("@/lib/rate-limit", () => ({
  enforceRateLimit: async (action: string, identifier?: string) => {
    state.calls.push(`${action}:${identifier}`);
    return state.allowed;
  },
}));

const fixture = queryFixture("notes-export");
let GET: typeof import("../../src/app/notes/export/route").GET;
const stamp = Date.UTC(2026, 11, 10, 9, 0, 0);

beforeAll(async () => {
  const add = fixture.sqlite.prepare("INSERT INTO notes(user_id,lesson_id,body,updated_at) VALUES(?,?,?,?)");
  add.run(1, "variables-constants", "sep changes what goes between\u0007 printed values", stamp);
  add.run(1, "general", "Revise loops before the exam", stamp + 1000);
  add.run(2, "general", "Another learner's private note", stamp);
  ({ GET } = await import("../../src/app/notes/export/route"));
});
afterAll(async () => { await fixture.close(); });
beforeEach(() => { state.user = null; state.allowed = true; state.calls = []; });

describe("GET /notes/export (WI-25)", () => {
  it("answers a guest with 401 and no notes", async () => {
    const response = await GET();
    expect(response.status).toBe(401);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.text()).not.toContain("Revise loops");
  });

  it("gives a learner their own notes as one Markdown attachment", async () => {
    state.user = { id: 1 };
    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("text/markdown; charset=utf-8");
    expect(response.headers.get("content-disposition")).toMatch(/^attachment; filename="pylabs-notes-\d{4}-\d{2}-\d{2}\.md"$/);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    const text = await response.text();
    expect(text.match(/^## /gm)).toHaveLength(2);
    // Newest first, like the notes page.
    expect(text.indexOf("## General")).toBeLessThan(text.indexOf("## Variables"));
    expect(text).toContain("Revise loops before the exam");
    expect(text).toContain("sep changes what goes between printed values");
    expect(text).not.toContain("\u0007");
    expect(text).toMatch(/Page: <https?:\/\/[^>]+\/courses\/[^>]+>/);
    expect(text).not.toContain("Another learner");
    expect(state.calls).toEqual(["notesExport:1"]);
  });

  it("never shows one learner's notes to another", async () => {
    state.user = { id: 2 };
    const text = await (await GET()).text();
    expect(text.match(/^## /gm)).toHaveLength(1);
    expect(text).toContain("Another learner's private note");
    expect(text).not.toContain("Revise loops");
    expect(text).not.toContain("sep changes");
  });

  it("refuses over the hourly budget without reading notes", async () => {
    state.user = { id: 1 };
    state.allowed = false;
    const response = await GET();
    expect(response.status).toBe(429);
    expect(await response.text()).not.toContain("Revise loops");
  });
});
