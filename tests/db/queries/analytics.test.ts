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
      expect(frozen.updatedAt).toBeLessThanOrEqual(now);
      expect(frozen.nextRefreshAt % analytics.LEADERBOARD_REFRESH_MS).toBe(0);
      await users.deleteUser(6);
      // Same hour: the stored board is reused, and erasure removed the learner from it.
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
  it("reads one page's progress exactly as the full snapshot shows it, aliases included (Phase 8, S5)", async () => {
    const { MODULES, LESSON_ALIASES } = await import("@/content");
    const [merged, survivor] = Object.entries(LESSON_ALIASES)[0];
    const courseModule = MODULES.find((item) => item.lessons.some((lesson) => lesson.id === survivor))!;
    const lessonIds = courseModule.lessons.map((lesson) => lesson.id);
    const done = lessonIds.find((id) => id !== survivor)!;
    const stamp = Date.now();
    const progress = fixture.sqlite.prepare("INSERT INTO lesson_progress(user_id,lesson_id,module_id,completed,viewed_at,completed_at) VALUES(5,?,?,?,?,?)");
    // A completion stored under a merged-away lesson counts for its survivor.
    progress.run(merged, courseModule.id, 1, stamp, stamp);
    progress.run(done, courseModule.id, 1, stamp, stamp);
    fixture.sqlite.prepare("INSERT INTO exercise_attempts(user_id,lesson_id,passed,practice_completed,created_at) VALUES(5,?,0,1,?)").run(`${done}-task`, stamp);
    fixture.sqlite.prepare("INSERT INTO exercise_attempts(user_id,lesson_id,passed,practice_completed,created_at) VALUES(5,'elsewhere-task',0,1,?)").run(stamp);
    const quizKeys = [`lesson:${done}`, `module:${courseModule.id}`];
    const page = await analytics.progressFor(5, { lessonIds, quizKeys, exerciseIds: [`${done}-task`, "never-tried"] });
    const full = await analytics.progressSnapshot(5);
    expect(page.lessons[survivor]?.completed).toBe(true);
    for (const id of lessonIds) expect(page.lessons[id]).toEqual(full.lessons[id]);
    for (const key of quizKeys) expect(page.quizzes[key]).toEqual(full.quizzes[key]);
    expect(page.exercises[`${done}-task`]).toEqual(full.exercises[`${done}-task`]);
    // Nothing outside the page is read.
    expect(page.exercises["elsewhere-task"]).toBeUndefined();
    expect(Object.keys(page.lessons).every((id) => lessonIds.includes(id))).toBe(true);
    // Lists longer than D1's parameter budget are split, not refused.
    const many = Array.from({ length: 250 }, (_, index) => `bulk-${index}`);
    expect((await analytics.progressFor(5, { lessonIds: many, exerciseIds: many })).lessons).toEqual({});
  });
  it("ranks a viewer from one stored row per board and their own row, never counting learners ahead (Phase 8, S13)", async () => {
    const client = await import("@/db/client");
    const { currentSeason } = await import("@/lib/xp/seasons");
    await learning.markLessonViewed(4, "what-is-python", true);
    payLessonXp(fixture.sqlite, 4, "what-is-python");
    const window = Date.UTC(2026, 11, 8, 1);
    const board = { seasonId: currentSeason().id, courseId: null };
    const first = await analytics.rankForUser(4, window);
    const season = await analytics.seasonRankForUser(4, board, window);
    expect(first).not.toBeNull();
    expect(season).not.toBeNull();
    const all = vi.spyOn(client, "rawAll");
    const get = vi.spyOn(client, "rawGet");
    try {
      // A later visit in the same hour: per board, the stored row and the viewer's row; no rebuild, no count.
      expect(await analytics.rankForUser(4, window + 60_000)).toBe(first);
      expect(await analytics.seasonRankForUser(4, board, window + 60_000)).toBe(season);
      expect(get).toHaveBeenCalledTimes(4);
      expect(all).not.toHaveBeenCalled();
      expect(get.mock.calls.every(([sql]) => !String(sql).includes("COUNT("))).toBe(true);
    } finally {
      all.mockRestore();
      get.mockRestore();
    }
    // Deactivation hides the rank at once; coming back places the learner live again.
    fixture.sqlite.prepare("UPDATE users SET active=0 WHERE id=4").run();
    expect(await analytics.rankForUser(4, window + 120_000)).toBeNull();
    expect(await analytics.seasonRankForUser(4, board, window + 120_000)).toBeNull();
    fixture.sqlite.prepare("UPDATE users SET active=1 WHERE id=4").run();
    expect(await analytics.rankForUser(4, window + 180_000)).toBe(first);
  });
});
