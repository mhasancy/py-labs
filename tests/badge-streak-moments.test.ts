/**
 * Improvement guide WI-2: learning actions return the badges they just earned,
 * and a lesson completion returns the streak and daily goal for the lesson
 * page. Display only: no XP amount changes (tests/lesson-xp.test.ts).
 */
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it, expect, beforeAll, vi } from "vite-plus/test";
import Database from "better-sqlite3";
import { applyLocalMigrations } from "../script/migrations";

process.env.PYLABS_DB = join(mkdtempSync(join(tmpdir(), "pylabs-badge-moments-")), "test.db");
vi.mock("server-only", () => ({}));

const testUser = { id: 202, name: "Learner Two", email: "learner2@mahadi.net", role: "learner", dailyGoal: 2 };
vi.mock("@/lib/session", () => ({ currentUser: vi.fn(async () => testUser) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/rate-limit", () => ({ enforceRateLimit: vi.fn(async () => true) }));

let sqlite: Database.Database;
let learn: typeof import("@/app/actions/learn");
let analytics: typeof import("@/db/queries/analytics");

beforeAll(async () => {
  sqlite = new Database(process.env.PYLABS_DB);
  applyLocalMigrations(sqlite);
  sqlite
    .prepare(
      `INSERT INTO users (id, email, username, name, password_hash, role, active, created_at)
       VALUES (?, ?, ?, ?, 'hash', ?, 1, ?)`,
    )
    .run(testUser.id, testUser.email, "learner2", testUser.name, "learner", Date.now());
  learn = await import("@/app/actions/learn");
  analytics = await import("@/db/queries/analytics");
});

type Completed = { ok: true; data: { xpAwarded: number; newAchievements: string[]; momentum?: { streak: number; goal: number; done: number; met: boolean; pct: number } } };

describe("lesson completion returns badges and momentum", () => {
  it("returns the first-lesson badge once, with the streak and goal the dashboard shows", async () => {
    const lessons = (await import("./helpers/lessons")).FULL_LESSONS;
    const first = await learn.touchLesson(lessons[0].id, true) as Completed;
    expect(first.ok).toBe(true);
    expect(first.data.xpAwarded).toBe(5);
    expect(first.data.newAchievements).toContain("first-lesson");

    const dashboardGoal = await analytics.dailyGoalProgress(testUser.id, testUser.dailyGoal);
    const dashboardStreak = await analytics.streakForUser(testUser.id);
    expect(first.data.momentum).toEqual({
      streak: dashboardStreak,
      goal: dashboardGoal.goal,
      done: dashboardGoal.done,
      met: dashboardGoal.met,
      pct: dashboardGoal.pct,
    });
    expect(first.data.momentum?.streak).toBe(1);
    expect(first.data.momentum?.done).toBe(1);
    expect(first.data.momentum?.met).toBe(false);

    const again = await learn.touchLesson(lessons[0].id, true) as Completed;
    expect(again.data.newAchievements).toEqual([]);

    const second = await learn.touchLesson(lessons[1].id, true) as Completed;
    expect(second.data.newAchievements).not.toContain("first-lesson");
    expect(second.data.momentum).toMatchObject({ done: 2, goal: 2, met: true, pct: 100 });
  });

  it("a view returns no momentum and no badges", async () => {
    const lessons = (await import("./helpers/lessons")).FULL_LESSONS;
    const view = await learn.touchLesson(lessons[2].id) as Completed;
    expect(view.ok).toBe(true);
    expect(view.data.momentum).toBeUndefined();
    expect(view.data.newAchievements).toEqual([]);
  });

  it("the fifth new note returns the notes badge, once", async () => {
    const lessons = (await import("./helpers/lessons")).FULL_LESSONS;
    const keys = ["general", ...lessons.slice(0, 4).map((lesson) => lesson.id)];
    const earned: string[][] = [];
    for (const key of keys) {
      const result = await learn.updateNote(key, `note for ${key}`);
      expect(result.ok).toBe(true);
      if (result.ok) earned.push(result.data.newAchievements);
    }
    expect(earned.slice(0, 4).flat()).toEqual([]);
    expect(earned[4]).toEqual(["notes-5"]);
    const edit = await learn.updateNote(keys[0], "edited");
    if (edit.ok) expect(edit.data.newAchievements).toEqual([]);
  });
});
