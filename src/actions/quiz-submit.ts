"use server";
import { enforceRateLimit } from "@/lib/rate-limit";
import { currentUser } from "@/lib/session";
import { createQuizAttempt, finalizeQuizAttempt, AssessmentError } from "@/lib/assessment";
import type { AssessmentScope, AssessmentResult, IssuedAssessment } from "@/lib/assessment-contract";
import type { ActionResult } from "@/lib/scoring";
import { revalidatePath } from "next/cache";
import { invalidateLeaderboardCache, progressSnapshot } from "@/db/queries/analytics";
import { isLessonCompleted, syncAchievements } from "@/db/queries/learning";
import { getModule, courseModules, exerciseIdsForModule, moduleForLesson } from "@/content";
import { courseUnlocked } from "@/db/queries/certificates";
import { COURSE_LOCKED_MESSAGE, resolveFinalTarget } from "@/lib/courses";
import { QUIZ_COMPLETED_LESSONS, passesLessonQuiz, recordLessonProgress } from "@/lib/lesson-completion";

export async function beginQuiz(scope:AssessmentScope,targetId:string):Promise<ActionResult<IssuedAssessment>> {
  const user=await currentUser();
  if(!user) return {ok:false,message:"Sign in to save an assessment."};
  if(!await enforceRateLimit("learning", String(user.id))) return {ok:false,message:"Too many learning updates. Please try again later."};
  const final = scope === "final" ? resolveFinalTarget(targetId) : undefined;
  if (scope === "final" && !final) return { ok: false, message: "Unknown assessment." };
  const courseId = final?.course.id ?? (scope === "module" ? getModule(targetId) : moduleForLesson(targetId))?.course;
  // Checked on primary in the action, not only in the page. A placement exam needs its own course unlocked.
  if (courseId && !await courseUnlocked(user.id, courseId)) return { ok: false, message: COURSE_LOCKED_MESSAGE };
  if (scope === "lesson") {
    // Quiz-completed lessons have no complete button, so their quiz is open.
    if (!QUIZ_COMPLETED_LESSONS.has(targetId) && !await isLessonCompleted(user.id, targetId)) {
      return { ok: false, message: "You must complete the lesson before attempting its quiz." };
    }
  } else if (scope === "module") {
    const courseModule = getModule(targetId);
    if (!courseModule) return { ok: false, message: "Module not found." };
    const progress = await progressSnapshot(user.id);
    const incompleteLessons = courseModule.lessons.filter((l) => !progress.lessons[l.id]?.completed);
    if (incompleteLessons.length > 0) {
      return { ok: false, message: "You must complete all lessons in this module before taking the module exam." };
    }
    const incompleteQuizzes = courseModule.lessons.filter((l) => !progress.quizzes["lesson:" + l.id]);
    if (incompleteQuizzes.length > 0) {
      return { ok: false, message: "You must complete all lesson quizzes in this module before taking the module exam." };
    }
    const exerciseIds = exerciseIdsForModule(courseModule);
    const incompleteExercises = exerciseIds.filter((id) => !progress.exercises[id]?.passed);
    if (incompleteExercises.length > 0) {
      return { ok: false, message: "You must complete all coding practice in this module before taking the module exam." };
    }
  } else if (final && !final.placement) {
    // Placement exams have no lesson gates; a course final checks only that course's modules.
    const progress = await progressSnapshot(user.id);
    for (const courseModule of courseModules(final.course.id)) {
      const incompleteLessons = courseModule.lessons.filter((l) => !progress.lessons[l.id]?.completed);
      if (incompleteLessons.length > 0) {
        return { ok: false, message: "You must complete all lessons across all modules before taking the final exam." };
      }
      const incompleteQuizzes = courseModule.lessons.filter((l) => !progress.quizzes["lesson:" + l.id]);
      if (incompleteQuizzes.length > 0) {
        return { ok: false, message: "You must complete all lesson quizzes across all modules before taking the final exam." };
      }
      const exerciseIds = exerciseIdsForModule(courseModule);
      const incompleteExercises = exerciseIds.filter((id) => !progress.exercises[id]?.passed);
      if (incompleteExercises.length > 0) {
        return { ok: false, message: "You must complete all coding practice exercises before taking the final exam." };
      }
      if (!progress.quizzes["module:" + courseModule.id]) {
        return { ok: false, message: `You must complete the module exam for ${courseModule.title} before taking the final exam.` };
      }
    }
  }
  try{return {ok:true,data:await createQuizAttempt(user.id,scope,targetId)};}
  catch(error){if(!(error instanceof AssessmentError)) console.error("assessment.issue.failed");return {ok:false,message:error instanceof AssessmentError?error.message:"Could not start the assessment. Please retry."};}
}
export async function submitQuiz(input:unknown):Promise<ActionResult<AssessmentResult>> {
  const user=await currentUser();
  if(!user) return {ok:false,message:"Sign in to save an assessment."};
  if(!await enforceRateLimit("learning", String(user.id))) return {ok:false,message:"Too many learning updates. Please try again later."};
  try {
    const result=await finalizeQuizAttempt(user.id,input);
    const courseModule=result.scope==="lesson"&&result.targetId&&QUIZ_COMPLETED_LESSONS.has(result.targetId)?moduleForLesson(result.targetId):undefined;
    // Like achievements, a failed completion cannot roll back the committed attempt; a replayed submit retries it.
    if(courseModule&&passesLessonQuiz(result.score,result.total)) { try { await recordLessonProgress(user.id,result.targetId!,courseModule.id,true); } catch { console.error("assessment.lesson-complete.failed"); } }
    invalidateLeaderboardCache();
    // Achievement failure cannot roll back an already committed assessment.
    try { await syncAchievements(user.id); } catch { console.error("assessment.achievements.failed"); }
    for(const path of ["/dashboard","/leaderboard","/review","/achievements","/certificate","/courses"]) revalidatePath(path);
    revalidatePath("/course/[courseId]","page");
    return {ok:true,data:result};
  } catch(error){if(!(error instanceof AssessmentError)) console.error("assessment.finalize.failed");return {ok:false,message:error instanceof AssessmentError?error.message:"Could not save your result. Retrying this attempt is safe."};}
}
