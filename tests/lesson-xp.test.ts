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

/** X2: lesson completion pays +5 once per learner and lesson, through the ledger only. */
describe("lesson completion XP", () => {
  const xp = () =>
    (sqlite.prepare("SELECT xp FROM user_learning_stats WHERE user_id = ?").get(testUser.id) as { xp: number }).xp;
  const lessonRows = (lessonId: string) =>
    sqlite
      .prepare("SELECT amount, source, course_id AS courseId, idempotency_key AS key FROM xp_ledger WHERE user_id = ? AND target_id = ? ORDER BY id")
      .all(testUser.id, lessonId) as { amount: number; source: string; courseId: string | null; key: string }[];
  const awarded = (result: unknown) => (result as { data: { xpAwarded: number } }).data.xpAwarded;
  const lessonIds = async () => (await import("./helpers/lessons")).FULL_LESSONS.map((lesson) => lesson.id);

  it("pays 5 XP on the first completion and nothing on a repeat", async () => {
    const start = xp();
    const first = await learn.touchLesson("what-is-python", true);
    expect(first.ok).toBe(true);
    expect(awarded(first)).toBe(5);
    expect(xp()).toBe(start + 5);
    const rows = lessonRows("what-is-python");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ amount: 5, source: "lesson", key: `lesson:${testUser.id}:what-is-python` });
    expect(rows[0].courseId).toBeTruthy();

    const second = await learn.touchLesson("what-is-python", true);
    expect(awarded(second)).toBe(0);
    expect(xp()).toBe(start + 5);
    expect(lessonRows("what-is-python")).toHaveLength(1);
  });

  it("pays through the ledger alone: the pre-ledger user_xp_events table is gone (0037)", async () => {
    expect(sqlite.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE name = 'user_xp_events'").get()).toEqual({ n: 0 });
    const lessonId = (await lessonIds()).find((id) => !lessonRows(id).length && id !== "what-is-python")!;
    const before = xp();
    await learn.touchLesson(lessonId, true);
    expect(lessonRows(lessonId)).toHaveLength(1);
    expect(xp()).toBe(before + 5);
  });

  it("un-completing and completing again never pays twice", async () => {
    const lessonId = (await lessonIds()).find((id) => !lessonRows(id).length)!;
    const start = xp();
    expect(awarded(await learn.touchLesson(lessonId, true))).toBe(5);
    for (let cycle = 0; cycle < 3; cycle++) {
      await learn.touchLesson(lessonId, false);
      expect(awarded(await learn.touchLesson(lessonId, true))).toBe(0);
    }
    expect(xp()).toBe(start + 5);
    // Un-completion subtracts nothing: XP is append-only.
    await learn.touchLesson(lessonId, false);
    expect(xp()).toBe(start + 5);
  });

  it("concurrent completions pay once", async () => {
    const lessonId = (await lessonIds()).find((id) => !lessonRows(id).length)!;
    const start = xp();
    const results = await Promise.all(Array.from({ length: 8 }, async () => await learn.touchLesson(lessonId, true)));
    expect(results.map(awarded).reduce((sum, value) => sum + value, 0)).toBe(5);
    expect(xp()).toBe(start + 5);
  });

  it("a lesson whose key a pre-switch row already holds pays nothing", async () => {
    const lessonId = (await lessonIds()).find((id) => !lessonRows(id).length)!;
    // Shape of a 0030 bridge row (+10 under the old rules).
    sqlite
      .prepare("INSERT INTO xp_ledger(user_id, amount, source, target_id, idempotency_key, created_at) VALUES (?, 10, 'lesson', ?, ?, ?)")
      .run(testUser.id, lessonId, `lesson:${testUser.id}:${lessonId}`, Date.now());
    const start = xp();
    expect(awarded(await learn.touchLesson(lessonId, true))).toBe(0);
    expect(xp()).toBe(start);
  });

  it("a completion whose award was lost is repaired by the next completion request", async () => {
    const lessonId = (await lessonIds()).find((id) => !lessonRows(id).length)!;
    sqlite
      .prepare("INSERT INTO lesson_progress(user_id, lesson_id, module_id, completed, viewed_at, completed_at) VALUES (?, ?, 'basics', 1, ?, ?)")
      .run(testUser.id, lessonId, Date.now(), Date.now());
    const start = xp();
    expect(awarded(await learn.touchLesson(lessonId, true))).toBe(5);
    expect(xp()).toBe(start + 5);
  });

  it("a view never pays", async () => {
    const lessonId = (await lessonIds()).find((id) => !lessonRows(id).length)!;
    const start = xp();
    expect(awarded(await learn.touchLesson(lessonId))).toBe(0);
    expect(xp()).toBe(start);
    expect(lessonRows(lessonId)).toEqual([]);
  });
});
