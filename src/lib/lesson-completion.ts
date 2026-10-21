/**
 * Lesson completion shared by the lesson page's complete button and by lesson
 * quizzes. Not a "use server" module: callers authenticate the learner first,
 * so a client can never pick the user id.
 */
import { revalidatePath } from "next/cache";
import { FINAL_PASS_RATIO } from "@/lib/assessment-contract";
import { lessonHref } from "@/lib/lesson-url";
import { markLessonViewed, lessonTimerOffIds, logActivity, syncAchievements } from "@/db/queries/learning";
import { recordLessonCompletionXp } from "@/lib/xp/service";
import { lessonCompletionXp } from "@/lib/xp/contracts";

/**
 * Lessons whose page carries no per-user state (no timer, no complete button).
 * Passing the lesson quiz completes them instead.
 */
export const QUIZ_COMPLETED_LESSONS: ReadonlySet<string> = new Set(["first-program"]);

/** Same 80% bar as the final exam. */
export const passesLessonQuiz = (score: number, total: number) => total > 0 && score / total >= FINAL_PASS_RATIO;

/** Records a lesson view or completion; returns the XP awarded by this call. */
export async function recordLessonProgress(userId: number, lessonId: string, moduleId: string, completed?: boolean): Promise<number> {
  const becameCompleted = await markLessonViewed(userId, lessonId, completed);
  // The transition above is the atomic exactly-once gate (conditional RETURNING
  // on completed=0), so the award below runs only for the winning call.
  // An admin-disabled timer means no lesson XP for this learner and lesson.
  const timerOff = becameCompleted && (await lessonTimerOffIds(userId)).includes(lessonId);
  const completionAward = becameCompleted && !timerOff
    ? await recordLessonCompletionXp(userId, lessonId, lessonCompletionXp(lessonId))
    : { awarded: false, xpAwarded: 0 };
  if (becameCompleted) {
    await logActivity(userId, "lesson-complete", lessonId);
    await syncAchievements(userId);
  }
  if (completed) {
    // Refresh every surface that displays lesson progress. The literal lesson
    // path also refreshes its header badge in the same Server Action response.
    revalidatePath(lessonHref(lessonId));
    revalidatePath(`/module/${moduleId}`);
    revalidatePath("/course");
    revalidatePath("/practice");
    revalidatePath("/practice/[moduleId]", "page");
    revalidatePath("/");
    revalidatePath("/dashboard");
    revalidatePath("/leaderboard");
    revalidatePath("/achievements");
  }
  return completionAward.xpAwarded;
}
