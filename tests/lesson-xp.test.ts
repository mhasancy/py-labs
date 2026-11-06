import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it, expect, beforeAll, vi } from "vite-plus/test";
import Database from "better-sqlite3";
import { applyLocalMigrations } from "../script/migrations";
import { practiceSubmissionSchema } from "../src/lib/assessment";

// Isolated temp database for this file.
process.env.PYLABS_DB = join(
  mkdtempSync(join(tmpdir(), "pylabs-lesson-xp-")),
  "test.db",
);
vi.mock("server-only", () => ({}));

const testUser = { id: 101, name: "Learner One", email: "learner1@mahadi.net", role: "learner" };
vi.mock("@/lib/session", () => ({
  currentUser: vi.fn(async () => testUser),
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("@/lib/rate-limit", () => ({
  enforceRateLimit: vi.fn(async () => true),
}));

let sqlite: Database.Database;
let learn: typeof import("@/app/actions/learn");
let xpService: typeof import("@/lib/xp/service");

beforeAll(async () => {
  sqlite = new Database(process.env.PYLABS_DB);
  applyLocalMigrations(sqlite);
  const now = Date.now();
  sqlite
    .prepare(
      `INSERT INTO users (id, email, username, name, password_hash, role, active, created_at)
       VALUES (?, ?, ?, ?, 'hash', ?, 1, ?)`,
    )
    .run(testUser.id, testUser.email, "learner1", testUser.name, "learner", now);
  learn = await import("@/app/actions/learn");
  xpService = await import("@/lib/xp/service");
});

describe("practice submission validation", () => {
  it("accepts the exact payload shape clients send (solutionViewed/difficulty included)", () => {
    const parsed = practiceSubmissionSchema.safeParse({
      lessonId: "what-is-python",
      code: "print('hi')",
      reportedOutput: "hi",
      hintsUsed: 0,
      solutionViewed: false,
      difficulty: "easy",
    });
    expect(parsed.success).toBe(true);
  });
  it("still rejects unknown keys and empty code", () => {
    expect(
      practiceSubmissionSchema.safeParse({
        lessonId: "what-is-python",
        code: "print('hi')",
        forgedXp: 999,
      }).success,
    ).toBe(false);
    expect(
      practiceSubmissionSchema.safeParse({ lessonId: "what-is-python", code: "" }).success,
    ).toBe(false);
  });
});

describe("lesson completion XP", () => {
  it("awards minutes-based XP on the first completion only", async () => {
    const first = await learn.touchLesson("what-is-python", true);
    expect(first.ok).toBe(true);
    const awarded = (first as { data: { xpAwarded: number } }).data.xpAwarded;
    expect(awarded).toBeGreaterThan(0);

    const bySource = () => Object.fromEntries((sqlite
      .prepare("SELECT source, SUM(amount) AS total FROM user_xp_events WHERE user_id = ? GROUP BY source")
      .all(testUser.id) as { source: string; total: number }[]).map((row) => [row.source, row.total]));
    // The timer award, plus the ledger entry for the completion's +10 (F016).
    expect(bySource()).toEqual({ lesson_timer: awarded, lesson: 10 });

    const second = await learn.touchLesson("what-is-python", true);
    expect(second.ok).toBe(true);
    expect((second as { data: { xpAwarded: number } }).data.xpAwarded).toBe(0);

    expect(bySource()).toEqual({ lesson_timer: awarded, lesson: 10 });
  });

  it("recordLessonCompletionXp awards for a fresh transition", async () => {
    const res = await xpService.recordLessonCompletionXp(101, "variables-constants", 12);
    expect(res).toEqual({ awarded: true, xpAwarded: 12 });
  });

  it("awards +5 XP for regular lesson and +10 XP for project completion", async () => {
    const regularRes = await xpService.recordLessonCompletionXp(101, "for-loop");
    expect(regularRes).toEqual({ awarded: true, xpAwarded: 5 });

    const projectRes = await xpService.recordLessonCompletionXp(101, "project-todo-list");
    expect(projectRes).toEqual({ awarded: true, xpAwarded: 10 });
  });

  it("un-completing and completing again does not pay the timer award twice (F006)", async () => {
    const xp = () =>
      (sqlite.prepare("SELECT xp FROM user_learning_stats WHERE user_id = ?").get(testUser.id) as { xp: number }).xp;
    const timerEvents = (lessonId: string) =>
      (sqlite.prepare("SELECT COUNT(*) AS n FROM user_xp_events WHERE user_id = ? AND source = 'lesson_timer' AND target_id = ?")
        .get(testUser.id, lessonId) as { n: number }).n;
    const { FULL_LESSONS: LESSONS } = await import("./helpers/lessons");
    const lessonId = LESSONS.find((item) => !["what-is-python", "variables-constants"].includes(item.id))!.id;
    const start = xp();
    const first = await learn.touchLesson(lessonId, true);
    expect((first as { data: { xpAwarded: number } }).data.xpAwarded).toBeGreaterThan(0);
    const afterFirst = xp();

    for (let cycle = 0; cycle < 3; cycle++) {
      expect((await learn.touchLesson(lessonId, false)).ok).toBe(true);
      const again = await learn.touchLesson(lessonId, true);
      expect((again as { data: { xpAwarded: number } }).data.xpAwarded).toBe(0);
    }
    expect(timerEvents(lessonId)).toBe(1);
    // Net XP equals a single completion, however many cycles were made.
    expect(xp()).toBe(afterFirst);
    expect(afterFirst).toBeGreaterThan(start);
  });
});

describe("exercise XP is server-authoritative", () => {
  const easyLesson = "what-is-python";
  const expectedOutputFor = async (id: string) => {
    const { findExercise } = await import("@/lib/exercise-projection");
    return (await findExercise(id))!.expectedOutput!;
  };
  const xpEvents = (exerciseId: string) =>
    sqlite.prepare("SELECT amount FROM user_xp_events WHERE user_id = ? AND source = 'exercise' AND target_id = ?")
      .all(testUser.id, exerciseId) as { amount: number }[];

  it("ignores a client difficulty and awards the curriculum value", async () => {
    const { exerciseDifficulty } = await import("@/lib/exercise-projection");
    const { EXERCISE_BASE_XP } = await import("@/lib/xp/contracts");
    const result = await learn.submitExercise({
      lessonId: easyLesson,
      code: "print('x')",
      reportedOutput: await expectedOutputFor(easyLesson),
      difficulty: "very_hard",
    });
    expect(result.ok).toBe(true);
    const expected = EXERCISE_BASE_XP[exerciseDifficulty(easyLesson)];
    expect(expected).toBeLessThan(EXERCISE_BASE_XP.very_hard);
    expect((result as { data: { earnedXp: number } }).data.earnedXp).toBe(expected);
    expect(xpEvents(easyLesson)).toEqual([{ amount: expected }]);
  });

  it("charges hints recorded by the server even when the client reports none", async () => {
    const { findExercise, clientExercise } = await import("@/lib/exercise-projection");
    const { calculateExerciseAvailableXp } = await import("@/lib/xp/contracts");
    const { FULL_LESSONS: LESSONS } = await import("./helpers/lessons");
    const lesson = LESSONS.find((item) => item.id !== easyLesson && (item.exercise?.hints.length ?? 0) >= 2)!;
    const hint = await learn.revealExerciseHint(lesson.id, 1);
    expect(hint).toEqual({ ok: true, data: { hint: (await findExercise(lesson.id))!.hints[1] } });
    expect((await learn.revealExerciseHint(lesson.id, 99)).ok).toBe(false);
    expect((await learn.revealExerciseHint("invented", 0)).ok).toBe(false);
    const result = await learn.submitExercise({
      lessonId: lesson.id,
      code: "print('x')",
      reportedOutput: await expectedOutputFor(lesson.id),
      hintsUsed: 0,
    });
    const base = clientExercise(lesson.id, lesson.exercise!).baseXp;
    expect((result as { data: { earnedXp: number } }).data.earnedXp).toBe(calculateExerciseAvailableXp(base, 2));
  });

  it("awards nothing after a server-recorded solution reveal, whatever the client claims", async () => {
    const { FULL_LESSONS: LESSONS } = await import("./helpers/lessons");
    const lesson = LESSONS.filter((item) => item.exercise && item.id !== easyLesson).at(-1)!;
    const revealed = await learn.revealExerciseSolution(lesson.id);
    expect(revealed).toEqual({ ok: true, data: { solution: lesson.exercise!.solution } });
    const result = await learn.submitExercise({
      lessonId: lesson.id,
      code: "print('x')",
      reportedOutput: await expectedOutputFor(lesson.id),
      solutionViewed: false,
    });
    expect((result as { data: { earnedXp: number } }).data.earnedXp).toBe(0);
    expect(xpEvents(lesson.id)).toEqual([]);
  });

  it("never ships solutions or hint text in the client projection", async () => {
    const { clientExercise, clientLab } = await import("@/lib/exercise-projection");
    const { MODULES } = await import("@/content");
    const { FULL_LESSONS: LESSONS } = await import("./helpers/lessons");
    const lesson = LESSONS.find((item) => item.exercise)!;
    const projected = clientExercise(lesson.id, lesson.exercise!);
    expect(projected).not.toHaveProperty("solution");
    expect(projected).not.toHaveProperty("hints");
    expect(projected.hintCount).toBe(lesson.exercise!.hints.length);
    const lab = MODULES.flatMap((item) => item.practice?.labs ?? [])[0];
    expect(clientLab(lab)).not.toHaveProperty("solution");
    expect(clientLab(lab)).not.toHaveProperty("hints");
  });
});

describe("worked-example XP (F005)", () => {
  const workedCount = () =>
    (sqlite.prepare("SELECT COUNT(*) AS n FROM user_worked_example_records WHERE user_id = ?").get(testUser.id) as { n: number }).n;
  const run = (lessonId: string) =>
    learn.submitWorkedExample({ lessonId, originalCode: "print(1)", currentCode: "print(2)", output: "2\n" });

  it("refuses IDs that do not name a runnable code block of a real lesson", async () => {
    const { FULL_LESSONS: LESSONS } = await import("./helpers/lessons");
    const lesson = LESSONS.find((item) => item.blocks.some((block) => block.type === "code" && block.runnable !== false))!;
    const before = workedCount();
    for (const forged of ["not-a-lesson#0", `${lesson.id}#no-such-block`, lesson.id, "#0", `invented-${Date.now()}`]) {
      const result = await run(forged);
      expect(result.ok, forged).toBe(false);
    }
    expect(workedCount()).toBe(before);
  });

  it("awards a real worked example once", async () => {
    const { FULL_LESSONS: LESSONS } = await import("./helpers/lessons");
    const lesson = LESSONS.find((item) => item.blocks.some((block) => block.type === "code" && block.runnable !== false))!;
    const index = lesson.blocks.findIndex((block) => block.type === "code" && block.runnable !== false);
    const block = lesson.blocks[index] as { caption?: string };
    const id = `${lesson.id}#${block.caption ?? index}`;
    const first = await run(id);
    expect(first).toMatchObject({ ok: true, data: { awarded: true } });
    const second = await run(id);
    expect(second).toMatchObject({ ok: true, data: { awarded: false, xpAwarded: 0 } });
  });
});

describe("module lab lock", () => {
  it("refuses a lab until the module's lessons and lesson quizzes are done", async () => {
    const { getModule } = await import("@/content");
    const { LAB_LOCKED_MESSAGE } = await import("@/lib/practice-lock");
    const basics = getModule("basics")!;
    const lab = basics.practice!.labs[0];
    const submission = {
      lessonId: `practice:${lab.id}`,
      code: "print('x')",
      reportedOutput: lab.expectedOutput,
      hintsUsed: 0,
      solutionViewed: false,
    };
    const labRecord = () => sqlite
      .prepare("SELECT status FROM user_exercise_records WHERE user_id = ? AND exercise_id = ?")
      .get(testUser.id, submission.lessonId);

    expect(await learn.submitExercise(submission)).toEqual({ ok: false, message: LAB_LOCKED_MESSAGE });
    expect(labRecord()).toBeUndefined();

    const now = Date.now();
    for (const lesson of basics.lessons) {
      sqlite.prepare(
        `INSERT INTO lesson_progress (user_id, lesson_id, module_id, viewed_at, completed, completed_at)
         VALUES (?, ?, ?, ?, 1, ?)
         ON CONFLICT(user_id, lesson_id) DO UPDATE SET completed = 1, completed_at = excluded.completed_at`,
      ).run(testUser.id, lesson.id, basics.id, now, now);
    }
    // Lessons alone are not enough: every lesson quiz needs a verified attempt.
    expect(await learn.submitExercise(submission)).toEqual({ ok: false, message: LAB_LOCKED_MESSAGE });

    for (const lesson of basics.lessons) {
      sqlite.prepare(
        `INSERT INTO learning_quiz_best (user_id, scope, target_id, best_score, total, perfect, attempts)
         VALUES (?, 'lesson', ?, 5, 10, 0, 1)
         ON CONFLICT(user_id, scope, target_id) DO NOTHING`,
      ).run(testUser.id, lesson.id);
    }
    const unlocked = await learn.submitExercise(submission);
    expect(unlocked.ok).toBe(true);
    expect(labRecord()).toEqual({ status: "solved" });
  });
});
