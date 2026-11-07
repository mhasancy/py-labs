import { afterAll, describe, expect, it, vi } from "vite-plus/test";
import { queryFixture } from "./fixture";
vi.mock("server-only", () => ({}));
const fixture = queryFixture("learning");
const learning = await import("@/db/queries/learning");
const analytics = await import("@/db/queries/analytics");
afterAll(() => fixture.close());

describe("learning domain authority and learner-owned state", () => {
  it("rejects retired client-score, exercise-flag and review-boolean entry points", async () => {
    await expect(learning.recordQuiz({ userId: 1, score: 99999 })).rejects.toThrow("createQuizAttempt");
    await expect(learning.recordExercise({ userId: 1, lessonId: "what-is-python", passed: true, hintsUsed: 0, code: "print(1)" })).rejects.toThrow("Client-graded");
    await expect(learning.queueMissedQuestions(1, "what-is-python", [])).rejects.toThrow();
    await expect(learning.dueReviews(1)).rejects.toThrow();
    await expect(learning.gradeReview(1, true)).rejects.toThrow();
    expect(await analytics.getUserTotalXP(1)).toBe(0);
  });
  it("keeps notes and bookmarks scoped to the learner and deletes an empty note", async () => {
    await learning.saveNote(1, "what-is-python", "One private note");
    expect(await learning.getNote(2, "what-is-python")).toBe("");
    expect(await learning.listNotes(1)).toHaveLength(1);
    expect(await learning.toggleBookmark(1, "lesson", "what-is-python")).toBe(true);
    expect(await learning.isBookmarked(2, "lesson", "what-is-python")).toBe(false);
    expect(await learning.listBookmarks(1)).toHaveLength(1);
    expect(await learning.toggleBookmark(1, "lesson", "what-is-python")).toBe(false);
    await learning.saveNote(1, "what-is-python", "");
    expect(await learning.listNotes(1)).toEqual([]);
  });
  it("keeps repeated completion idempotent and synchronizes achievements without duplicate awards", async () => {
    expect(await learning.markLessonViewed(1, "what-is-python", true)).toBe(true);
    expect(await learning.markLessonViewed(1, "what-is-python", true)).toBe(false);
const xpService = await import("@/lib/xp/service");
expect((await xpService.recordLessonCompletionXp(1, "what-is-python")).awarded).toBe(true);
expect((await xpService.recordLessonCompletionXp(1, "what-is-python")).awarded).toBe(false);
    await learning.syncAchievements(1);
    expect(await learning.syncAchievements(1)).toEqual([]);
    expect((await learning.achievementStatsFor(1)).earned.length).toBeGreaterThan(0);
    expect(await analytics.getUserTotalXP(1)).toBe(5);
  });
  it("counts completion of a merged hidden lesson for the lesson that replaced it", async () => {
    expect(await learning.isLessonCompleted(2, "first-program")).toBe(false);
    // Hidden lessons can no longer be completed, so seed the row an earlier release left behind.
    const { rawRun } = await import("@/db/client");
    await rawRun("INSERT INTO lesson_progress(user_id,lesson_id,module_id,completed,viewed_at,completed_at) VALUES(2,'syntax-comments','basics',1,1000,1000)");
    expect(await learning.isLessonCompleted(2, "first-program")).toBe(true);
    expect(await learning.isLessonCompleted(2, "operators")).toBe(false);
    expect((await analytics.progressSnapshot(2)).lessons["first-program"]?.completed).toBe(true);
  });
});
