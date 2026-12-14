// Class assignments (migration 0047, plan T8), against real migrated SQLite.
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
  MAX_CLASS_ASSIGNMENTS,
  addClassAssignment,
  assignmentsForLearner,
  createClass,
  deleteClass,
  joinClass,
  leaveClass,
  listClassAssignments,
  removeClassAssignment,
  solvedLabTasks,
} from "../../src/db/queries/classes";

const now = Date.now();
const addUser = (id: number) =>
  state.db!.prepare("INSERT INTO users (id,email,username,name,password_hash,created_at) VALUES (?,?,?,?,?,?)")
    .run(id, `u${id}@example.test`, `user${id}`, `User ${id}`, "hash", now);

beforeEach(() => {
  state.db = new Database(":memory:");
  state.db.pragma("foreign_keys = ON");
  applyLocalMigrations(state.db);
  for (const id of [1, 2, 3, 4]) addUser(id);
});
afterEach(() => { state.db?.close(); });

async function makeClass(teacher = 1) {
  const made = await createClass(teacher, "Class 9A");
  if (!made.ok) throw new Error("class not made");
  return made;
}
const lesson = (targetId: string, dueOn: string | null = null) => ({ kind: "lesson" as const, targetId, note: null, dueOn });

describe("class assignments", () => {
  it("adds and lists for the teacher and members, and refuses outsiders", async () => {
    const made = await makeClass();
    await joinClass(2, made.code);
    const added = await addClassAssignment(1, made.id, { kind: "lab", targetId: "l1", note: "Do the trace task", dueOn: "2026-12-20" });
    expect(added.ok).toBe(true);
    const forTeacher = await listClassAssignments(1, made.id);
    expect(forTeacher).toEqual([expect.objectContaining({ kind: "lab", targetId: "l1", note: "Do the trace task", dueOn: "2026-12-20" })]);
    expect(await listClassAssignments(2, made.id)).toEqual(forTeacher);
    expect(await listClassAssignments(3, made.id)).toBeNull();
  });

  it("refuses another teacher, a duplicate and the add past the limit", async () => {
    const made = await makeClass();
    expect(await addClassAssignment(2, made.id, lesson("l1"))).toEqual({ ok: false, reason: "not-teacher" });
    expect((await addClassAssignment(1, made.id, lesson("l1"))).ok).toBe(true);
    expect(await addClassAssignment(1, made.id, lesson("l1"))).toEqual({ ok: false, reason: "duplicate" });
    for (let index = 2; index <= MAX_CLASS_ASSIGNMENTS; index += 1) {
      expect((await addClassAssignment(1, made.id, lesson(`l${index}`))).ok).toBe(true);
    }
    expect(await addClassAssignment(1, made.id, lesson("one-more"))).toEqual({ ok: false, reason: "full" });
  });

  it("removes only for the class teacher, and goes with the class", async () => {
    const made = await makeClass();
    await joinClass(2, made.code);
    const added = await addClassAssignment(1, made.id, lesson("l1"));
    if (!added.ok) throw new Error("not added");
    expect(await removeClassAssignment(2, made.id, added.id)).toBe(false);
    expect(await removeClassAssignment(1, made.id, added.id)).toBe(true);
    await addClassAssignment(1, made.id, lesson("l2"));
    await deleteClass(1, made.id);
    expect(state.db!.prepare("SELECT COUNT(*) AS n FROM class_assignments").get()).toEqual({ n: 0 });
  });

  it("lists due work for a learner from classes they are still in", async () => {
    const made = await makeClass();
    await joinClass(2, made.code);
    await addClassAssignment(1, made.id, lesson("overdue", "2026-12-01"));
    await addClassAssignment(1, made.id, lesson("soon", "2026-12-20"));
    await addClassAssignment(1, made.id, lesson("later", "2027-02-01"));
    await addClassAssignment(1, made.id, lesson("undated"));
    const due = await assignmentsForLearner(2, "2026-12-14");
    expect(due.map((row) => row.targetId)).toEqual(["soon", "overdue"]);
    expect(due[0]).toMatchObject({ classId: made.id, className: "Class 9A" });
    await leaveClass(2, made.id);
    expect(await assignmentsForLearner(2, "2026-12-14")).toEqual([]);
  });

  it("reads solved Lab tasks for the teacher only, in chunks", async () => {
    const made = await makeClass();
    await joinClass(2, made.code);
    await joinClass(3, made.code);
    const insert = state.db!.prepare("INSERT INTO user_exercise_records (user_id, exercise_id, status, solved_at, created_at) VALUES (?,?,?,?,?)");
    const ids = Array.from({ length: 120 }, (_, index) => `lab:l1:t${index}`);
    insert.run(2, ids[0], "solved", now, now);
    insert.run(2, ids[110], "solved", now, now);
    insert.run(3, ids[1], "solution_revealed", now, now);
    insert.run(4, ids[0], "solved", now, now);
    const solved = await solvedLabTasks(1, made.id, ids);
    expect([...(solved?.get(2) ?? [])].sort()).toEqual([ids[0], ids[110]].sort());
    expect(solved?.has(3)).toBe(false);
    expect(solved?.has(4)).toBe(false);
    expect(await solvedLabTasks(2, made.id, ids)).toBeNull();
  });
});
