/**
 * P6 Lab engine: pure pass rules, the content shape checks, the secret split,
 * the validator's own rules (which mirror src/lib/lab-tasks.ts) and the
 * server actions for Lab tasks against a real migrated SQLite database.
 */
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeAll, describe, expect, it, vi } from "vite-plus/test";
import Database from "better-sqlite3";
import { applyLocalMigrations } from "../script/migrations";
import { buildContent } from "../script/content/build.mjs";
import { checkLabTasks } from "../script/content/lab-tasks.mjs";
import { splitLesson } from "../script/lesson-public.mjs";
import * as validator from "../script/validate-labs.mjs";
import {
  labTaskProgressId,
  normalizeCell,
  normalizeOutput,
  parseLabTaskId,
  refactorRuleMet,
  sameOutput,
  traceMistakes,
} from "../src/lib/lab-tasks";

process.env.PYLABS_DB = join(mkdtempSync(join(tmpdir(), "pylabs-lab-engine-")), "test.db");
vi.mock("server-only", () => ({}));
const testUser = { id: 301, name: "Lab Learner", email: "lab@example.com", role: "learner" };
vi.mock("@/lib/session", () => ({ currentUser: vi.fn(async () => testUser) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/rate-limit", () => ({ enforceRateLimit: vi.fn(async () => true) }));

describe("Lab task rules", () => {
  it("round-trips progress ids and rejects anything else", () => {
    expect(labTaskProgressId("lists", "last-item")).toBe("lab:lists:last-item");
    expect(parseLabTaskId("lab:lists:last-item")).toEqual({ lessonId: "lists", taskId: "last-item" });
    for (const bad of ["lists", "practice:x", "lab:lists", "lab:lists:a:b", "lab:Lists:a", "lab::a", "lab:lists:"]) {
      expect(parseLabTaskId(bad)).toBeUndefined();
    }
  });

  it("compares output like the browser checks", () => {
    expect(normalizeOutput("a  \r\nb\n\n")).toBe("a\nb");
    expect(sameOutput("3 4\n3\n", "3 4\r\n3")).toBe(true);
    expect(sameOutput("3 4", "34")).toBe(false);
  });

  it("checks refactor rules against code, not comments", () => {
    const rule = { requires: ["\\[[^\\]]*\\bfor\\b[^\\]]*\\]"], forbids: ["^\\s*for\\b", "\\.append\\("] };
    expect(refactorRuleMet("evens = [n for n in numbers if n % 2 == 0]", rule)).toBe(true);
    expect(refactorRuleMet("evens = []\nfor n in numbers:\n    evens.append(n)", rule)).toBe(false);
    expect(refactorRuleMet("evens = list(numbers)  # [n for n in numbers]", rule)).toBe(false);
  });

  it("accepts trace cells with or without quotes and returns only wrong coordinates", () => {
    expect(normalizeCell(" 'a' ")).toBe("a");
    expect(normalizeCell('"a b"')).toBe("a b");
    expect(normalizeCell("[1,  2]")).toBe("[1, 2]");
    const expected = [["1", "0"], ["1", "1"]];
    expect(traceMistakes(expected, [["1", "0"], ["1", "1"]])).toEqual([]);
    expect(traceMistakes(expected, [["1", "9"]])).toEqual([[0, 1], [1, 0], [1, 1]]);
  });

  it("keeps the validator's copies of the rules in step", () => {
    for (const text of ["a  \r\nb\n\n", " x ", "1\r2"]) expect(validator.normalizeOutput(text)).toBe(normalizeOutput(text));
    for (const cell of [" 'a' ", '"a b"', "[1,  2]", "'"]) expect(validator.normalizeCell(cell)).toBe(normalizeCell(cell));
    const rule = { requires: ["\\bsum\\("], forbids: ["^\\s*for\\b"] };
    for (const code of ["print(sum(x))", "for a in x:\n  pass", "# sum(\nprint(1)"]) {
      expect(validator.refactorRuleMet(code, rule)).toBe(refactorRuleMet(code, rule));
    }
  });
});

describe("Lab task content checks", () => {
  const base = { id: "t", kind: "write", title: "T", prompt: "<p>p</p>", starter: "", solution: "print(1)\n", expectedOutput: "1" };

  it("normalizes tasks and copies the program into solution for predict and trace", () => {
    const [predict] = checkLabTasks("x", [{ id: "p", kind: "predict", title: "P", prompt: "p", starter: "print(1)\n", expectedOutput: "1" }]);
    expect(predict).toMatchObject({ solution: "print(1)\n", hints: [] });
    const [trace] = checkLabTasks("x", [{ id: "t", kind: "trace", title: "T", prompt: "p", starter: "a = 1\n", trace: { columns: ["a"], rows: [["1"]] } }]);
    expect(trace).toMatchObject({ solution: "a = 1\n", trace: { columns: ["a"], rows: [["1"]] } });
    expect(trace).not.toHaveProperty("expectedOutput");
  });

  it.each([
    ["an unknown kind", { ...base, kind: "guess" }],
    ["a duplicate id", null],
    ["a missing solution", { ...base, solution: undefined }],
    ["a predict task with a solution", { ...base, kind: "predict", starter: "print(1)\n" }],
    ["a trace row of the wrong width", { id: "t", kind: "trace", title: "T", prompt: "p", starter: "a = 1\n", trace: { columns: ["a"], rows: [["1", "2"]] } }],
    ["a trace column that is not a name", { id: "t", kind: "trace", title: "T", prompt: "p", starter: "a = 1\n", trace: { columns: ["a b"], rows: [["1"]] } }],
    ["a refactor task without patterns", { ...base, kind: "refactor", rule: "r" }],
    ["a refactor pattern that does not compile", { ...base, kind: "refactor", rule: "r", requires: ["("] }],
    ["a rule on a non-refactor task", { ...base, rule: "r" }],
  ])("rejects %s", (_name, task) => {
    expect(() => checkLabTasks("x", task ? [task] : [base, base])).toThrow(/labTasks/);
  });

  it("keeps Lab tasks out of the public copy and its secrets out of any split", () => {
    const { files, stats } = buildContent("content");
    const publicLesson = JSON.parse(files.get("lessons-public/for-loop.json")!);
    expect(publicLesson).not.toHaveProperty("labTasks");
    expect(files.get("lesson-secrets.json")).not.toContain("labTasks");
    const body = JSON.parse(files.get("lessons/for-loop.json")!);
    // P8: every Foundations lesson has one task of each kind, ordered easy to hard with the challenge last.
    expect(body.labTasks.map((task: { kind: string }) => task.kind)).toEqual(["predict", "write", "complete", "fix", "trace", "refactor", "challenge"]);
    const bundle = JSON.parse(files.get("bundle.json")!);
    const lessons = bundle.modules.flatMap((m: { lessons: { id: string; labIndex?: unknown[] }[] }) => m.lessons);
    const meta = lessons.find((l: { id: string }) => l.id === "for-loop");
    expect(meta.labIndex).toContainEqual({ id: "countdown", kind: "write" });
    expect(meta.labIndex).toContainEqual({ id: "running-total", kind: "trace" });
    expect(stats.labTasks).toBe(lessons.reduce((sum: number, l: { labIndex?: unknown[] }) => sum + (l.labIndex?.length ?? 0), 0));
    expect(stats.exercises).toBe(stats.lessonExercises + stats.practiceLabs);

    const { publicLesson: split, secrets } = splitLesson({ labTasks: [{ id: "r", solution: "s", hints: ["h"], requires: ["x"], forbids: ["y"], trace: { rows: [] }, expectedOutput: "o", prompt: "p" }] });
    expect(split.labTasks[0]).toEqual({ id: "r", prompt: "p", hintCount: 1 });
    expect(Object.keys(secrets).sort()).toEqual(
      ["expectedOutput", "forbids", "hints", "requires", "solution", "trace"].map((field) => `labTasks.0.${field}`),
    );
  });

  it("lets every kind appear in the sample content", () => {
    const { files } = buildContent("content");
    const kinds = new Set(
      [...files.entries()]
        .filter(([path]) => path.startsWith("lessons/"))
        .flatMap(([, text]) => (JSON.parse(text).labTasks ?? []).map((task: { kind: string }) => task.kind)),
    );
    expect([...kinds].sort()).toEqual(["challenge", "complete", "fix", "predict", "refactor", "trace", "write"]);
  });
});

describe("validator rules (fake runner, no Python)", () => {
  const run = (results: Record<string, { output: string; error?: string | null; rows?: string[][] }>) => (code: string) => ({
    error: null,
    rows: [],
    ...results[code],
  });

  it("flags a starter that already passes and a solution that fails", () => {
    const task = { kind: "fix", starter: "A", solution: "B", expectedOutput: "1" };
    expect(validator.taskProblems(task, run({ A: { output: "1" }, B: { output: "1" } }))).toEqual(["starter already passes"]);
    expect(validator.taskProblems(task, run({ A: { output: "", error: "IndexError" }, B: { output: "2" } }))[0]).toMatch(/solution fails/);
  });

  it("requires a refactor starter to work and to break the rule", () => {
    const task = { kind: "refactor", starter: "for x in y: pass", solution: "[x for x in y]", expectedOutput: "1", requires: ["\\[.*for"], forbids: ["^\\s*for\\b"] };
    expect(validator.taskProblems(task, run({ [task.starter]: { output: "1" }, [task.solution]: { output: "1" } }))).toEqual([]);
    expect(validator.taskProblems(task, run({ [task.starter]: { output: "0" }, [task.solution]: { output: "1" } }))).toEqual([
      "starter must already print expectedOutput (it is working code to refactor)",
    ]);
  });

  it("compares trace rows with the real trace", () => {
    const task = { kind: "trace", starter: "P", trace: { columns: ["i"], rows: [["1"], ["'a'"]] } };
    expect(validator.taskProblems(task, run({ P: { output: "", rows: [["1"], ["'a'"]] } }))).toEqual([]);
    expect(validator.taskProblems(task, run({ P: { output: "", rows: [["1"]] } }))[0]).toMatch(/trace rows differ/);
  });
});

describe("Lab task actions", () => {
  let sqlite: Database.Database;
  let learn: typeof import("@/app/actions/learn");
  const status = (exerciseId: string) =>
    (sqlite.prepare("SELECT status FROM user_exercise_records WHERE user_id = ? AND exercise_id = ?").get(testUser.id, exerciseId) as { status: string } | undefined)?.status;

  beforeAll(async () => {
    sqlite = new Database(process.env.PYLABS_DB);
    applyLocalMigrations(sqlite);
    sqlite
      .prepare(`INSERT INTO users (id, email, username, name, password_hash, role, active, created_at) VALUES (?, ?, 'lablearner', ?, 'hash', 'learner', 1, ?)`)
      .run(testUser.id, testUser.email, testUser.name, Date.now());
    // The comprehensions Lab is in Practical Python, which opens with the Foundations certificate.
    sqlite.prepare("INSERT INTO quiz_attempts(user_id,scope,target_id,score,total,seconds,created_at) VALUES(?,'final','python-foundations-v1',30,30,0,?)").run(testUser.id, Date.now());
    sqlite.prepare("INSERT INTO certificate_issuance(id,user_id,course_id,qualifying_attempt_id,issued_at,recipient_name,verification_hash) VALUES(?,?,'python-foundations-v1',last_insert_rowid(),?,?,?)")
      .run(crypto.randomUUID(), testUser.id, Date.now(), testUser.name, "0".repeat(64));
    learn = await import("@/app/actions/learn");
  });

  it("passes a predict task only when the typed prediction matches on the server", async () => {
    const id = "lab:lists:append-vs-plus";
    const attempt = { lessonId: id, code: "items = [1, 2]\n", reportedOutput: "3 4\n3" };
    const wrong = await learn.submitExercise({ ...attempt, prediction: "2 3\n2" });
    expect(wrong).toMatchObject({ ok: true, data: { passed: false, xpAwarded: 0, verdict: { ok: false } } });
    expect(await learn.submitExercise(attempt)).toMatchObject({ ok: true, data: { passed: false } });
    const right = await learn.submitExercise({ ...attempt, prediction: "3 4\n3\n" });
    expect(right).toMatchObject({ ok: true, data: { passed: true, status: "solved", xpAwarded: 0 } });
    expect(status(id)).toBe("solved");
  });

  it("checks a refactor rule on the submitted source", async () => {
    const id = "lab:comprehensions:evens-comprehension";
    const loop = "evens = []\nfor n in numbers:\n    if n % 2 == 0:\n        evens.append(n)\nprint(evens)\n";
    const broken = await learn.submitExercise({ lessonId: id, code: loop, reportedOutput: "[2, 4, 6]" });
    expect(broken).toMatchObject({ ok: true, data: { passed: false, verdict: { ok: false } } });
    expect(broken.ok && broken.data.verdict?.message).toContain("one list comprehension");
    const refactored = await learn.submitExercise({ lessonId: id, code: "evens = [n for n in numbers if n % 2 == 0]\nprint(evens)\n", reportedOutput: "[2, 4, 6]" });
    expect(refactored).toMatchObject({ ok: true, data: { passed: true, status: "solved" } });
  });

  it("refuses to pass a trace task through a code save", async () => {
    const result = await learn.submitExercise({ lessonId: "lab:for-loop:running-total", code: "x", reportedOutput: "" });
    expect(result).toEqual({ ok: false, message: "Check this task with its trace table." });
  });

  it("checks a trace table on the server and returns only coordinates", async () => {
    const id = "lab:for-loop:running-total";
    const wrong = await learn.checkLabTrace({ taskId: id, cells: [["1", "0"], ["1", "2"]] });
    expect(wrong).toMatchObject({ ok: true, data: { passed: false } });
    expect(wrong.ok && wrong.data.wrong).toContainEqual([1, 1]);
    expect(JSON.stringify(wrong)).not.toContain('"6"');
    expect(status(id)).toBeUndefined();
    const rows = [["1", "0"], ["1", "1"], ["2", "1"], ["2", "3"], ["3", "3"], ["3", "6"]];
    expect(await learn.checkLabTrace({ taskId: id, cells: rows })).toMatchObject({ ok: true, data: { passed: true, wrong: [], status: "solved" } });
    expect(status(id)).toBe("solved");
  });

  it("rejects unknown, non-trace and oversized trace submissions", async () => {
    expect(await learn.checkLabTrace({ taskId: "lab:lists:last-item", cells: [] })).toEqual({ ok: false, message: "Unknown trace task." });
    expect(await learn.checkLabTrace({ taskId: "lab:nope:x", cells: [] })).toEqual({ ok: false, message: "Unknown trace task." });
    expect((await learn.checkLabTrace({ taskId: "lab:for-loop:running-total", cells: [["x".repeat(81)]] })).ok).toBe(false);
    expect((await learn.checkLabTrace({ taskId: "lab:for-loop:running-total", cells: [], extra: 1 })).ok).toBe(false);
  });

  it("reveals the kind's answer and records the reveal", async () => {
    expect(await learn.revealExerciseSolution("lab:functions:rectangle-area")).toMatchObject({ ok: true, data: { solution: expect.stringContaining("return width * height") } });
    expect(status("lab:functions:rectangle-area")).toBe("solution_revealed");
    const trace = await learn.revealExerciseSolution("lab:dictionaries:word-count");
    expect(trace.ok && trace.data.rows).toBeUndefined();
    const hint = await learn.revealExerciseHint("lab:lists:last-item", 0);
    expect(hint).toEqual({ ok: true, data: { hint: "A list of three items has the indexes 0, 1 and 2." } });
  });

  it("keeps a revealed trace answer out of completion", async () => {
    const id = "lab:for-loop:running-total";
    sqlite.prepare("DELETE FROM user_exercise_records WHERE user_id = ? AND exercise_id = ?").run(testUser.id, id);
    const revealed = await learn.revealExerciseSolution(id);
    expect(revealed.ok && revealed.data.rows?.length).toBe(6);
    const rows = revealed.ok ? revealed.data.rows! : [];
    expect(await learn.checkLabTrace({ taskId: id, cells: rows })).toMatchObject({ ok: true, data: { passed: true, status: "solution_revealed" } });
  });
});
