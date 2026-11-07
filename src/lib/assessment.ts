import "server-only";
import { z } from "zod";
import { rawAll, rawBatch, rawGet, rawRun, type RawStatement } from "@/db/client";
import { resolveFinalTarget } from "@/lib/courses";
import { findExercise, labTaskPassed } from "@/lib/exercise-projection";
import { KindAnswerError, gradeFillBlank, gradeMatchOutput, gradeMultiSelect, gradeOrderLines } from "@/lib/quiz-kinds";
import { LESSONS, MODULE_EXAM_SIZE, FINAL_EXAM_SIZE, courseQuestions, getModule, loadLesson, moduleForLesson, moduleQuestions, sampleQuestions } from "@/content";
import { isChoiceQuestion, type QuizQuestion } from "@/content";
import { FINAL_PASS_RATIO, publicChoiceQuestion, publicQuestion, optionId, quizSubmissionSchema } from "@/lib/assessment-contract";
import { seasonAt } from "@/lib/seasons";
import { XP_RULES } from "@/lib/xp/contracts";
import type { PublicChoiceQuestion, AssessmentScope, IssuedAssessment, AssessmentResult, QuizSubmission } from "@/lib/assessment-contract";
import { MASTERED_BOX, schedule } from "@/lib/review";
/** The shared 80% pass bar as an exact integer percentage for SQL. */
const PASS_PERCENT = Math.round(FINAL_PASS_RATIO * 100);

const issueSchema = z.object({scope:z.enum(["lesson","module","final"]),targetId:z.string().min(1).max(100)}).strict();
/**
 * Issued attempts expire after a fixed hour. This is an integrity bound on a
 * stale attempt, not a countdown: the UI shows no timer and never auto-submits.
 */
export const MAX_ATTEMPT_MS = 60 * 60_000;
const storedRevisions = new Map<string, Promise<void>>();
export class AssessmentError extends Error {}
export async function sha256(value: string): Promise<string> {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
  return Array.from(bytes, byte => byte.toString(16).padStart(2,"0")).join("");
}
async function poolFor(scope: AssessmentScope, targetId: string): Promise<QuizQuestion[]> {
  if (scope === "lesson") return (await loadLesson(targetId))?.quiz ?? [];
  if (scope === "module") return getModule(targetId) ? await moduleQuestions(targetId) : [];
  const final = resolveFinalTarget(targetId);
  return final ? await courseQuestions(final.course.id) : [];
}
/** One placement attempt per course per 24 hours, counted from issue, including abandoned attempts. */
export const PLACEMENT_RETRY_MS = 24 * 3600_000;
export async function createQuizAttempt(userId: number, scope: AssessmentScope, targetId: string): Promise<IssuedAssessment> {
  const parsed = issueSchema.safeParse({scope,targetId});
  if (!parsed.success) throw new AssessmentError("Unknown assessment.");
  const pool = await poolFor(scope,targetId);
  if (!pool.length) throw new AssessmentError("Unknown assessment.");
  const questions = scope === "lesson" ? pool : sampleQuestions(pool,scope === "final" ? FINAL_EXAM_SIZE : MODULE_EXAM_SIZE);
  if (questions.length > 100 || new Set(questions.map(q=>q.id)).size !== questions.length) throw new Error("Invalid curriculum question IDs");
  const stamp = Date.now();
  const attemptId = crypto.randomUUID();
  const revision = await sha256(JSON.stringify(pool));
  let snapshotWrite = storedRevisions.get(revision);
  if (!snapshotWrite) {
    snapshotWrite = rawRun(`INSERT INTO assessment_question_snapshots(curriculum_revision,question_id,question_json)
      SELECT ?,json_extract(value,'$.id'),value FROM json_each(?) WHERE 1 ON CONFLICT(curriculum_revision,question_id) DO NOTHING`, revision, JSON.stringify(pool)).then(() => undefined);
    storedRevisions.set(revision, snapshotWrite);
  }
  try { await snapshotWrite; } catch (error) { storedRevisions.delete(revision); throw error; }
  const expiresAt = stamp + MAX_ATTEMPT_MS;
  const placement = scope === "final" && resolveFinalTarget(targetId)?.placement === true;
  // A non-placement attempt passes a window that can never match (created_at > stamp).
  const placementSince = placement ? stamp - PLACEMENT_RETRY_MS : stamp;
  // Atomic bounded issue budget, including abandoned attempts. No read/count race.
  const created = await rawRun(`INSERT INTO issued_assessment_attempts(id,user_id,scope,target_id,curriculum_revision,questions_json,created_at,expires_at)
    SELECT ?,?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM issued_assessment_attempts WHERE user_id=? AND created_at>?) < 30
      AND NOT EXISTS(SELECT 1 FROM issued_assessment_attempts WHERE user_id=? AND scope='final' AND target_id=? AND created_at>?)`,
    attemptId,userId,scope,targetId,revision,JSON.stringify(questions.map(q => q.id)),stamp,expiresAt,userId,stamp-3600_000,userId,targetId,placementSince);
  if (created !== 1) throw new AssessmentError(placement ? "A placement exam can be taken once every 24 hours." : "Too many attempts. Please try again in an hour.");
  return {attemptId,expiresAt,questions:questions.map(publicQuestion)};
}

