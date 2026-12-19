import "server-only";
import { cache } from "react";
import { z } from "zod";
import { rawAll, rawBatch, rawGet, rawRun } from "@/db/client";
import { xpImprovementStatement, xpKeys, type XpGuard } from "@/lib/xp/ledger";
import { assessmentAwards } from "@/lib/xp/rules";
import { resolveFinalTarget } from "@/lib/courses";
import { LESSONS, MODULE_EXAM_SIZE, FINAL_EXAM_SIZE, courseQuestions, getModule, loadLesson, moduleForLesson, moduleQuestions, sampleQuestions } from "@/content";
import type { QuizQuestion } from "@/content";
import { publicQuestion, quizSubmissionSchema, responseOf, reviewSubmissionSchema } from "@/lib/assessment-contract";
import type { AssessmentScope, IssuedAssessment, AssessmentResult, QuizSubmission, ReviewResult } from "@/lib/assessment-contract";
import { gradeResponse, InvalidResponseError, unanswered } from "@/lib/quiz-kinds";
import type { GradedAnswer, QuizResponse } from "@/lib/quiz-kinds";
import { MASTERED_BOX, schedule } from "@/lib/review";
import { findExercise, practicePassed } from "@/lib/exercise-projection";
import { ATTEMPT_HOURS } from "@/lib/attempt-limit";

const issueSchema = z.strictObject({scope:z.enum(["lesson","module","final"]),targetId:z.string().min(1).max(100)});
/**
 * Issued attempts expire after a fixed hour. This is an integrity bound on a
 * stale attempt, not a countdown: the UI shows no timer and never auto-submits.
 */
