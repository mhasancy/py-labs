import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { afterAll, beforeAll, describe, expect, it, vi } from "vite-plus/test";
import { applyLocalMigrations } from "../script/migrations";
import { LAB_TASK_KINDS, LESSONS, labTaskProgressId, loadLesson, moduleForLesson } from "../src/content";
import { COURSE_LOCKED_MESSAGE } from "../src/lib/courses";
import { clientLabTask, findExercise, labTaskPassed, parseLabTaskId } from "../src/lib/exercise-projection";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => undefined, revalidateTag: () => undefined }));
vi.mock("@/lib/rate-limit", () => ({ enforceRateLimit: async () => true }));
let signedIn: { id: number } | undefined;
vi.mock("@/lib/session", () => ({ currentUser: async () => signedIn }));
process.env.PYLABS_DB = join(mkdtempSync(join(tmpdir(), "pylabs-lab-")), "test.db");

let db: Database.Database;
let closeDb: () => void;
let learn: typeof import("../src/app/actions/learn");

beforeAll(async () => {
  db = new Database(process.env.PYLABS_DB);
  db.pragma("foreign_keys = ON");
  applyLocalMigrations(db);
  // comprehensions belongs to Practical Python (not released yet); treat it as released Foundations for this suite.
  moduleForLesson("comprehensions")!.course = "python-foundations-v1";
  learn = await import("../src/app/actions/learn");
  closeDb = (await import("../src/db/client")).closeLocalDb;
  for (let id = 1; id <= 3; id++) {
    db.prepare("INSERT INTO users(id,email,username,name,password_hash,active,created_at) VALUES(?,?,?,?,?,1,?)")
      .run(id, `lab${id}@example.test`, `lab${id}`, `Lab ${id}`, "synthetic-test-hash", Date.now());
  }
});
afterAll(() => { closeDb(); db.close(); });

const status = (userId: number, exerciseId: string) =>
  (db.prepare("SELECT status FROM user_exercise_records WHERE user_id=? AND exercise_id=?").get(userId, exerciseId) as { status: string } | undefined)?.status;

describe("Lab task content", () => {
  it("ships at least one task of every kind with unique ids", async () => {
    const kinds = new Set<string>();
    for (const meta of LESSONS.filter((lesson) => lesson.labKinds.length)) {
      const lesson = (await loadLesson(meta.id))!;
      expect(meta.labKinds).toEqual(lesson.labTasks!.map((task) => task.kind));
      expect(new Set(lesson.labTasks!.map((task) => task.id)).size).toBe(lesson.labTasks!.length);
      for (const task of lesson.labTasks!) kinds.add(task.kind);
    }
    expect([...kinds].sort()).toEqual([...LAB_TASK_KINDS].sort());
  });

  it("never sends the solution, hints, source rule or trace rows to a client", async () => {
    const trace = (await findExercise("lab:for-loop:running-total"))! as Parameters<typeof clientLabTask>[0];
    const refactor = (await findExercise("lab:comprehensions:loop-to-comprehension"))! as Parameters<typeof clientLabTask>[0];
    for (const task of [trace, refactor]) {
      const json = JSON.stringify(clientLabTask(task));
      for (const hint of task.hints) expect(json).not.toContain(hint);
    }
    expect(JSON.stringify(clientLabTask(refactor))).not.toContain(refactor.solution);
    expect(JSON.stringify(clientLabTask(trace))).not.toContain('"rows"');
    expect(clientLabTask(trace).trace).toEqual({ columns: ["n", "total"], rowCount: 5 });
    expect(JSON.stringify(clientLabTask(refactor))).not.toMatch(/requires|forbids/);
  });

  it("keeps Lab tasks out of every generated public lesson file", async () => {
    for (const meta of LESSONS.filter((lesson) => lesson.labKinds.length)) {
      const publicJson = readFileSync(join(process.cwd(), "src/content/lessons-public", `${meta.id}.json`), "utf8");
      expect(publicJson).not.toContain("labTasks");
      for (const task of (await loadLesson(meta.id))!.labTasks!) expect(publicJson).not.toContain(JSON.stringify(task.solution).slice(1, -1));
    }
  });
});

describe("Lab task ids and pass rules", () => {
  it("parses only well-formed lab ids", () => {
    expect(parseLabTaskId("lab:for-loop:countdown")).toEqual({ lessonId: "for-loop", taskId: "countdown" });
    for (const bad of ["for-loop", "practice:x", "lab:", "lab:a", "lab:a:", "lab::b", "lab:a:b:c"]) expect(parseLabTaskId(bad)).toBeUndefined();
    expect(labTaskProgressId("for-loop", "countdown")).toBe("lab:for-loop:countdown");
  });

  it("applies the per-kind rules", () => {
    const base = { expectedOutput: "7" };
    expect(labTaskPassed({ ...base, kind: "write" }, { reportedOutput: " 7\n" })).toBe(true);
    expect(labTaskPassed({ ...base, kind: "write" }, { reportedOutput: "8" })).toBe(false);
    expect(labTaskPassed({ ...base, kind: "predict" }, { reportedOutput: "7" })).toBe(false);
    expect(labTaskPassed({ ...base, kind: "predict" }, { reportedOutput: "7", prediction: "6" })).toBe(false);
    expect(labTaskPassed({ ...base, kind: "predict" }, { reportedOutput: "7", prediction: "7 " })).toBe(true);
    const refactor = { ...base, kind: "refactor" as const, requires: ["[x for"], forbids: [".append("] };
    expect(labTaskPassed(refactor, { reportedOutput: "7", code: "a.append(1)" })).toBe(false);
    expect(labTaskPassed(refactor, { reportedOutput: "7", code: "a = [x for x in b]" })).toBe(true);
    expect(labTaskPassed({ ...base, kind: "trace" }, { reportedOutput: "7" })).toBe(false);
  });
});