type IssuedRow = {id:string;user_id:number;scope:AssessmentScope;target_id:string;curriculum_revision:string;questions_json:string;created_at:number;expires_at:number;finalized_at:number|null};
/** Strict exact membership validation. Missing answers count wrong; extra/repeated answers are rejected. */
export function scoreSelections(questions: QuizQuestion[], selections: QuizSubmission["selections"]) {
  const given = new Map<string,QuizSubmission["selections"][number]>();
  for (const selection of selections) {
    if (!questions.some(q=>q.id===selection.questionId) || given.has(selection.questionId)) throw new AssessmentError("Answers do not match this attempt.");
    given.set(selection.questionId,selection);
  }
  const answers = questions.map(question=>{
    const selection = given.get(question.id);
    if (isChoiceQuestion(question)) {
      if (!selection) return {questionId:question.id,chosen:-1,correct:false};
      const index = selection.chosenOptionId === undefined ? -1 : question.options.findIndex((_,i)=>optionId(question.id,i)===selection.chosenOptionId);
      if (index < 0) throw new AssessmentError("Invalid answer option.");
      return {questionId:question.id,chosen:index,correct:index===question.answer};
    }
    if (!selection) return {questionId:question.id,chosen:-1,correct:false};
    try {
      const graded = question.kind === "multi-select" ? gradeMultiSelect(question,selection)
        : question.kind === "fill-blank" ? gradeFillBlank(question,selection)
        : question.kind === "order-lines" ? gradeOrderLines(question,selection)
        : gradeMatchOutput(question,selection);
      return {questionId:question.id,chosen:-1,correct:graded.correct,response:graded.response};
    } catch (error) {
      if (error instanceof KindAnswerError) throw new AssessmentError(error.message);
      throw error;
    }
  });
  return {score:answers.filter(answer=>answer.correct).length,total:questions.length,answers};
}
export async function finalizeQuizAttempt(userId:number,input:unknown):Promise<AssessmentResult> {
  const parsed = quizSubmissionSchema.safeParse(input);
  if (!parsed.success) throw new AssessmentError("Invalid assessment submission.");
  const issued = await rawGet<IssuedRow>("SELECT * FROM issued_assessment_attempts WHERE id=? AND user_id=?",parsed.data.attemptId,userId);
  if (!issued) throw new AssessmentError("Attempt not found.");
  const rows = await rawAll<{question_json:string}>(`SELECT s.question_json FROM json_each(?) q
    JOIN assessment_question_snapshots s ON s.curriculum_revision=? AND s.question_id=q.value ORDER BY CAST(q.key AS INTEGER)`,issued.questions_json,issued.curriculum_revision);
  const questions = rows.map(row => JSON.parse(row.question_json) as QuizQuestion);
  if (questions.length !== (JSON.parse(issued.questions_json) as string[]).length || !questions.length) throw new Error("Assessment snapshot incomplete");
  const scored = scoreSelections(questions,parsed.data.selections);
  const existing = await storedResult(userId,issued.id,questions);
  if (existing) return {...existing,scope:issued.scope,targetId:issued.target_id};
  const stamp = Date.now();
  if (issued.expires_at <= stamp) throw new AssessmentError("This attempt expired. Start a fresh attempt.");
  // Snapshot keys remain authoritative across curriculum deployments. XP is
  // written as xp_ledger rows in the same atomic batch as the attempt, before
  // the attempt's summary trigger advances learning_quiz_best, so "previous
  // best" below never includes this attempt. Each award re-checks the issued
  // attempt is still open; a concurrent second finalization finds it closed
  // (or the idempotency key taken) and awards nothing.
  await rawBatch([
    ...quizAwards(userId,issued,scored.score,scored.total,stamp),
    {sql:`INSERT INTO quiz_attempts(user_id,scope,target_id,score,total,seconds,answers,created_at,verified,issued_attempt_id)
    SELECT a.user_id,a.scope,a.target_id,?,?,?,?,?,1,a.id
    FROM issued_assessment_attempts a
    WHERE a.id=? AND a.user_id=? AND a.finalized_at IS NULL AND a.expires_at>?
    ON CONFLICT(issued_attempt_id) DO NOTHING`,params:[scored.score,scored.total,Math.floor((stamp-issued.created_at)/1000),JSON.stringify(scored.answers),stamp,
    issued.id,userId,stamp]},
    // Spaced review is single-choice only; the finalization trigger queues every missed lesson question, so drop the other kinds in the same atomic batch.
    ...nonChoiceReviewCleanup(userId,questions),
  ]);

  // The trigger queues lesson-scope mistakes; module and final exams need this.
  if (issued.scope !== "lesson") await queueExamReviewCards(userId,scored.answers);
  const result = await storedResult(userId,issued.id,questions);
  if (!result) throw new AssessmentError("This attempt could not be finalized. Start a fresh attempt.");
  return {...result,scope:issued.scope,targetId:issued.target_id};
}
function nonChoiceReviewCleanup(userId:number,questions:QuizQuestion[]):RawStatement[] {
  const ids = questions.filter(question=>!isChoiceQuestion(question)).map(question=>question.id);
  return ids.length ? [{sql:"DELETE FROM review_items WHERE user_id=? AND question_id IN (SELECT value FROM json_each(?))",params:[userId,JSON.stringify(ids)]}] : [];
}
/**
 * XP rules (XP_SEASONS_PLAN section 3) as ledger inserts. "Previous best" is
 * learning_quiz_best, which includes attempts made before the ledger, so a
 * score, pass or perfect reached earlier is never paid again. Lesson quizzes
 * pay 2 XP per correct answer above the previous best; placement exams pay 0.
 */
