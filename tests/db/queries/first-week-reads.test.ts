/** The two display reads behind the first-week checklist (plan V7), on real migrated SQLite. */
import { afterAll, describe, expect, it, vi } from "vite-plus/test";
import { queryFixture } from "./fixture";
vi.mock("server-only", () => ({}));
const fixture = queryFixture("first-week");
const files = await import("@/db/queries/files");
const classes = await import("@/db/queries/classes");
afterAll(() => fixture.close());

describe("first-week reads", () => {
  it("finds no file and no class for a new user", async () => {
    expect(await files.userHasAnyFile(4)).toBe(false);
    expect(await classes.userInAnyClass(4)).toBe(false);
  });

  it("sees a listed file", async () => {
    await files.insertFile({ userId: 4, name: "first.py", size: 4, mimeType: "text/plain", storageKey: "fixture/first-week", kind: "code" });
    expect(await files.userHasAnyFile(4)).toBe(true);
    expect(await files.userHasAnyFile(5)).toBe(false);
  });

  it("sees a class membership and a teacher with no membership", async () => {
    fixture.sqlite.prepare("INSERT INTO classes(id, teacher_id, name, code, created_at) VALUES(1, 5, 'Room 1', 'ROOMCD01', ?)").run(Date.now());
    expect(await classes.userInAnyClass(5)).toBe(true);
    expect(await classes.userInAnyClass(6)).toBe(false);
    fixture.sqlite.prepare("INSERT INTO class_members(class_id, user_id, joined_at) VALUES(1, 6, ?)").run(Date.now());
    expect(await classes.userInAnyClass(6)).toBe(true);
  });
});
