import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it, expect, beforeAll, vi } from "vitest";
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

    const stored = sqlite
      .prepare("SELECT SUM(amount) AS total FROM user_xp_events WHERE user_id = ?")
      .get(testUser.id) as { total: number };
    expect(stored.total).toBe(awarded);

    const second = await learn.touchLesson("what-is-python", true);
    expect(second.ok).toBe(true);
    expect((second as { data: { xpAwarded: number } }).data.xpAwarded).toBe(0);

    const after = sqlite
      .prepare("SELECT SUM(amount) AS total FROM user_xp_events WHERE user_id = ?")
      .get(testUser.id) as { total: number };
    expect(after.total).toBe(awarded);
  });

  it("recordLessonCompletionXp awards for a fresh transition", async () => {
    const res = await xpService.recordLessonCompletionXp(101, "variables-constants", 12);
    expect(res).toEqual({ awarded: true, xpAwarded: 12 });
  });
});