function quizAwards(userId:number,issued:IssuedRow,score:number,total:number,stamp:number):RawStatement[] {
  const final = issued.scope === "final" ? resolveFinalTarget(issued.target_id) : undefined;
  const courseId = issued.scope === "lesson" ? moduleForLesson(issued.target_id)?.course
    : issued.scope === "module" ? getModule(issued.target_id)?.course
    : final && !final.placement ? final.course.id : undefined;
  if (!courseId) return [];
  const season = seasonAt(stamp).id;
  const passes = score*100 >= total*PASS_PERCENT;
  const notPassedBefore = "(b.best_score IS NULL OR b.best_score*100 < b.total*?)";
  const award = (source:string,amountSql:string,amountParams:unknown[],key:string,condition:string,conditionParams:unknown[]=[]):RawStatement => ({
    sql:`INSERT INTO xp_ledger(user_id,amount,source,target_id,course_id,season_id,attempt_id,idempotency_key,created_at)
      SELECT a.user_id,${amountSql},?,a.target_id,?,?,a.id,?,?
      FROM issued_assessment_attempts a
      LEFT JOIN learning_quiz_best b ON b.user_id=a.user_id AND b.scope=a.scope AND b.target_id=a.target_id
      WHERE a.id=? AND a.user_id=? AND a.finalized_at IS NULL AND a.expires_at>? AND ${condition}
      ON CONFLICT(idempotency_key) DO NOTHING`,
    params:[...amountParams,source,courseId,season,key,stamp,issued.id,userId,stamp,...conditionParams],
  });
  const awards:RawStatement[] = [];
  const target = `${issued.scope}:${issued.target_id}`;
  if (issued.scope === "lesson") {
    awards.push(award("quiz_score","?*(?-COALESCE(b.best_score,0))",[XP_RULES.quizPerCorrect,score],`quiz_score:${issued.id}`,"?>COALESCE(b.best_score,0)",[score]));
    if (score === total) awards.push(award("quiz_perfect","?",[XP_RULES.quizPerfect],`quiz_perfect:${userId}:${target}`,"COALESCE(b.perfect,0)=0"));
  } else if (issued.scope === "module") {
    if (passes) awards.push(award("exam_pass","?",[XP_RULES.examPass],`exam_pass:${userId}:${target}`,notPassedBefore,[PASS_PERCENT]));
    if (score === total) awards.push(award("exam_perfect","?",[XP_RULES.examPerfect],`exam_perfect:${userId}:${target}`,"COALESCE(b.perfect,0)=0"));
  } else if (passes) {
    awards.push(award("final_pass","?",[XP_RULES.finalPass],`final_pass:${userId}:${courseId}`,notPassedBefore,[PASS_PERCENT]));
  }
  return awards;
}
async function storedResult(userId:number,attemptId:string,questions:QuizQuestion[]):Promise<AssessmentResult|undefined> {
  // Attempts finalized before the ledger keep their immutable xp_earned
  // receipt; later ones report the ledger awards made for this attempt.
  const row = await rawGet<{score:number;total:number;seconds:number;answers:string;xp_earned:number|null}>(`SELECT score,total,seconds,answers,
    COALESCE(xp_earned,(SELECT COALESCE(SUM(l.amount),0) FROM xp_ledger l WHERE l.attempt_id=q.issued_attempt_id AND l.user_id=q.user_id)) AS xp_earned
    FROM quiz_attempts q WHERE issued_attempt_id=? AND user_id=? AND verified=1`,attemptId,userId);
  return row ? {attemptId,score:row.score,total:row.total,seconds:row.seconds,xpEarned:row.xp_earned,answers:JSON.parse(row.answers) as AssessmentResult["answers"],questions} : undefined;
}

