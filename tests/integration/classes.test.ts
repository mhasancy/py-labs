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
  MAX_CLASS_MEMBERS,
  MAX_LEARNER_CLASSES,
  MAX_TEACHER_CLASSES,
  classRoster,
  createClass,
  deleteClass,
  joinClass,
  leaveClass,
  listLearnerClasses,
  listTeacherClasses,
  removeClassMember,
  renewClassCode,
} from "../../src/db/queries/classes";

const now = Date.now();
const addUser = (id: number, name = `Learner ${id}`) =>
  state.db!.prepare("INSERT INTO users (id,email,username,name,password_hash,created_at) VALUES (?,?,?,?,?,?)")
    .run(id, `u${id}@example.test`, `user${id}`, name, "hash", now);

beforeEach(() => {
  state.db = new Database(":memory:");
  state.db.pragma("foreign_keys = ON");
  applyLocalMigrations(state.db);
  addUser(1, "Teacher");
  addUser(2, "Asha");
  addUser(3, "Babu");
});
afterEach(() => { state.db?.close(); });

async function makeClass(teacher = 1, name = "Class 9A") {
  const made = await createClass(teacher, name);
  if (!made.ok) throw new Error("class not made");
  return made;
}

describe("class codes", () => {
  it("creates classes with unique 8-character codes up to the teacher limit", async () => {
    const codes = new Set<string>();
    for (let index = 0; index < MAX_TEACHER_CLASSES; index += 1) codes.add((await makeClass(1, `Class ${index}`)).code);
    expect(codes.size).toBe(MAX_TEACHER_CLASSES);
    for (const code of codes) expect(code).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);
    expect(await createClass(1, "One too many")).toEqual({ ok: false, error: "limit" });
    expect((await listTeacherClasses(1)).length).toBe(MAX_TEACHER_CLASSES);
  });

  it("joins once, refuses the teacher's own class and unknown codes, and lists the class for the learner", async () => {
    const made = await makeClass();
    expect(await joinClass(2, made.code)).toEqual({ ok: true, name: "Class 9A", already: false });
    expect(await joinClass(2, made.code)).toEqual({ ok: true, name: "Class 9A", already: true });
    expect(await joinClass(1, made.code)).toEqual({ ok: false, error: "own" });
    expect(await joinClass(2, "ZZZZZZZZ")).toEqual({ ok: false, error: "not_found" });
    expect(await listLearnerClasses(2)).toEqual([expect.objectContaining({ id: made.id, name: "Class 9A", teacherName: "Teacher" })]);
    expect((await listTeacherClasses(1))[0]).toEqual(expect.objectContaining({ members: 1 }));
  });

  it("stops a class at its member limit and a learner at their class limit", async () => {
    const made = await makeClass();
    for (let id = 10; id < 10 + MAX_CLASS_MEMBERS; id += 1) {
      addUser(id);
      expect((await joinClass(id, made.code)).ok).toBe(true);
    }
    addUser(500);
    expect(await joinClass(500, made.code)).toEqual({ ok: false, error: "class_full" });

    for (let teacher = 600; teacher < 600 + MAX_LEARNER_CLASSES + 1; teacher += 1) addUser(teacher);
    const codes = [];
    for (let teacher = 600; teacher < 600 + MAX_LEARNER_CLASSES + 1; teacher += 1) codes.push((await makeClass(teacher)).code);
    for (const code of codes.slice(0, MAX_LEARNER_CLASSES)) expect((await joinClass(3, code)).ok).toBe(true);
    expect(await joinClass(3, codes[MAX_LEARNER_CLASSES])).toEqual({ ok: false, error: "learner_limit" });
  });

  it("shows the roster with lessons and quiz bests to the teacher only, without deactivated learners", async () => {
    const made = await makeClass();
    await joinClass(2, made.code);
    await joinClass(3, made.code);
    const db = state.db!;
    db.prepare("INSERT INTO lesson_progress (user_id,lesson_id,module_id,completed,completed_at,viewed_at) VALUES (2,'what-is-python','m1',1,?,?)").run(now, now);
    db.prepare("INSERT INTO lesson_progress (user_id,lesson_id,module_id,completed,completed_at,viewed_at) VALUES (2,'first-program','m1',0,NULL,?)").run(now);
    db.prepare("INSERT INTO learning_quiz_best (user_id,scope,target_id,best_score,total,perfect,attempts) VALUES (2,'lesson','what-is-python',3,4,0,1)").run();
    // Progress of someone outside the class never shows.
    db.prepare("INSERT INTO lesson_progress (user_id,lesson_id,module_id,completed,completed_at,viewed_at) VALUES (1,'what-is-python','m1',1,?,?)").run(now, now);

    const roster = await classRoster(1, made.id);
    expect(roster?.members.map((member) => member.name)).toEqual(["Asha", "Babu"]);
    expect(roster?.members[0]).toEqual(expect.objectContaining({
      username: "user2",
      lessons: ["what-is-python"],
      quizzes: [{ scope: "lesson", targetId: "what-is-python", best: 3, total: 4 }],
    }));
    expect(roster?.members[1]).toEqual(expect.objectContaining({ lessons: [], quizzes: [] }));
    expect(await classRoster(2, made.id)).toBeNull();

    db.prepare("UPDATE users SET active = 0 WHERE id = 3").run();
    expect((await classRoster(1, made.id))?.members.map((member) => member.id)).toEqual([2]);
  });

  it("shows each member's Lab practice to the teacher and drops a removed member", async () => {
    const made = await makeClass();
    await joinClass(2, made.code);
    await joinClass(3, made.code);
    const db = state.db!;
    const record = db.prepare("INSERT INTO user_exercise_records (user_id,exercise_id,status,created_at) VALUES (?,?,?,?)");
    record.run(2, "lab:first-program:1", "solved", now);
    record.run(2, "lab:first-program:2", "solved", now);
    record.run(2, "lab:first-program:3", "solution_revealed", now);
    // Practice of someone outside the class never counts.
    record.run(1, "lab:first-program:1", "solved", now);

    const roster = await classRoster(1, made.id);
    expect(roster?.members.find((member) => member.id === 2)?.lab).toEqual({ solved: 2, revealed: 1 });
    expect(roster?.members.find((member) => member.id === 3)?.lab).toEqual({ solved: 0, revealed: 0 });

    expect(await removeClassMember(1, made.id, 2)).toBe(true);
    expect((await classRoster(1, made.id))?.members.map((member) => member.id)).toEqual([3]);
    expect(await classRoster(3, made.id)).toBeNull();
  });

  it("lets a learner leave and only the teacher remove, renew or delete", async () => {
    const made = await makeClass();
    await joinClass(2, made.code);
    await joinClass(3, made.code);
    expect(await removeClassMember(2, made.id, 3)).toBe(false);
    expect(await removeClassMember(1, made.id, 3)).toBe(true);
    expect(await leaveClass(2, made.id)).toBe(true);
    expect(await leaveClass(2, made.id)).toBe(false);

    expect(await renewClassCode(2, made.id)).toBeNull();
    const fresh = await renewClassCode(1, made.id);
    expect(fresh).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);
    expect(await joinClass(2, made.code)).toEqual({ ok: false, error: "not_found" });
    expect((await joinClass(2, fresh!)).ok).toBe(true);

    expect(await deleteClass(2, made.id)).toBe(false);
    expect(await deleteClass(1, made.id)).toBe(true);
    expect(state.db!.prepare("SELECT COUNT(*) AS n FROM class_members").get()).toEqual({ n: 0 });
  });

  it("removes a teacher's classes and a learner's memberships when the account is erased", async () => {
    const own = await makeClass(1);
    const other = await makeClass(2, "Asha's group");
    await joinClass(3, own.code);
    await joinClass(1, other.code);
    state.db!.prepare("DELETE FROM users WHERE id = 1").run();
    expect(state.db!.prepare("SELECT id FROM classes").all()).toEqual([{ id: other.id }]);
    expect(state.db!.prepare("SELECT COUNT(*) AS n FROM class_members").get()).toEqual({ n: 0 });
    expect(state.db!.pragma("foreign_key_check")).toEqual([]);
  });
});
