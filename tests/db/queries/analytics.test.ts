import { afterAll, describe, expect, it, vi } from "vite-plus/test";
import { queryFixture } from "./fixture";
import { LESSON_XP, payLessonXp } from "../../helpers/xp";
vi.mock("server-only", () => ({}));
const fixture = queryFixture("analytics");
const analytics = await import("@/db/queries/analytics");
const learning = await import("@/db/queries/learning");
const users = await import("@/db/queries/users");
afterAll(() => fixture.close());

describe("analytics domain summary contracts", () => {
  it("reads leaderboard identity and eligibility from primary and immediately respects deletion", async () => {
    const client = await import("@/db/client");
    const primaryAll = vi.spyOn(client, "rawAll");
    const primaryGet = vi.spyOn(client, "rawGet");
    const replicaAll = vi.spyOn(client, "rawReadAll");
    const replicaGet = vi.spyOn(client, "rawReadGet");
    try {
      await learning.markLessonViewed(6, "what-is-python", true);
      payLessonXp(fixture.sqlite, 6, "what-is-python");
      primaryAll.mockClear(); primaryGet.mockClear();
      expect((await analytics.leaderboard()).some((row) => row.userId === 6)).toBe(true);
      expect(await analytics.rankForUser(6)).not.toBeNull();
      expect(primaryAll).toHaveBeenCalled();
      expect(primaryGet).toHaveBeenCalled();
      expect(replicaAll).not.toHaveBeenCalled();
      expect(replicaGet).not.toHaveBeenCalled();
      const now = Date.now();
      const frozen = await analytics.leaderboardSnapshot(now);
      expect(frozen.rows.some((row) => row.userId === 6)).toBe(true);
      expect(frozen.nextRefreshAt - frozen.updatedAt).toBe(analytics.LEADERBOARD_REFRESH_MS);
      await users.deleteUser(6);
      // Same 2-hour window: frozen order is reused but erasure applies immediately.
      expect((await analytics.leaderboardSnapshot(now)).rows.some((row) => row.userId === 6)).toBe(false);
      expect((await analytics.leaderboard()).some((row) => row.userId === 6)).toBe(false);
      expect(await analytics.rankForUser(6)).toBeNull();
    } finally {
      primaryAll.mockRestore(); primaryGet.mockRestore();
      replicaAll.mockRestore(); replicaGet.mockRestore();
    }
  });

  it("returns complete empty-state summaries without inventing progress", async () => {
    expect(await analytics.getUserTotalXP(1)).toBe(0);
    expect(await analytics.getUserCompletedLessons(1)).toBe(0);
    expect(await analytics.latestLessonCompletionAt(1)).toBeNull();
    expect(await analytics.recentQuizAttempts(1)).toEqual([]);
    expect(await analytics.playgroundRunsCount(1)).toBe(0);
    expect(await analytics.streakForUser(1)).toBe(0);
    expect(await analytics.rankForUser(1)).toBeNull();
    expect(await analytics.dailyGoalProgress(999)).toEqual({ goal: 2, done: 0, met: false, pct: 0 });
  });
  it("uses completed practice for the personal goal while preserving verified-only XP", async () => {
    await users.setDailyGoal(1, 2);
    await learning.markLessonViewed(1, "what-is-python", true);
    payLessonXp(fixture.sqlite, 1, "what-is-python");
    fixture.sqlite.prepare("INSERT INTO exercise_attempts(user_id,lesson_id,passed,hints_used,code,created_at,practice_completed) VALUES(1,'what-is-python',0,0,'',?,1)").run(Date.now());
    const snapshot = await analytics.progressSnapshot(1);
    expect(snapshot.lessons["what-is-python"].completed).toBe(true);
    expect(snapshot.exercises["what-is-python"]).toEqual({ passed: true, attempts: 1 });
    expect(await analytics.getUserCompletedLessons(1)).toBe(1);
    expect(await analytics.getUserTotalXP(1)).toBe(LESSON_XP);
    expect(await analytics.dailyGoalProgress(1)).toEqual({ goal: 2, done: 2, met: true, pct: 100 });
    expect(await analytics.streakForUser(1)).toBe(1);
    expect(await analytics.latestLessonCompletionAt(1)).toBeGreaterThan(Date.now() - 10_000);
  });
  it("bounds heatmap reads and results for invalid or excessive requested windows", async () => {
    const today = new Date().toISOString().slice(0, 10);
    expect(await analytics.activityHeatmap(1, 1)).toEqual([{ day: today, count: 2 }]);
    expect(await analytics.activityHeatmap(1, 100_000)).toHaveLength(366);
    expect(await analytics.activityHeatmap(1, -10)).toHaveLength(1);
    expect(await analytics.activityHeatmap(1, Number.NaN)).toHaveLength(119);
    // An explicit start anchors the first square on that day and runs forward.
    const anchored = await analytics.activityHeatmap(1, 3, Date.UTC(2024, 0, 1));
    expect(anchored).toHaveLength(3);
    expect(anchored[0].day).toBe("2024-01-01");
    expect(anchored[2].day).toBe("2024-01-03");
    await learning.logActivity(1, "playground");
    expect(await analytics.playgroundRunsCount(1)).toBe(1);
  });
});
