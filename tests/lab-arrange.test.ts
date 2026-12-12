/**
 * WI-21 "Arrange the lines, then reveal one line at a time": the pure shuffle
 * and check rules over every authored Lab task, the client projection, and the
 * three server actions against a real migrated SQLite database.
 */
import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeAll, describe, expect, it, vi } from "vite-plus/test";
import Database from "better-sqlite3";
import { applyLocalMigrations } from "../script/migrations";
import {
  ARRANGE_LIMITS,
  arrangeLines,
  checkArrangement,
  offersArrange,
  revealSolutionLines,
  solutionLines,
} from "../src/lib/lab-arrange";
import { labTaskProgressId } from "../src/lib/lab-tasks";

process.env.PYLABS_DB = join(mkdtempSync(join(tmpdir(), "pylabs-lab-arrange-")), "test.db");
vi.mock("server-only", () => ({}));
const testUser = { id: 411, name: "Arrange Learner", email: "arrange@example.com", role: "learner" };
vi.mock("@/lib/session", () => ({ currentUser: vi.fn(async () => testUser) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/rate-limit", () => ({ enforceRateLimit: vi.fn(async () => true) }));

type Task = { id: string; kind: string; solution: string; hints: string[] };
const lessonsDir = join(__dirname, "..", "src", "content", "lessons");
const authored = readdirSync(lessonsDir).flatMap((file) => {
  const lesson = JSON.parse(readFileSync(join(lessonsDir, file), "utf8")) as { id: string; labTasks?: Task[] };
  return (lesson.labTasks ?? []).map((task) => ({ progressId: labTaskProgressId(lesson.id, task.id), task }));
});

/** Ids of the shown lines in the solved order (repeated lines in shown order). */
function solvedOrder(progressId: string, solution: string): string[] {
  const shown = arrangeLines(progressId, solution)!;
  const left = [...shown];
  return solutionLines(solution).map((text) => left.splice(left.findIndex((line) => line.text === text), 1)[0].id);
}

describe("arrange rules", () => {
  it("never shows a solution's lines in solved order, for every authored Lab task", () => {
    let arranged = 0;
    for (const { progressId, task } of authored) {
      if (!offersArrange(task.kind)) continue;
      const lines = solutionLines(task.solution);
      const shown = arrangeLines(progressId, task.solution);
      if (lines.length < ARRANGE_LIMITS.min || lines.length > ARRANGE_LIMITS.max) {
        expect(shown, progressId).toBeNull();
        continue;
      }
      arranged += 1;
      expect(shown, progressId).not.toBeNull();
      expect(shown!.map((line) => line.text), progressId).not.toEqual(lines);
      expect([...shown!.map((line) => line.text)].sort()).toEqual([...lines].sort());
      expect(shown!.map((line) => line.id)).toEqual(lines.map((_, i) => `l${i}`));
      expect(arrangeLines(progressId, task.solution)).toEqual(shown);
    }
    expect(arranged).toBeGreaterThan(200);
  });

  it("rotates a shuffle that reads like the solution because of repeated lines", () => {
    const solution = "x = 1\nx = 1\nprint(x)\n";
    for (let n = 0; n < 50; n += 1) {
      const shown = arrangeLines(`seed-${n}`, solution)!;
      expect(shown.map((line) => line.text)).not.toEqual(solutionLines(solution));
    }
    expect(arrangeLines("s", "a = 1\na = 1\na = 1\n")).toBeNull();
  });

  it("skips solutions that are too short or too long", () => {
    expect(arrangeLines("s", "print(1)\nprint(2)\n")).toBeNull();
    expect(arrangeLines("s", Array.from({ length: 16 }, (_, i) => `print(${i})`).join("\n"))).toBeNull();
    expect(arrangeLines("s", "\n\nprint(1)\n\nprint(2)\n   \nprint(3)\n")).toHaveLength(3);
  });

  it("accepts the right order, treats repeated lines alike and marks only the first wrong line", () => {
    const solution = "total = 0\nfor n in [1, 2]:\n    total += n\n    total += n\nprint(total)\n";
    const right = solvedOrder("seed", solution);
    expect(checkArrangement("seed", solution, right)).toEqual({ correct: true, firstWrong: -1 });
    const shown = arrangeLines("seed", solution)!;
    const text = new Map(shown.map((line) => [line.id, line.text]));
    const repeats = right.filter((id) => text.get(id) === "    total += n");
    const swappedRepeats = right.map((id) => (id === repeats[0] ? repeats[1] : id === repeats[1] ? repeats[0] : id));
    expect(checkArrangement("seed", solution, swappedRepeats)).toEqual({ correct: true, firstWrong: -1 });
    const wrong = [right[1], right[0], ...right.slice(2)];
    expect(checkArrangement("seed", solution, wrong)).toEqual({ correct: false, firstWrong: 0 });
    const lateWrong = [...right.slice(0, 3), right[4], right[3]];
    expect(checkArrangement("seed", solution, lateWrong)?.firstWrong).toBe(3);
  });

  it("rejects orders that are not a full arrangement of the shown ids", () => {
    const solution = "a = 1\nb = 2\nprint(a + b)\n";
    const right = solvedOrder("s", solution);
    expect(checkArrangement("s", solution, right.slice(0, 2))).toBeNull();
    expect(checkArrangement("s", solution, [right[0], right[0], right[1]])).toBeNull();
    expect(checkArrangement("s", solution, ["l0", "l1", "l9"])).toBeNull();
    expect(checkArrangement("s", "print(1)\n", ["l0"])).toBeNull();
  });

  it("reveals the solution one non-empty line at a time, keeping blank lines between", () => {
    const solution = "def f():\n    return 1\n\nprint(f())\n";
    expect(revealSolutionLines(solution, 1)).toBe("def f():");
    expect(revealSolutionLines(solution, 2)).toBe("def f():\n    return 1");
    expect(revealSolutionLines(solution, 3)).toBe("def f():\n    return 1\n\nprint(f())");
    expect(revealSolutionLines(solution, 99)).toBe("def f():\n    return 1\n\nprint(f())");
  });
});

describe("arrange actions", () => {
  let sqlite: Database.Database;
  let learn: typeof import("@/app/actions/learn");
  const id = "lab:lists:shopping-list";
  const status = (exerciseId: string) =>
    (sqlite.prepare("SELECT status FROM user_exercise_records WHERE user_id = ? AND exercise_id = ?").get(testUser.id, exerciseId) as { status: string } | undefined)?.status;

  beforeAll(async () => {
    sqlite = new Database(process.env.PYLABS_DB);
    applyLocalMigrations(sqlite);
    sqlite
      .prepare(`INSERT INTO users (id, email, username, name, password_hash, role, active, created_at) VALUES (?, ?, 'arrangelearner', ?, 'hash', 'learner', 1, ?)`)
      .run(testUser.id, testUser.email, testUser.name, Date.now());
    learn = await import("@/app/actions/learn");
  });

  it("opens arrange only after every written hint was revealed", async () => {
    expect(await learn.startLabArrange(id)).toEqual({ ok: false, message: "Use the written hints first." });
    expect(await learn.checkLabOrder({ taskId: id, order: ["l0", "l1", "l2"] })).toEqual({ ok: false, message: "Use the written hints first." });
    await learn.revealExerciseHint(id, 0);
    expect((await learn.startLabArrange(id)).ok).toBe(false);
    await learn.revealExerciseHint(id, 1);
    const opened = await learn.startLabArrange(id);
    expect(opened.ok).toBe(true);
  });

  it("sends shuffled lines with ids and never the solution text in order", async () => {
    const { findExercise } = await import("@/lib/exercise-projection");
    const task = (await findExercise(id))!;
    const opened = await learn.startLabArrange(id);
    if (!opened.ok || !opened.data.lines) throw new Error("expected lines");
    const payload = JSON.stringify(opened.data);
    expect(payload).not.toContain(solutionLines(task.solution).join("\\n"));
    expect(payload).not.toContain(task.solution);
    expect(opened.data.lines.map((line) => line.text)).not.toEqual(solutionLines(task.solution));
    expect(opened.data.total).toBe(solutionLines(task.solution).length);
    expect(status(id)).not.toBe("solution_revealed");
  });

  it("accepts the right order with the code for the editor and rejects others", async () => {
    const { findExercise } = await import("@/lib/exercise-projection");
    const task = (await findExercise(id))!;
    const right = solvedOrder(id, task.solution);
    const ok = await learn.checkLabOrder({ taskId: id, order: right });
    expect(ok).toEqual({ ok: true, data: { correct: true, firstWrong: -1, code: `${solutionLines(task.solution).join("\n")}\n` } });
    const wrong = await learn.checkLabOrder({ taskId: id, order: [right[1], right[0], ...right.slice(2)] });
    expect(wrong).toEqual({ ok: true, data: { correct: false, firstWrong: 0 } });
    expect(JSON.stringify(wrong)).not.toContain(task.solution.split("\n")[0]);
    expect((await learn.checkLabOrder({ taskId: id, order: ["l0", "l0", "l1", "l2", "l3"] })).ok).toBe(false);
    expect((await learn.checkLabOrder({ taskId: id, order: right, extra: 1 })).ok).toBe(false);
    expect(status(id)).not.toBe("solution_revealed");
  });

  it("refuses predict, trace and unknown tasks", async () => {
    for (const taskId of ["lab:lists:append-vs-plus", "lab:lists:trace-list-changes", "lab:nope:x", "lists", "practice:x"]) {
      expect(await learn.startLabArrange(taskId)).toEqual({ ok: false, message: "Unknown Lab task." });
      expect((await learn.revealLabSolutionLines({ taskId, count: 1 })).ok).toBe(false);
    }
  });

  it("reveals one line at a time and records it like a solution reveal", async () => {
    const other = "lab:lists:complete-slices";
    const first = await learn.revealLabSolutionLines({ taskId: other, count: 1 });
    if (!first.ok) throw new Error(first.message);
    expect(first.data.shown).toBe(1);
    expect(first.data.code.split("\n")).toHaveLength(1);
    expect(status(other)).toBe("solution_revealed");
    const all = await learn.revealLabSolutionLines({ taskId: other, count: 500 });
    if (!all.ok) throw new Error(all.message);
    expect(all.data.shown).toBe(all.data.total);
    expect((await learn.revealLabSolutionLines({ taskId: other, count: 0 })).ok).toBe(false);
    const xp = sqlite.prepare("SELECT COUNT(*) AS n FROM xp_ledger WHERE user_id = ?").get(testUser.id) as { n: number };
    expect(xp.n).toBe(0);
  });
});