export const MAX_ATTEMPT_MS = ATTEMPT_HOURS * 3600_000;
const storedRevisions = new Map<string, Promise<void>>();
import { drawLessonQuestions } from "@/lib/quiz-draw";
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
  const questions = scope === "lesson" ? drawLessonQuestions(pool) : sampleQuestions(pool,scope === "final" ? FINAL_EXAM_SIZE : MODULE_EXAM_SIZE);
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
/** Grades one answer with the server-held key; a malformed answer is an AssessmentError. */
function grade(question: QuizQuestion, response: QuizResponse): GradedAnswer {
  try { return gradeResponse(question, response); }
  catch (error) { if (error instanceof InvalidResponseError) throw new AssessmentError(error.message); throw error; }
}
/** Strict exact membership validation. Missing answers count wrong; extra/repeated answers are rejected. */
export function scoreSelections(questions: QuizQuestion[], selections: QuizSubmission["selections"]) {
  const graded = new Map<string,GradedAnswer>();
  for (const selection of selections) {
    const question = questions.find(q=>q.id===selection.questionId);
    if (!question || graded.has(selection.questionId)) throw new AssessmentError("Answers do not match this attempt.");
    graded.set(question.id,grade(question,responseOf(selection)));
  }
  const answers = questions.map(q=>graded.get(q.id)??unanswered(q));
  return {score:answers.filter(answer=>answer.correct).length,total:questions.length,answers};
}
export async function finalizeQuizAttempt(userId:number,input:unknown):Promise<AssessmentResult> {
  const parsed = quizSubmissionSchema.safeParse(input);
  if (!parsed.success) throw new AssessmentError("Invalid assessment submission.");
  const issued = await rawGet<IssuedRow>("SELECT * FROM issued_assessment_attempts WHERE id=? AND user_id=?",parsed.data.attemptId,userId);
  if (!issued) throw new AssessmentError("Attempt not found.");
  // CROSS JOIN keeps json_each as the outer loop, so each question is one
  // primary-key seek. A plain JOIN let D1 read every snapshot of the revision.
  const rows = await rawAll<{question_json:string}>(`SELECT s.question_json FROM json_each(?) q
    CROSS JOIN assessment_question_snapshots s ON s.curriculum_revision=? AND s.question_id=q.value ORDER BY CAST(q.key AS INTEGER)`,issued.questions_json,issued.curriculum_revision);
  const questions = rows.map(row => JSON.parse(row.question_json) as QuizQuestion);
  if (questions.length !== (JSON.parse(issued.questions_json) as string[]).length || !questions.length) throw new Error("Assessment snapshot incomplete");
  const scored = scoreSelections(questions,parsed.data.selections);
  const existing = await storedResult(userId,issued.id,questions);
  if (existing) return {...existing,scope:issued.scope,targetId:issued.target_id};
  const stamp = Date.now();
  if (issued.expires_at <= stamp) throw new AssessmentError("This attempt expired. Start a fresh attempt.");
  // Snapshot keys remain authoritative across curriculum deployments. The XP
  // awards (XP_SEASONS_PLAN.md section 3, src/lib/xp/rules.ts) and the verified
  // attempt commit in one batch. Every statement re-checks that the issued
  // attempt is still open and unexpired, and the attempt insert closes it
  // (verified_quiz_finalize), so a concurrent or replayed finalization adds
  // neither a second attempt nor a second award. Each award pays only what the
  // learner is not yet credited for its source and target (pre-switch baseline
  // plus earlier ledger rows): a lesson quiz pays the improvement of its best
  // score, a pass or perfect bonus pays once. The receipt is the sum of the
  // attempt's two ledger keys (migration 0031: xp_in_ledger = 1).
  const open: XpGuard = {
    sql: "EXISTS (SELECT 1 FROM issued_assessment_attempts WHERE id = ? AND user_id = ? AND finalized_at IS NULL AND expires_at > ?)",
    params: [issued.id, userId, stamp],
  };
  const final = issued.scope === "final" ? resolveFinalTarget(issued.target_id) : undefined;
  const courseId = (issued.scope === "final" ? final?.course.id : issued.scope === "module" ? getModule(issued.target_id)?.course : moduleForLesson(issued.target_id)?.course) ?? null;
  const awards = assessmentAwards(issued.scope, scored.score, scored.total, final?.placement === true).map((award) =>
    xpImprovementStatement({
      userId, source: award.source, targetId: issued.target_id, courseId,
      key: award.bonus ? xpKeys.attemptBonus(userId, issued.id) : xpKeys.attempt(userId, issued.id),
      earned: award.earned, cap: award.cap, at: stamp, guard: open,
    }));
  // A lesson quiz draws part of a bigger bank, so a question can sit at a
  // different position in each attempt. The finalize trigger (migration 0008)
  // queues a miss under its position and also needs the question id to be
  // unique per learner and lesson. Park the learner's other review cards at
  // positions no attempt uses and drop the cards this attempt re-queues, so
  // the trigger never collides and no waiting card is lost.
  const missed = issued.scope === "lesson" ? scored.answers.filter((answer) => !answer.correct).map((answer) => answer.questionId) : [];
  const reviewPrep: { sql: string; params: unknown[] }[] = issued.scope === "lesson" ? [
    {
      sql: `UPDATE review_items SET question_index = 1000000 + id
        WHERE user_id = ? AND lesson_id = ? AND question_index < 1000000
          AND (question_id IS NULL OR question_id NOT IN (SELECT value FROM json_each(?)))
          AND ${open.sql}`,
      params: [userId, issued.target_id, JSON.stringify(missed), ...open.params],
    },
    {
      sql: `DELETE FROM review_items WHERE user_id = ? AND lesson_id = ?
          AND question_id IN (SELECT value FROM json_each(?)) AND ${open.sql}`,
      params: [userId, issued.target_id, JSON.stringify(missed), ...open.params],
    },
  ] : [];
  await rawBatch([
    ...reviewPrep,
    ...awards,
    {
      sql: `INSERT INTO quiz_attempts(user_id,scope,target_id,score,total,seconds,answers,created_at,verified,issued_attempt_id,xp_earned,xp_in_ledger)
        SELECT a.user_id,a.scope,a.target_id,?,?,?,?,?,1,a.id,NULL,1
        FROM issued_assessment_attempts a
        WHERE a.id=? AND a.user_id=? AND a.finalized_at IS NULL AND a.expires_at>?
        ON CONFLICT(issued_attempt_id) DO NOTHING`,
      params: [scored.score,scored.total,Math.floor((stamp-issued.created_at)/1000),JSON.stringify(scored.answers),stamp,issued.id,userId,stamp],
    },
  ]);

  // The trigger queues lesson-scope mistakes; module and final exams need this.
  if (issued.scope !== "lesson") await queueExamReviewCards(userId,scored.answers);
  const result = await storedResult(userId,issued.id,questions);
  if (!result) throw new AssessmentError("This attempt could not be finalized. Start a fresh attempt.");
  return {...result,scope:issued.scope,targetId:issued.target_id};
}
/**
 * The committed result. Attempts finalized since migration 0031 read their XP
 * receipt from the ledger rows keyed by the attempt; earlier ones keep their
 * immutable xp_earned, where NULL still means unknown.
 */