describe("Lab task actions", () => {
  it("records a pass for the right output only and awards no XP", async () => {
    signedIn = { id: 1 };
    const id = "lab:for-loop:countdown";
    await learn.submitExercise({ lessonId: id, code: "print(1)", reportedOutput: "1" });
    expect(status(1, id)).toBeUndefined();
    const response = await learn.submitExercise({ lessonId: id, code: "x", reportedOutput: "3\n2\n1\nLiftoff" });
    expect(response.ok).toBe(true);
    expect(status(1, id)).toBe("solved");
    expect(db.prepare("SELECT COALESCE(SUM(xp_awarded),0) AS xp FROM user_exercise_records WHERE user_id=1").get()).toEqual({ xp: 0 });
  });

  it("needs a matching typed prediction on predict tasks", async () => {
    signedIn = { id: 1 };
    const id = "lab:lists:append-vs-extend";
    const out = "3\n[1, 2, [3, 4]]";
    await learn.submitExercise({ lessonId: id, code: "x", reportedOutput: out });
    expect(status(1, id)).toBeUndefined();
    await learn.submitExercise({ lessonId: id, code: "x", reportedOutput: out, prediction: "4\n[1, 2, 3, 4]" });
    expect(status(1, id)).toBeUndefined();
    await learn.submitExercise({ lessonId: id, code: "x", reportedOutput: out, prediction: out });
    expect(status(1, id)).toBe("solved");
  });

  it("enforces the source rule on refactor tasks", async () => {
    signedIn = { id: 1 };
    const id = "lab:comprehensions:loop-to-comprehension";
    const out = "[1, 4, 9, 16, 25]";
    await learn.submitExercise({ lessonId: id, code: "squares = []\nsquares.append(1)", reportedOutput: out });
    expect(status(1, id)).toBeUndefined();
    await learn.submitExercise({ lessonId: id, code: "squares = [n * n for n in range(1, 6)]", reportedOutput: out });
    expect(status(1, id)).toBe("solved");
  });

  it("checks trace tables cell by cell without revealing the answer", async () => {
    signedIn = { id: 2 };
    const id = "lab:for-loop:running-total";
    const rows = [["-", "0"], ["2", "0"], ["2", "2"], ["4", "2"], ["4", "6"]];
    const wrong = rows.map((row) => [...row]);
    wrong[2][1] = "5";
    expect(await learn.checkLabTrace(id, wrong)).toEqual({ ok: true, data: { correct: false, wrong: [[2, 1]] } });
    expect(status(2, id)).toBeUndefined();
    expect(await learn.checkLabTrace(id, rows)).toEqual({ ok: true, data: { correct: true, wrong: [] } });
    expect(status(2, id)).toBe("solved");
    expect(await learn.checkLabTrace(id, rows.slice(1))).toMatchObject({ ok: false });
    expect(await learn.checkLabTrace("lab:for-loop:countdown", rows)).toMatchObject({ ok: false });
    // Running the trace program never counts as the trace pass.
    signedIn = { id: 3 };
    await learn.submitExercise({ lessonId: id, code: "x", reportedOutput: "6" });
    expect(status(3, id)).toBeUndefined();
  });

  it("rejects guests and unknown tasks", async () => {
    signedIn = undefined;
    expect(await learn.checkLabTrace("lab:for-loop:running-total", [["1"]])).toMatchObject({ ok: false });
    expect(await learn.submitExercise({ lessonId: "lab:for-loop:countdown", code: "x", reportedOutput: "" })).toMatchObject({ ok: false });
    signedIn = { id: 1 };
    expect(await learn.submitExercise({ lessonId: "lab:for-loop:nope", code: "x", reportedOutput: "" })).toMatchObject({ ok: false });
    expect(await learn.revealExerciseHint("lab:for-loop:nope", 0)).toMatchObject({ ok: false });
    expect(await learn.revealExerciseHint("lab:for-loop:countdown", 0)).toMatchObject({ ok: true });
  });

  it("applies the course lock to a task through its lesson", async () => {
    signedIn = { id: 1 };
    const courseModule = moduleForLesson("lists")!;
    const original = courseModule.course;
    courseModule.course = "practical-python-v1";
    try {
      expect(await learn.submitExercise({ lessonId: "lab:lists:off-by-one", code: "x", reportedOutput: "Ada\nLinus\nGrace" })).toEqual({ ok: false, message: COURSE_LOCKED_MESSAGE });
      expect(await learn.checkLabTrace("lab:lists:off-by-one", [["1"]])).toMatchObject({ ok: false });
    } finally {
      courseModule.course = original;
    }
  });
});