export const practiceSubmissionSchema = z.object({lessonId:z.string().max(100),code:z.string().min(1).max(20000),reportedOutput:z.string().max(20000).default(""),hintsUsed:z.number().int().min(0).max(10).default(0),
// Accepted and ignored here: every client save reports whether the reference
// solution was ever revealed (used by the XP path, not the pass/fail check)
// and may repeat the display difficulty. Unknown keys are still rejected.
solutionViewed:z.boolean().optional(),prediction:z.string().max(20000).optional(),difficulty:z.enum(["easy","medium","hard","very_hard"]).optional()}).strict();
export async function recordPractice(userId:number,input:unknown):Promise<void> {
  const parsed = practiceSubmissionSchema.safeParse(input);
  if (!parsed.success) throw new AssessmentError("Invalid practice attempt.");
  const {lessonId,code,reportedOutput,hintsUsed} = parsed.data;
  const exercise = await findExercise(lessonId);
  if (!exercise) throw new AssessmentError("Unknown coding exercise.");
  // Output comparison is feedback only: browser output can be forged. Never award verified mastery or execution XP.
  const completed = labTaskPassed(exercise,{reportedOutput,prediction:parsed.data.prediction,code});
  const stamp=Date.now();
  const written = await rawRun(`INSERT INTO exercise_attempts(user_id,lesson_id,passed,hints_used,code,created_at,practice_only,practice_completed,reported_output)
    SELECT ?,?,0,?,?,?,1,?,? WHERE (SELECT COUNT(*) FROM exercise_attempts WHERE user_id=? AND created_at>?) < 120`,
    userId,lessonId,hintsUsed,code,stamp,completed?1:0,reportedOutput,userId,stamp-3600_000);
  if (written<1) throw new AssessmentError("Practice save limit reached. Please try later.");
}