async function storedResult(userId:number,attemptId:string,questions:QuizQuestion[]):Promise<AssessmentResult|undefined> {
  const row = await rawGet<{score:number;total:number;seconds:number;answers:string;xp_earned:number|null;xp_in_ledger:number;ledger_xp:number}>(
    `SELECT q.score,q.total,q.seconds,q.answers,q.xp_earned,q.xp_in_ledger,
      (SELECT COALESCE(SUM(l.amount),0) FROM xp_ledger l WHERE l.user_id=q.user_id AND l.idempotency_key IN (?,?)) AS ledger_xp
     FROM quiz_attempts q WHERE q.issued_attempt_id=? AND q.user_id=? AND q.verified=1`,
    xpKeys.attempt(userId,attemptId),xpKeys.attemptBonus(userId,attemptId),attemptId,userId);
  if (!row) return undefined;
  const xpEarned = row.xp_in_ledger === 1 ? row.ledger_xp : row.xp_earned;
  return {attemptId,score:row.score,total:row.total,seconds:row.seconds,xpEarned,answers:JSON.parse(row.answers) as AssessmentResult["answers"],questions};
}

export const practiceSubmissionSchema = z.strictObject({lessonId:z.string().max(100),code:z.string().min(1).max(20000),reportedOutput:z.string().max(20000).default(""),hintsUsed:z.number().int().min(0).max(10).default(0),
// Accepted and ignored here: every client save reports whether the reference
// solution was ever revealed (used by the XP path, not the pass/fail check)
// and may repeat the display difficulty. Unknown keys are still rejected.
solutionViewed:z.boolean().optional(),difficulty:z.enum(["easy","medium","hard","very_hard"]).optional(),
// A "predict" Lab task sends the learner's typed prediction; the server compares it with the expected output.
prediction:z.string().max(20000).optional()});
export async function recordPractice(userId:number,input:unknown):Promise<void> {
  const parsed = practiceSubmissionSchema.safeParse(input);
  if (!parsed.success) throw new AssessmentError("Invalid practice attempt.");
  const {lessonId,code,reportedOutput,hintsUsed,prediction} = parsed.data;
  const exercise = await findExercise(lessonId);
  if (!exercise) throw new AssessmentError("Unknown coding exercise.");
  if ("kind" in exercise && exercise.kind === "trace") throw new AssessmentError("Check this task with its trace table.");
  // Output comparison is feedback only: browser output can be forged. Never award verified mastery or execution XP.
  const completed = practicePassed(exercise,{code,reportedOutput,prediction});
  const stamp=Date.now();
  const written = await rawRun(`INSERT INTO exercise_attempts(user_id,lesson_id,passed,hints_used,code,created_at,practice_only,practice_completed,reported_output)
    SELECT ?,?,0,?,?,?,1,?,? WHERE (SELECT COUNT(*) FROM exercise_attempts WHERE user_id=? AND created_at>?) < 120`,
    userId,lessonId,hintsUsed,code,stamp,completed?1:0,reportedOutput,userId,stamp-3600_000);
  if (written<1) throw new AssessmentError("Practice save limit reached. Please try later.");
}

type ReviewRow={id:number;lesson_id:string;question_id:string|null;question_index:number;curriculum_revision:string|null;revision:number;box:number;lapses:number;reviews:number;due_at:number};
export type DueReviewCard = {id:number;lessonId:string;questionId:string;revision:number;curriculumRevision:string;question:ReturnType<typeof publicQuestion>};
let revisionMap: Promise<string> | undefined;
function currentRevisionMap(): Promise<string> {
  // Digests are precomputed by script/content.mjs, so no lesson body is loaded here.
  revisionMap ??= Promise.resolve(JSON.stringify(Object.fromEntries(LESSONS.map(lesson => [lesson.id, lesson.quizRevision]))));
  return revisionMap;
}
/**
 * Current-revision test for one card: the card's lesson revision must equal
 * the curriculum map's entry. A `json_extract` per card reads one row per card;
 * a join with `json_each` scanned every lesson for each card (P: 61 R a card).
 */
