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
  it("keeps notes scoped to the learner and deletes an empty note", async () => {
    await learning.saveNote(1, "what-is-python", "One private note");
    expect(await learning.getNote(2, "what-is-python")).toBe("");
    expect(await learning.listNotes(1)).toHaveLength(1);
    await learning.saveNote(1, "what-is-python", "");
    expect(await learning.listNotes(1)).toEqual([]);
  });
  it("keeps repeated completion idempotent and synchronizes achievements without duplicate awards", async () => {
    expect(await learning.markLessonViewed(1, "what-is-python", true)).toBe(true);
    expect(await learning.markLessonViewed(1, "what-is-python", true)).toBe(false);
    await learning.syncAchievements(1);
    expect(await learning.syncAchievements(1)).toEqual([]);
    expect((await learning.achievementStatsFor(1)).earned.length).toBeGreaterThan(0);
    // The completion flag pays nothing by itself since 0031; the +5 award is a
    // ledger write in recordLessonProgress (tests/lesson-xp.test.ts).
    expect(await analytics.getUserTotalXP(1)).toBe(0);
  });
  it("checks only the badges a write can move and awards what the full sync would (Phase 8, S12)", async () => {
    const client = await import("@/db/client");
    expect(await learning.markLessonViewed(2, "what-is-python", true)).toBe(true);
    // A note write cannot earn a lesson badge.
    expect(await learning.syncAchievementsFor(2, ["notesWritten"])).toEqual([]);
    const awarded = await learning.syncAchievementsFor(2, ["lessonsCompleted", "modulesCompleted", "xp", "streak"]);
    expect(awarded).toContain("first-lesson");
    // The family check left nothing for the full sync to add, and a replay adds nothing.
    expect(await learning.syncAchievements(2)).toEqual([]);
    expect(await learning.syncAchievementsFor(2, ["lessonsCompleted", "modulesCompleted", "xp", "streak"])).toEqual([]);
    // With the notes badge already held, a note write reads the earned codes and nothing else.
    await client.rawRun("INSERT INTO achievements(user_id,code,earned_at) VALUES(2,'notes-5',1)");
    const all = vi.spyOn(client, "rawAll");
    const get = vi.spyOn(client, "rawGet");
    try {
      expect(await learning.syncAchievementsFor(2, ["notesWritten"])).toEqual([]);
      expect(all).toHaveBeenCalledTimes(1);
      expect(get).not.toHaveBeenCalled();
    } finally {
      all.mockRestore();
      get.mockRestore();
    }
  });
});