type ReviewRow={id:number;lesson_id:string;question_id:string|null;question_index:number;curriculum_revision:string|null;revision:number;box:number;lapses:number;reviews:number;due_at:number};
export type DueReviewCard = {id:number;lessonId:string;questionId:string;revision:number;curriculumRevision:string;question:PublicChoiceQuestion};
let revisionMap: Promise<string> | undefined;
function currentRevisionMap(): Promise<string> {
  // Digests are precomputed by script/content.mjs, so no lesson body is loaded here.
  revisionMap ??= Promise.resolve(JSON.stringify(Object.fromEntries(LESSONS.map(lesson => [lesson.id, lesson.quizRevision]))));
  return revisionMap;
}
/** Retired/positional and changed curriculum rows remain historical, never due. */
export async function assessmentReviewStats(userId: number): Promise<{total:number;due:number;mastered:number;reviewsCleared:number;nextDueAt:number|null}> {
  const stamp=Date.now();
  const row=await rawGet<{total:number;due:number;mastered:number;reviewsCleared:number;nextDueAt:number|null}>(`SELECT COUNT(*) AS total,
    COALESCE(SUM(CASE WHEN r.due_at<=? THEN 1 ELSE 0 END),0) AS due,
    COALESCE(SUM(CASE WHEN r.box>=? THEN 1 ELSE 0 END),0) AS mastered,
    COALESCE(SUM(r.reviews),0) AS reviewsCleared, MIN(CASE WHEN r.due_at>? THEN r.due_at ELSE NULL END) AS nextDueAt
    FROM review_items r JOIN json_each(?) curriculum ON curriculum.key=r.lesson_id AND curriculum.value=r.curriculum_revision
    WHERE r.user_id=? AND r.question_id IS NOT NULL`,stamp,MASTERED_BOX,stamp,await currentRevisionMap(),userId);
  return row ?? {total:0,due:0,mastered:0,reviewsCleared:0,nextDueAt:null};
}
export async function dueAssessmentReviews(userId:number):Promise<DueReviewCard[]> {
  const rows=await rawAll<ReviewRow>(`SELECT r.* FROM review_items r
    JOIN json_each(?) curriculum ON curriculum.key=r.lesson_id AND curriculum.value=r.curriculum_revision
    WHERE r.user_id=? AND r.due_at<=? AND r.question_id IS NOT NULL ORDER BY r.due_at LIMIT 20`,await currentRevisionMap(),userId,Date.now());
  const cards=await Promise.all(rows.map(async row=>{
    const question=(await loadLesson(row.lesson_id))?.quiz.find(q=>q.id===row.question_id);
    return question&&isChoiceQuestion(question)&&row.curriculum_revision ? [{id:row.id,lessonId:row.lesson_id,questionId:question.id,revision:row.revision,curriculumRevision:row.curriculum_revision,question:publicChoiceQuestion(question)}] : [];
  }));
  return cards.flat();
}
/** Maps each question id to its owning lesson and position within that quiz. */
async function questionOwners(): Promise<Map<string,{lessonId:string;questionIndex:number;revision:string}>> {
  const revisions = JSON.parse(await currentRevisionMap()) as Record<string,string>;
  const owners = new Map<string,{lessonId:string;questionIndex:number;revision:string}>();
  for (const meta of LESSONS) {
    const revision = revisions[meta.id];
    if (!revision) continue;
    const lesson = await loadLesson(meta.id);
    lesson?.quiz.forEach((question, questionIndex) => { if (isChoiceQuestion(question)) owners.set(question.id, { lessonId: meta.id, questionIndex, revision }); });
  }
  return owners;
}