const CURRENT_REVISION_SQL = `r.curriculum_revision=json_extract(?,'$."'||r.lesson_id||'"')`;
/** Retired/positional and changed curriculum rows remain historical, never due. */
/** One SUM column per Leitner box (the last counts every mastered card), built from a constant, never from input. */
const BOX_COLUMNS = Array.from({ length: MASTERED_BOX + 1 }, (_, box) =>
  `COALESCE(SUM(CASE WHEN r.box${box === MASTERED_BOX ? ">=" : "="}${box} THEN 1 ELSE 0 END),0) AS b${box}`).join(",\n    ");
export type ReviewStats = {total:number;due:number;mastered:number;reviewsCleared:number;nextDueAt:number|null;boxCounts:number[]};
export async function assessmentReviewStats(userId: number): Promise<ReviewStats> {
  const stamp=Date.now();
  // The box counts ride on the same single read of the learner's cards, so the ladder costs no extra query.
  const row=await rawGet<Record<string, number|null>>(`SELECT COUNT(*) AS total,
    COALESCE(SUM(CASE WHEN r.due_at<=? THEN 1 ELSE 0 END),0) AS due,
    COALESCE(SUM(CASE WHEN r.box>=? THEN 1 ELSE 0 END),0) AS mastered,
    COALESCE(SUM(r.reviews),0) AS reviewsCleared, MIN(CASE WHEN r.due_at>? THEN r.due_at ELSE NULL END) AS nextDueAt,
    ${BOX_COLUMNS}
    FROM review_items r
    WHERE r.user_id=? AND r.question_id IS NOT NULL AND ${CURRENT_REVISION_SQL}`,stamp,MASTERED_BOX,stamp,userId,await currentRevisionMap());
  const boxCounts = Array.from({ length: MASTERED_BOX + 1 }, (_, box) => Number(row?.[`b${box}`] ?? 0));
  if (!row) return {total:0,due:0,mastered:0,reviewsCleared:0,nextDueAt:null,boxCounts};
  return {total:Number(row.total ?? 0),due:Number(row.due ?? 0),mastered:Number(row.mastered ?? 0),reviewsCleared:Number(row.reviewsCleared ?? 0),nextDueAt:row.nextDueAt ?? null,boxCounts};
}
/**
 * Due-card count for the header link (WI-16). The same filter as the "Due now"
 * figure on /review, read through review_due_idx (user_id, due_at), so the
 * header and the review page agree. Cached per render: the layout and a page
 * that both ask run it once.
 */
