// Optional class board (migration 0049, plan T10), against real migrated SQLite.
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
import { classBoard, createClass, joinClass, removeClassMember, setClassBoard } from "../../src/db/queries/classes";

const SEASON = "2026-S3";
const now = Date.now();
const addUser = (id: number, name: string) =>
  state.db!.prepare("INSERT INTO users (id,email,username,name,password_hash,created_at) VALUES (?,?,?,?,?,?)")
    .run(id, `u${id}@example.test`, `user${id}`, name, "hash", now);
const award = (userId: number, amount: number, key: string) =>
  state.db!.prepare("INSERT INTO xp_ledger (user_id, amount, source, idempotency_key, created_at) VALUES (?,?,?,?,?)")
    .run(userId, amount, "lesson", key, Date.parse("2026-10-01T00:00:00Z"));

let made = { id: 0, code: "" };
beforeEach(async () => {
  state.db = new Database(":memory:");
  state.db.pragma("foreign_keys = ON");
  applyLocalMigrations(state.db);
  addUser(1, "Teacher Person");
  addUser(2, "Asha Rahman");
  addUser(3, "Babu Khan");
  addUser(4, "Chitra Das");
  addUser(5, "Outsider");
  const result = await createClass(1, "Class 9A");
  if (!result.ok) throw new Error("class not made");
  made = result;
  for (const id of [2, 3, 4]) await joinClass(id, made.code);
});
afterEach(() => { state.db?.close(); });

describe("class board", () => {
  it("is off by default and only the teacher can switch it", async () => {
    expect(await classBoard(1, made.id, SEASON)).toBeNull();
    expect(await setClassBoard(2, made.id, true)).toBe(false);
    expect(await classBoard(2, made.id, SEASON)).toBeNull();
    expect(await setClassBoard(1, made.id, true)).toBe(true);
    expect(await classBoard(2, made.id, SEASON)).not.toBeNull();
  });

  it("orders eligible members by season XP and hides opted-out, removed and outside learners", async () => {
    await setClassBoard(1, made.id, true);
    award(2, 10, "a");
    award(3, 30, "b");
    award(4, 20, "c");
    expect((await classBoard(1, made.id, SEASON))?.map((row) => [row.userId, row.xp])).toEqual([[3, 30], [4, 20], [2, 10]]);
    state.db!.prepare("UPDATE user_learning_stats SET included = 0 WHERE user_id = 4").run();
    await removeClassMember(1, made.id, 2);
    expect((await classBoard(3, made.id, SEASON))?.map((row) => row.userId)).toEqual([3]);
    expect(await classBoard(5, made.id, SEASON)).toBeNull();
  });
});
