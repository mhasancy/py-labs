/** Real-SQLite tests for the admin's one-time reply to learner feedback (migration 0037). */
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import Database from "better-sqlite3";
import { applyLocalMigrations } from "../script/migrations";

process.env.PYLABS_DB = join(mkdtempSync(join(tmpdir(), "pylabs-feedback-reply-")), "test.db");
process.env.ALLOW_LOCAL_DATABASE = "1";
vi.mock("server-only", () => ({}));

const auth = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  requireRecentAuthentication: vi.fn(async () => {}),
}));
vi.mock("@/lib/session", () => auth);
vi.mock("@/lib/rate-limit", () => ({ enforceRateLimit: vi.fn(async () => true) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

let sqlite: Database.Database;
let actions: typeof import("@/app/actions/admin");
let learnerId: number;
let adminId: number;

const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
};
const feedbackFrom = (userId: number | null) =>
  Number(sqlite.prepare("INSERT INTO feedback (user_id, message, created_at) VALUES (?, 'Something broke', ?)").run(userId, Date.now()).lastInsertRowid);

beforeAll(async () => {
  sqlite = new Database(process.env.PYLABS_DB);
  applyLocalMigrations(sqlite);
  const add = sqlite.prepare("INSERT INTO users (email, username, name, password_hash, role, active, created_at) VALUES (?, ?, ?, 'hash', ?, 1, ?)");
  adminId = Number(add.run("admin@example.com", "admin", "Admin", "admin", Date.now()).lastInsertRowid);
  learnerId = Number(add.run("learner@example.com", "learner", "Learner", "learner", Date.now()).lastInsertRowid);
  actions = await import("@/app/actions/admin");
});

beforeEach(() => {
  auth.requireAdmin.mockReset();
  auth.requireAdmin.mockImplementation(async () => ({ id: adminId, role: "admin" }));
  auth.requireRecentAuthentication.mockClear();
});

describe("adminReplyToFeedback", () => {
  it("queues one message for the feedback's learner, linked to the feedback, after a recent sign-in", async () => {
    const feedbackId = feedbackFrom(learnerId);
    const result = await actions.adminReplyToFeedback(form({ feedbackId: String(feedbackId), body: "  Fixed in today's release.  " }));
    expect(result.ok).toBe(true);
    expect(auth.requireRecentAuthentication).toHaveBeenCalledWith("/admin/feedback");
    expect(sqlite.prepare("SELECT user_id, body, feedback_id, shown_at FROM user_messages WHERE feedback_id = ?").get(feedbackId)).toEqual({
      user_id: learnerId, body: "Fixed in today's release.", feedback_id: feedbackId, shown_at: null,
    });
    expect(sqlite.prepare("SELECT pending_messages FROM users WHERE id = ?").get(learnerId)).toEqual({ pending_messages: 1 });
  });

  it("refuses a non-admin before reading anything", async () => {
    auth.requireAdmin.mockImplementation(async () => { throw new Error("FORBIDDEN"); });
    await expect(actions.adminReplyToFeedback(form({ feedbackId: String(feedbackFrom(learnerId)), body: "Hi" }))).rejects.toThrow("FORBIDDEN");
  });

  it("refuses anonymous feedback, deleted feedback, a deleted learner and a bad body", async () => {
    const count = () => (sqlite.prepare("SELECT COUNT(*) AS n FROM user_messages").get() as { n: number }).n;
    const before = count();
    expect((await actions.adminReplyToFeedback(form({ feedbackId: String(feedbackFrom(null)), body: "Hi" }))).ok).toBe(false);
    expect((await actions.adminReplyToFeedback(form({ feedbackId: "987654", body: "Hi" }))).ok).toBe(false);
    expect((await actions.adminReplyToFeedback(form({ feedbackId: String(feedbackFrom(learnerId)), body: "   " }))).ok).toBe(false);
    expect((await actions.adminReplyToFeedback(form({ feedbackId: String(feedbackFrom(learnerId)), body: "x".repeat(2001) }))).ok).toBe(false);
    const orphan = feedbackFrom(learnerId);
    sqlite.prepare("UPDATE feedback SET user_id = NULL WHERE id = ?").run(orphan);
    expect((await actions.adminReplyToFeedback(form({ feedbackId: String(orphan), body: "Hi" }))).ok).toBe(false);
    expect(count()).toBe(before);
  });
});