export const countDueReviews = cache(async (userId:number):Promise<number> => {
  const row=await rawGet<{due:number}>(`SELECT COUNT(*) AS due FROM review_items r
    WHERE r.user_id=? AND r.due_at<=? AND r.question_id IS NOT NULL AND ${CURRENT_REVISION_SQL}`,userId,Date.now(),await currentRevisionMap());
  return row?.due ?? 0;
});
export async function dueAssessmentReviews(userId:number):Promise<DueReviewCard[]> {
  // review_due_idx (user_id, due_at) gives the order, so only due cards are read.
  const rows=await rawAll<ReviewRow>(`SELECT r.* FROM review_items r
    WHERE r.user_id=? AND r.due_at<=? AND r.question_id IS NOT NULL AND ${CURRENT_REVISION_SQL}
    ORDER BY r.due_at LIMIT 20`,userId,Date.now(),await currentRevisionMap());
  const cards=await Promise.all(rows.map(async row=>{
    const question=(await loadLesson(row.lesson_id))?.quiz.find(q=>q.id===row.question_id);
    return question&&row.curriculum_revision ? [{id:row.id,lessonId:row.lesson_id,questionId:question.id,revision:row.revision,curriculumRevision:row.curriculum_revision,question:publicQuestion(question)}] : [];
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
    lesson?.quiz.forEach((question, questionIndex) => owners.set(question.id, { lessonId: meta.id, questionIndex, revision }));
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
    SELECT ?,json_extract(value,'$.lessonId'),1000000000+CAST(json_extract(value,'$.questionIndex') AS INTEGER),json_extract(value,'$.questionId'),json_extract(value,'$.curriculumRevision'),0,?,0,0,0,?,?,0
    FROM json_each(?)
    WHERE 1
    ON CONFLICT(user_id,lesson_id,question_id) DO UPDATE SET
      question_id=excluded.question_id,curriculum_revision=excluded.curriculum_revision,
      box=0,due_at=excluded.due_at,updated_at=excluded.updated_at,revision=review_items.revision+1`,
    userId,stamp,stamp,stamp,JSON.stringify(seeds));
}

/**
 * A flashcard marked "Still learning" joins the spaced-review queue at box 0,
 * due now, exactly as a missed exam question does. A card already in the queue
 * goes back to box 0; it never gains a second row. "Know it" is not a graded
 * answer, so nothing calls this for it: a flip cannot promote a card or pay XP.
 * Returns false when the question is unknown or its lesson has no quiz revision.
 */
export async function queueFlashcardReview(userId:number, questionId:string):Promise<boolean> {
  // Question ids start with their lesson id, so only the matching lessons load.
  const candidates = LESSONS.filter(meta=>questionId.startsWith(meta.id)).sort((a,b)=>b.id.length-a.id.length);
  for (const meta of candidates) {
    if (!meta.quizRevision) continue;
    const questionIndex = (await loadLesson(meta.id))?.quiz.findIndex(question=>question.id===questionId) ?? -1;
    if (questionIndex < 0) continue;
    const stamp = Date.now();
    await rawRun(`INSERT INTO review_items(user_id,lesson_id,question_index,question_id,curriculum_revision,box,due_at,lapses,reviews,last_result,created_at,updated_at,revision)
      VALUES (?,?,1000000000+?,?,?,0,?,0,0,0,?,?,0)
      ON CONFLICT(user_id,lesson_id,question_id) DO UPDATE SET
        question_id=excluded.question_id,curriculum_revision=excluded.curriculum_revision,
        box=0,due_at=excluded.due_at,updated_at=excluded.updated_at,revision=review_items.revision+1`,
      userId,meta.id,questionIndex,questionId,meta.quizRevision,stamp,stamp,stamp);
    return true;
  }
  return false;
}

export { reviewSubmissionSchema };
/** Grades one due review card on primary; the key and explanation come back only with the committed result. */
export async function finalizeReview(userId:number,input:unknown):Promise<ReviewResult> {
  const parsed=reviewSubmissionSchema.safeParse(input);
  if(!parsed.success) throw new AssessmentError("Invalid review submission.");
  const value=parsed.data,stamp=Date.now();
  const row=await rawGet<ReviewRow>("SELECT * FROM review_items WHERE id=? AND user_id=?",value.id,userId);
  if(!row||row.due_at>stamp||row.revision!==value.revision||row.question_id!==value.questionId||row.curriculum_revision!==value.curriculumRevision) throw new AssessmentError("This review changed or is no longer due. Refresh the page.");
  const lesson=await loadLesson(row.lesson_id),question=lesson?.quiz.find(q=>q.id===value.questionId);
  if(!lesson||!question||await sha256(JSON.stringify(lesson.quiz))!==value.curriculumRevision) throw new AssessmentError("This question changed. Retake the lesson quiz.");
  const graded=grade(question,responseOf(value));
  const correct=graded.correct,next=schedule(row,correct,stamp);
  const written=await rawRun(`UPDATE review_items SET box=?,due_at=?,lapses=?,reviews=?,last_result=?,updated_at=?,revision=revision+1
    WHERE id=? AND user_id=? AND revision=? AND due_at<=? AND question_id=? AND curriculum_revision=?`,
    next.box,next.dueAt,next.lapses,next.reviews,next.lastResult,stamp,row.id,userId,value.revision,stamp,value.questionId,value.curriculumRevision);
  if(written!==1) throw new AssessmentError("This review was already answered. Refresh the page.");
  return {correct,answer:graded,question};
}
