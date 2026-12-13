"use server";
import { enforceRateLimit } from "@/lib/rate-limit";
import { currentUser } from "@/lib/session";
import { countDueReviews, createQuizAttempt, finalizeQuizAttempt, AssessmentError } from "@/lib/assessment";
import type { AssessmentScope, AssessmentResult, IssuedAssessment } from "@/lib/assessment-contract";
import type { ActionResult } from "@/lib/scoring";
import { invalidateLeaderboardCache } from "@/db/queries/analytics";
import { syncAchievementsFor } from "@/db/queries/learning";
import { getModule, moduleForLesson } from "@/content";
import { resolveFinalTarget } from "@/lib/courses";
import { QUIZ_COMPLETED_LESSONS, passesLessonQuiz, recordLessonProgress } from "@/lib/lesson-completion";

export async function beginQuiz(scope:AssessmentScope,targetId:string):Promise<ActionResult<IssuedAssessment>> {
  const user=await currentUser();
  if(!user) return {ok:false,message:"Sign in to save an assessment."};
  if(!await enforceRateLimit("learning", String(user.id))) return {ok:false,message:"Too many learning updates. Please try again later."};
  // Every quiz and exam is open: no course, lesson or module prerequisite.
  if (scope === "final" && !resolveFinalTarget(targetId)) return { ok: false, message: "Unknown assessment." };
  if (scope === "module" && !getModule(targetId)) return { ok: false, message: "Module not found." };
  try{return {ok:true,data:await createQuizAttempt(user.id,scope,targetId)};}
  catch(error){if(!(error instanceof AssessmentError)) console.error("assessment.issue.failed");return {ok:false,message:error instanceof AssessmentError?error.message:"Could not start the assessment. Please retry."};}
}
export async function submitQuiz(input:unknown):Promise<ActionResult<AssessmentResult & { newAchievements: string[]; dueReviews:number|null }>> {
  const user=await currentUser();
  if(!user) return {ok:false,message:"Sign in to save an assessment."};
  if(!await enforceRateLimit("learning", String(user.id))) return {ok:false,message:"Too many learning updates. Please try again later."};
  try {
    const result=await finalizeQuizAttempt(user.id,input);
    const courseModule=result.scope==="lesson"&&result.targetId&&QUIZ_COMPLETED_LESSONS.has(result.targetId)?moduleForLesson(result.targetId):undefined;
    // Like achievements, a failed completion cannot roll back the committed attempt; a replayed submit retries it.
    const newAchievements:string[]=[];
    if(courseModule&&passesLessonQuiz(result.score,result.total)) { try { newAchievements.push(...(await recordLessonProgress(user.id,result.targetId!,courseModule.id,true)).newAchievements); } catch { console.error("assessment.lesson-complete.failed"); } }
    invalidateLeaderboardCache();
    // Achievement failure cannot roll back an already committed assessment.
    try { newAchievements.push(...await syncAchievementsFor(user.id, ["quizzesTaken", "perfectQuizzes", "finalExamPassed", "xp", "streak"])); } catch { console.error("assessment.achievements.failed"); }
    // No revalidatePath: every page is rendered per request, so it would only
    // re-render the quiz page inside this response. The runner marks progress
    // views dirty and LearningRefresh refreshes them when the learner opens one.
    // Missed questions were queued for review; the header link shows the new count (WI-16). Display only.
    let dueReviews:number|null=null;
    if(result.score<result.total){ try { dueReviews=await countDueReviews(user.id); } catch { /* the header keeps its count */ } }
    return {ok:true,data:{...result,newAchievements,dueReviews}};
  } catch(error){if(!(error instanceof AssessmentError)) console.error("assessment.finalize.failed");return {ok:false,message:error instanceof AssessmentError?error.message:"Could not save your result. Retrying this attempt is safe."};}
}
