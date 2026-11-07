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
  it("awards 5 XP on the first completion only", async () => {
    const first = await learn.touchLesson("what-is-python", true);
    expect(first.ok).toBe(true);
    expect((first as { data: { xpAwarded: number } }).data.xpAwarded).toBe(5);

    const bySource = () => Object.fromEntries((sqlite
      .prepare("SELECT source, SUM(amount) AS total FROM xp_ledger WHERE user_id = ? GROUP BY source")
      .all(testUser.id) as { source: string; total: number }[]).map((row) => [row.source, row.total]));
    expect(bySource()).toEqual({ lesson: 5 });

    const second = await learn.touchLesson("what-is-python", true);
    expect(second.ok).toBe(true);
    expect((second as { data: { xpAwarded: number } }).data.xpAwarded).toBe(0);
    expect(bySource()).toEqual({ lesson: 5 });
  });

  it("recordLessonCompletionXp awards only for a completed lesson, once", async () => {
    expect(await xpService.recordLessonCompletionXp(101, "variables-constants")).toEqual({ awarded: false, xpAwarded: 0 });
    const { moduleForLesson } = await import("@/content");
    sqlite
      .prepare("INSERT INTO lesson_progress (user_id, lesson_id, module_id, completed, completed_at, viewed_at) VALUES (?, ?, ?, 1, ?, ?)")
      .run(101, "variables-constants", moduleForLesson("variables-constants")!.id, Date.now(), Date.now());
    expect(await xpService.recordLessonCompletionXp(101, "variables-constants")).toEqual({ awarded: true, xpAwarded: 5 });
    expect(await xpService.recordLessonCompletionXp(101, "variables-constants")).toEqual({ awarded: false, xpAwarded: 0 });
  });

  it("un-completing and completing again does not pay twice", async () => {
    const xp = () =>
      (sqlite.prepare("SELECT xp FROM user_learning_stats WHERE user_id = ?").get(testUser.id) as { xp: number }).xp;
    const { RELEASED_LESSONS: LESSONS } = await import("./helpers/lessons");
    const lessonId = LESSONS.find((item) => !["what-is-python", "variables-constants"].includes(item.id))!.id;
    const start = xp();
    const first = await learn.touchLesson(lessonId, true);
    expect((first as { data: { xpAwarded: number } }).data.xpAwarded).toBe(5);
    const afterFirst = xp();

    for (let cycle = 0; cycle < 3; cycle++) {
      expect((await learn.touchLesson(lessonId, false)).ok).toBe(true);
      const again = await learn.touchLesson(lessonId, true);
      expect((again as { data: { xpAwarded: number } }).data.xpAwarded).toBe(0);
    }
    expect(xp()).toBe(afterFirst);
    expect(afterFirst).toBe(start + 5);
  });
});

describe("exercise practice earns no XP", () => {
  const easyLesson = "what-is-python";
  const expectedOutputFor = async (id: string) => {
    const { findExercise } = await import("@/lib/exercise-projection");
    return (await findExercise(id))!.expectedOutput!;
  };
  const exerciseLedgerRows = () =>
    (sqlite.prepare("SELECT COUNT(*) AS n FROM xp_ledger WHERE user_id = ? AND source NOT IN ('legacy','lesson')")
      .get(testUser.id) as { n: number }).n;

  it("passes server-checked output with zero XP", async () => {
    const result = await learn.submitExercise({
      lessonId: easyLesson,
      code: "print('x')",
      reportedOutput: await expectedOutputFor(easyLesson),
      difficulty: "very_hard",
    });
    expect(result.ok).toBe(true);
    expect((result as { data: { xpAwarded: number } }).data.xpAwarded).toBe(0);
    expect(exerciseLedgerRows()).toBe(0);
  });

  it("records server-side hints even when the client reports none", async () => {
    const { findExercise } = await import("@/lib/exercise-projection");
    const { RELEASED_LESSONS: LESSONS } = await import("./helpers/lessons");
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
    expect((result as { data: { xpAwarded: number } }).data.xpAwarded).toBe(0);
    const record = sqlite
      .prepare("SELECT hints_used FROM user_exercise_records WHERE user_id = ? AND exercise_id = ?")
      .get(testUser.id, lesson.id) as { hints_used: number };
    expect(record.hints_used).toBe(2);
  });

  it("keeps a server-recorded solution reveal, whatever the client claims", async () => {
    const { RELEASED_LESSONS: LESSONS } = await import("./helpers/lessons");
    const lesson = LESSONS.filter((item) => item.exercise && item.id !== easyLesson).at(-1)!;
    const revealed = await learn.revealExerciseSolution(lesson.id);
    expect(revealed).toEqual({ ok: true, data: { solution: lesson.exercise!.solution } });
    const result = await learn.submitExercise({
      lessonId: lesson.id,
      code: "print('x')",
      reportedOutput: await expectedOutputFor(lesson.id),
      solutionViewed: false,
    });
    expect((result as { data: { status: string } }).data.status).toBe("solution_revealed");
    expect(exerciseLedgerRows()).toBe(0);
  });

  it("never ships solutions or hint text in the client projection", async () => {
    const { clientExercise, clientLab } = await import("@/lib/exercise-projection");
    const { MODULES } = await import("@/content");
    const { RELEASED_LESSONS: LESSONS } = await import("./helpers/lessons");
    const lesson = LESSONS.find((item) => item.exercise)!;
    const projected = clientExercise(lesson.exercise!);
    expect(projected).not.toHaveProperty("solution");
    expect(projected).not.toHaveProperty("hints");
    expect(projected.hintCount).toBe(lesson.exercise!.hints.length);
    const lab = MODULES.flatMap((item) => item.practice?.labs ?? [])[0];
    expect(clientLab(lab)).not.toHaveProperty("solution");
    expect(clientLab(lab)).not.toHaveProperty("hints");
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
