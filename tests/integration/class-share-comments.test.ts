// Teacher comments on files shared with a class (migration 0048, plan T9), against real migrated SQLite.
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import Database from "better-sqlite3";
import { applyLocalMigrations } from "../../script/migrations";

const state = vi.hoisted(() => ({ db: undefined as Database.Database | undefined }));
vi.mock("server-only", () => ({}));
vi.mock("@/db/client", () => ({
  rawRun: async (sql: string, ...params: unknown[]) => state.db!.prepare(sql).run(...params).changes,
  rawGet: async (sql: string, ...params: unknown[]) => state.db!.prepare(sql).get(...params),
  rawAll: async (sql: string, ...params: unknown[]) => state.db!.prepare(sql).all(...params),
}));
import {
  createClass,
  joinClass,
  leaveClass,
  setShareComment,
  shareCommentsFor,
  shareFileWithClass,
  unshareFromClass,
} from "../../src/db/queries/classes";

const now = Date.now();
const addUser = (id: number) =>
  state.db!.prepare("INSERT INTO users (id,email,username,name,password_hash,created_at) VALUES (?,?,?,?,?,?)")
    .run(id, `u${id}@example.test`, `user${id}`, `User ${id}`, "hash", now);
const addFile = (id: number, owner: number) =>
  state.db!.prepare("INSERT INTO files (id,user_id,name,mime_type,size,storage_key,created_at) VALUES (?,?,?,?,?,?,?)").run(id, owner, `f${id}.py`, "text/x-python", 10, `k${id}`, now);

let classId = 0;
beforeEach(async () => {
  state.db = new Database(":memory:");
  state.db.pragma("foreign_keys = ON");
  applyLocalMigrations(state.db);
  for (const id of [1, 2, 3, 4]) addUser(id);
  const made = await createClass(1, "Class 9A");
  if (!made.ok) throw new Error("class not made");
  classId = made.id;
  await joinClass(2, made.code);
  await joinClass(3, made.code);
  addFile(20, 2);
  addFile(30, 3);
  addFile(10, 1);
  expect((await shareFileWithClass(2, 20, classId)).ok).toBe(true);
  expect((await shareFileWithClass(3, 30, classId)).ok).toBe(true);
  expect((await shareFileWithClass(1, 10, classId)).ok).toBe(true);
});
afterEach(() => { state.db?.close(); });

describe("teacher comments on shared files", () => {
  it("lets the teacher comment and only the sharer read it", async () => {
    expect(await setShareComment(1, classId, 20, "Good loop. Try a function next.")).toBe(true);
    expect(await setShareComment(1, classId, 20, "Updated comment")).toBe(true);
    expect((await shareCommentsFor(1, classId)).get(20)).toBe("Updated comment");
    expect((await shareCommentsFor(2, classId)).get(20)).toBe("Updated comment");
    expect((await shareCommentsFor(3, classId)).size).toBe(0);
    expect((await shareCommentsFor(4, classId)).size).toBe(0);
  });

  it("refuses a learner, the teacher's own share and an unshared file", async () => {
    expect(await setShareComment(2, classId, 30, "Not mine to say")).toBe(false);
    expect(await setShareComment(1, classId, 10, "My own file")).toBe(false);
    expect(await setShareComment(1, classId, 99, "No such share")).toBe(false);
  });

  it("deletes with null, and goes with the share when unshared or the learner leaves", async () => {
    await setShareComment(1, classId, 20, "One");
    await setShareComment(1, classId, 30, "Two");
    expect(await setShareComment(1, classId, 20, null)).toBe(true);
    expect((await shareCommentsFor(1, classId)).has(20)).toBe(false);
    await setShareComment(1, classId, 20, "Again");
    await unshareFromClass("file", 2, 20, classId);
    await leaveClass(3, classId);
    expect(state.db!.prepare("SELECT COUNT(*) AS n FROM class_share_comments").get()).toEqual({ n: 0 });
  });
});