/**
 * Module and final exams draw their questions from lesson quizzes, so a missed
 * exam question belongs in the same spaced-review queue as a missed lesson-quiz
 * question. The lesson-scope queue is written by the finalization trigger; the
 * exam scopes it ignores are queued here, keyed to the owning lesson so the
 * existing due-review reader resolves them unchanged.
 */
async function queueExamReviewCards(userId:number, answers:{questionId:string;correct:boolean}[]):Promise<void> {
  const missed = answers.filter(answer=>!answer.correct);
  if (!missed.length) return;
  const owners = await questionOwners();
  const seeds = missed.flatMap(answer=>{
    const owner = owners.get(answer.questionId);
    return owner ? [{lessonId:owner.lessonId,questionIndex:owner.questionIndex,questionId:answer.questionId,curriculumRevision:owner.revision}] : [];
  });
  if (!seeds.length) return;
  const stamp = Date.now();
  await rawRun(`INSERT INTO review_items(user_id,lesson_id,question_index,question_id,curriculum_revision,box,due_at,lapses,reviews,last_result,created_at,updated_at,revision)
    SELECT ?,json_extract(value,'$.lessonId'),CAST(json_extract(value,'$.questionIndex') AS INTEGER),json_extract(value,'$.questionId'),json_extract(value,'$.curriculumRevision'),0,?,0,0,0,?,?,0
    FROM json_each(?)
    WHERE 1
    ON CONFLICT(user_id,lesson_id,question_index) DO UPDATE SET
      question_id=excluded.question_id,curriculum_revision=excluded.curriculum_revision,
      box=0,due_at=excluded.due_at,updated_at=excluded.updated_at,revision=review_items.revision+1`,
    userId,stamp,stamp,stamp,JSON.stringify(seeds));
}

export const reviewSubmissionSchema=z.object({id:z.number().int().positive(),questionId:z.string().min(1).max(120),chosenOptionId:z.string().min(1).max(160),revision:z.number().int().nonnegative(),curriculumRevision:z.string().regex(/^[a-f0-9]{64}$/)}).strict();export async function finalizeReview(userId:number,input:unknown):Promise<{correct:boolean;answer:number;explain:string}> {
  const parsed=reviewSubmissionSchema.safeParse(input);
  if(!parsed.success) throw new AssessmentError("Invalid review submission.");
  const value=parsed.data,stamp=Date.now();
  const row=await rawGet<ReviewRow>("SELECT * FROM review_items WHERE id=? AND user_id=?",value.id,userId);
  if(!row||row.due_at>stamp||row.revision!==value.revision||row.question_id!==value.questionId||row.curriculum_revision!==value.curriculumRevision) throw new AssessmentError("This review changed or is no longer due. Refresh the page.");
  const lesson=await loadLesson(row.lesson_id),question=lesson?.quiz.find(q=>q.id===value.questionId);
  if(!lesson||!question||await sha256(JSON.stringify(lesson.quiz))!==value.curriculumRevision) throw new AssessmentError("This question changed. Retake the lesson quiz.");
  if(!isChoiceQuestion(question)) throw new AssessmentError("This question type is not part of spaced review.");
  const chosen=question.options.findIndex((_,i)=>optionId(question.id,i)===value.chosenOptionId);
  if(chosen<0) throw new AssessmentError("Invalid answer option.");
  const correct=chosen===question.answer,next=schedule(row,correct,stamp);
  const written=await rawRun(`UPDATE review_items SET box=?,due_at=?,lapses=?,reviews=?,last_result=?,updated_at=?,revision=revision+1
    WHERE id=? AND user_id=? AND revision=? AND due_at<=? AND question_id=? AND curriculum_revision=?`,
    next.box,next.dueAt,next.lapses,next.reviews,next.lastResult,stamp,row.id,userId,value.revision,stamp,value.questionId,value.curriculumRevision);
  if(written!==1) throw new AssessmentError("This review was already answered. Refresh the page.");
  return {correct,answer:question.answer,explain:question.explain};
}
