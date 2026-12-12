/**
 * Lesson completion shared by the lesson page's complete button and by lesson
 * quizzes. Not a "use server" module: callers authenticate the learner first,
 * so a client can never pick the user id.
 */
import { revalidatePath } from "next/cache";
import { FINAL_PASS_RATIO } from "@/lib/assessment-contract";
import { pathForLesson, pathForModule } from "@/lib/routes";
import { markLessonViewed, logActivity, syncAchievementsFor } from "@/db/queries/learning";
import { awardXp, xpKeys } from "@/lib/xp/ledger";
import { XP_RULES } from "@/lib/xp/rules";
import { getModule } from "@/content";

export { QUIZ_COMPLETED_LESSONS } from "@/lib/lesson-completion-rules";

/** Same 80% bar as the final exam. */
export const passesLessonQuiz = (score: number, total: number) => total > 0 && score / total >= FINAL_PASS_RATIO;

/**
 * Awards lesson completion XP (+5, XP_SEASONS_PLAN.md section 3) once per
 * learner and lesson through the ledger. The insert is guarded by the stored
 * completion flag and keyed `lesson:<user>:<lesson>`, the key 0030's legacy
 * markers and bridge rows already hold for lessons completed before the
 * switch, so un-completing and completing again never pays twice. It runs on
 * every completion request, not only the winning transition, so a request
 * that failed between the two writes is repaired by the next one.
 */
async function awardLessonCompletion(userId: number, lessonId: string, moduleId: string): Promise<number> {
  return await awardXp({
    userId,
    source: "lesson",
    targetId: lessonId,
    courseId: getModule(moduleId)?.course ?? null,
    key: xpKeys.once("lesson", userId, lessonId),
    amount: XP_RULES.lessonComplete,
    guard: {
      sql: "EXISTS (SELECT 1 FROM lesson_progress WHERE user_id = ? AND lesson_id = ? AND completed = 1)",
      params: [userId, lessonId],
    },
  });
}

/** What one lesson progress write changed: the XP it awarded and the badge codes it earned. */
export type LessonProgressOutcome = { xpAwarded: number; newAchievements: string[] };

/** Records a lesson view or completion; returns the XP and the new badges this call awarded. */
export async function recordLessonProgress(userId: number, lessonId: string, moduleId: string, completed?: boolean): Promise<LessonProgressOutcome> {
  // The transition is the atomic exactly-once gate for activity and badges
  // (conditional RETURNING on completed=0).
  const becameCompleted = await markLessonViewed(userId, lessonId, completed);
  const xpAwarded = completed === true ? await awardLessonCompletion(userId, lessonId, moduleId) : 0;
  let newAchievements: string[] = [];
  if (becameCompleted) {
    await logActivity(userId, "lesson-complete", lessonId);
    newAchievements = await syncAchievementsFor(userId, ["lessonsCompleted", "modulesCompleted", "xp", "streak"]);
  }
  if (completed) {
    // Refresh every surface that displays lesson progress. The literal lesson
    // path also refreshes its header badge in the same Server Action response.
    revalidatePath(pathForLesson(lessonId));
    revalidatePath(pathForModule(moduleId));
    revalidatePath("/courses");
    revalidatePath("/courses/[course]", "page");
    revalidatePath("/labs");
    revalidatePath("/labs/[course]/[module]", "page");
    revalidatePath("/");
    revalidatePath("/dashboard");
    revalidatePath("/leaderboard");
    revalidatePath("/achievements");
  }
  return { xpAwarded, newAchievements };
}
