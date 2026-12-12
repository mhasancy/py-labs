"use server";

/**
 * Learning-progress actions: lesson completion, graded exercises, quiz marks.
 *
 * Explicit progress controls can refresh their rendered views. Coding practice
 * returns its saved record directly: revalidating from that background save would
 * refresh an active editor in the installed Next Server Action implementation.
 */
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { enforceRateLimit } from "@/lib/rate-limit";
import { recordLessonProgress } from "@/lib/lesson-completion";
import { AssessmentError, practiceSubmissionSchema, recordPractice, finalizeReview, queueFlashcardReview } from "@/lib/assessment";
import { submitQuiz as submitIssuedQuiz } from "@/actions/quiz-submit";
import type { AssessmentResult, ReviewResult } from "@/lib/assessment-contract";
import { answerText } from "@/lib/quiz-kinds";
import {
  progressSchema,
} from "@/lib/scoring";
import type { ActionResult } from "@/lib/scoring";
import { syncAchievementsFor, getNote, saveNote } from "@/db/queries/learning";
import { isNoteKey } from "@/lib/note-context";
import { lessonMomentum, progressFor, type LessonMomentum, type PageProgress } from "@/db/queries/analytics";
import { setDailyGoal } from "@/db/queries/users";
import { currentUser } from "@/lib/session";
import {
  findQuestion,
  getLesson,
  moduleForLesson,
} from "@/content";
import {
  recordExerciseAttempt,
  recordExerciseHintReveal,
  recordExerciseSolutionReveal,
  getExerciseRecord,
} from "@/lib/xp/service";
import { findExercise, isLabTask, practicePassed, revealedAnswer } from "@/lib/exercise-projection";
import { parseLabTaskId, TRACE_LIMITS, traceMistakes } from "@/lib/lab-tasks";
import { ARRANGE_LIMITS, arrangeLines, checkArrangement, offersArrange, revealableLineCount, revealSolutionLines, solutionLines, type ArrangeLine } from "@/lib/lab-arrange";

const GUEST = "Sign in to save this to your progress.";

/** The curriculum lesson and its module for a progress request, or undefined for an unknown lesson. */
function lessonTarget(lessonId: unknown, completed?: boolean) {
  const parsed = progressSchema.safeParse({ lessonId, completed });
  if (!parsed.success) return undefined;
  const lesson = getLesson(parsed.data.lessonId);
  const courseModule = lesson ? moduleForLesson(lesson.id) : undefined;
  return lesson && courseModule
    ? { lessonId: lesson.id, moduleId: courseModule.id, moduleLessonIds: courseModule.lessons.map((item) => item.id), completed: parsed.data.completed }
    : undefined;
}

export async function touchLesson(
  lessonId: string,
  completed?: boolean,
): Promise<ActionResult<PageProgress & { xpAwarded: number; newAchievements: string[]; momentum?: LessonMomentum }>> {
  const me = await currentUser();
  if (!me) return { ok: false, message: GUEST };
  if (!await enforceRateLimit("learning", String(me.id))) return { ok: false, message: "Too many learning updates. Please try again later." };
  const target = lessonTarget(lessonId, completed);
  if (!target) return { ok: false, message: "Unknown lesson." };

  const { xpAwarded, newAchievements } = await recordLessonProgress(me.id, target.lessonId, target.moduleId, target.completed);
  // The lesson page shows its module's lesson states; the revalidated render
  // refreshes everything else, so the full snapshot is not read here. A
  // completion also returns the streak and daily goal for the lesson page's
  // display-only line, read on the display session after the write.
  const [progress, momentum] = await Promise.all([
    progressFor(me.id, { lessonIds: target.moduleLessonIds }),
    target.completed === true ? lessonMomentum(me.id, me.dailyGoal ?? 2).catch(() => undefined) : undefined,
  ]);
  return { ok: true, data: { ...progress, xpAwarded, newAchievements, ...(momentum ? { momentum } : {}) } };
}

/**
 * Records a lesson view for the daily streak. Returns no snapshot: the page
 * already rendered this learner's progress, and the view changes none of it.
 */
export async function viewLesson(lessonId: string): Promise<ActionResult> {
  const me = await currentUser();
  if (!me) return { ok: false, message: GUEST };
  if (!await enforceRateLimit("learning", String(me.id))) return { ok: false, message: "Too many learning updates. Please try again later." };
  const target = lessonTarget(lessonId);
  if (!target) return { ok: false, message: "Unknown lesson." };
  await recordLessonProgress(me.id, target.lessonId, target.moduleId);
  return { ok: true };
}

/**
 * Saves one practice attempt: a lesson exercise, a module lab or a lesson Lab
 * task. `passed` is the server's view of the attempt; `verdict` is set when
 * the server's own check of a Lab task (prediction or refactor rule) decides
 * differently from what the browser could see, so the card can show it.
 */
export async function submitExercise(input: unknown): Promise<ActionResult<PageProgress & { xpAwarded: number; newAchievements: string[]; status?: string; passed?: boolean; verdict?: { ok: boolean; message: string } }>> {
  const me = await currentUser();
  if (!me) return { ok: false, message: GUEST };
  if (!await enforceRateLimit("learning", String(me.id))) return { ok: false, message: "Too many learning updates. Please try again later." };
  try {
    const raw = input as {
      lessonId: string;
      code: string;
      hintsUsed?: number;
      reportedOutput?: string;
      solutionViewed?: boolean;
      prediction?: string;
    };
    // recordPractice validates the payload shape and exercise id first. Practice
    // never earns XP (browser output proves nothing), so this only stores the
    // self-reported status; hint/solution reveals recorded by the server apply.
    await recordPractice(me.id, input);
    const exercise = await findExercise(raw.lessonId);
    const passed = Boolean(exercise && practicePassed(exercise, {
      code: raw.code,
      reportedOutput: raw.reportedOutput ?? "",
      prediction: raw.prediction,
    }));
    const verdict = isLabTask(exercise) && !passed ? labVerdict(exercise.kind, exercise.rule) : undefined;

    const practice = await recordExerciseAttempt(me.id, {
      exerciseId: raw.lessonId,
      hintsUsed: raw.hintsUsed ?? 0,
      solutionViewed: Boolean(raw.solutionViewed),
      code: raw.code,
      passed,
    });

    // A first solve is the only practice write that can move a practice badge.
    let newAchievements: string[] = [];
    if (practice.status === "solved" && !practice.alreadySolved) {
      try { newAchievements = await syncAchievementsFor(me.id, ["exercisesPassed", "streak"]); } catch { console.error("practice.achievements.failed"); }
    }
    // A Lab card reads only its own exercise record from the result.
    const progress = await progressFor(me.id, { exerciseIds: [raw.lessonId] });
    return {
      ok: true,
      data: { ...progress, xpAwarded: 0, newAchievements, status: practice.status, passed, ...(verdict ? { verdict } : {}) },
      message: practice.status === "solved" && !practice.alreadySolved
        ? "Practice complete."
        : practice.alreadySolved
        ? "Practice saved. Already completed."
        : "Practice saved.",
    };
  } catch (error) {
    if (!(error instanceof AssessmentError)) console.error("practice.save.failed");
    return { ok: false, message: error instanceof AssessmentError ? error.message : "Practice could not be saved. Please retry." };
  }
}

/** Server wording for a Lab task the server did not pass. Never includes the expected answer. */
function labVerdict(kind: string, rule?: string): { ok: boolean; message: string } | undefined {
  if (kind === "predict") return { ok: false, message: "Your prediction does not match what the program prints. Compare the two and try again." };
  if (kind === "refactor") return { ok: false, message: `The output is checked, but the code does not follow the rule yet: ${rule ?? "see the task"}` };
  return undefined;
}

const exerciseIdSchema = z.string().min(1).max(120);

/**
 * Returns hint `index` of an exercise after recording that `index + 1` hints
 * were used. The hint text is never shipped with the exercise, so a hint
 * cannot be read from the page without being recorded.
 */
export async function revealExerciseHint(
  exerciseId: unknown,
  index: unknown,
): Promise<ActionResult<{ hint: string }>> {
  const me = await currentUser();
  if (!me) return { ok: false, message: "Sign in to view exercise hints." };
  if (!await enforceRateLimit("learning", String(me.id))) return { ok: false, message: "Too many learning updates. Please try again later." };
  const id = exerciseIdSchema.safeParse(exerciseId);
  const exercise = id.success ? await findExercise(id.data) : undefined;
  const position = z.number().int().min(0).max(9).safeParse(index);
  if (!id.success || !exercise || !position.success || position.data >= exercise.hints.length) {
    return { ok: false, message: "Unknown hint." };
  }
  await recordExerciseHintReveal(me.id, id.data, position.data + 1);
  return { ok: true, data: { hint: exercise.hints[position.data] } };
}

/** Returns the reference solution after recording the reveal. */
export async function revealExerciseSolution(
  exerciseId: unknown,
): Promise<ActionResult<{ solution: string; rows?: string[][] }>> {
  const me = await currentUser();
  if (!me) return { ok: false, message: "Sign in to reveal solutions." };
  if (!await enforceRateLimit("learning", String(me.id))) return { ok: false, message: "Too many learning updates. Please try again later." };
  const id = exerciseIdSchema.safeParse(exerciseId);
  const exercise = id.success ? await findExercise(id.data) : undefined;
  if (!id.success || !exercise) return { ok: false, message: "Unknown exercise." };
  await recordExerciseSolutionReveal(me.id, id.data);
  return { ok: true, data: revealedAnswer(exercise) };
}

const traceSubmissionSchema = z.strictObject({
  taskId: z.string().min(1).max(120),
  cells: z.array(z.array(z.string().max(TRACE_LIMITS.cell)).max(TRACE_LIMITS.columns)).max(TRACE_LIMITS.rows),
});

/**
 * Checks a "Trace it" table against the authored trace (verified against a
 * real CPython line trace by script/validate-labs.mjs). Only the coordinates
 * of wrong cells are returned, never the expected values. A right table is
 * saved as solved practice, unless the answer was revealed first; no XP.
 */
export async function checkLabTrace(input: unknown): Promise<ActionResult<{ passed: boolean; wrong: [number, number][]; status: string; newAchievements: string[] }>> {
  const me = await currentUser();
  if (!me) return { ok: false, message: GUEST };
  if (!await enforceRateLimit("learning", String(me.id))) return { ok: false, message: "Too many learning updates. Please try again later." };
  const parsed = traceSubmissionSchema.safeParse(input);
  const ids = parsed.success ? parseLabTaskId(parsed.data.taskId) : undefined;
  const task = parsed.success && ids ? await findExercise(parsed.data.taskId) : undefined;
  if (!parsed.success || !ids || !isLabTask(task) || !task.trace) return { ok: false, message: "Unknown trace task." };

  const wrong = traceMistakes(task.trace.rows, parsed.data.cells);
  const practice = await recordExerciseAttempt(me.id, {
    exerciseId: parsed.data.taskId,
    hintsUsed: 0,
    solutionViewed: false,
    code: JSON.stringify(parsed.data.cells),
    passed: wrong.length === 0,
  });
  let newAchievements: string[] = [];
  if (practice.status === "solved" && !practice.alreadySolved) {
    try { newAchievements = await syncAchievementsFor(me.id, ["exercisesPassed", "streak"]); } catch { console.error("practice.achievements.failed"); }
  }
  return { ok: true, data: { passed: wrong.length === 0, wrong, status: practice.status, newAchievements } };
}


/* ------------------------------------------------------ guest Lab checks */

const GUEST_BUSY = "Too many checks from this connection. Please wait a little, or sign in.";

/**
 * A visitor without an account checks a Lab code task. The verdict is the same
 * one a signed-in learner gets (output, a refactor rule, a prediction), but
 * nothing is stored: the browser keeps the visitor's ticks. Never returns the
 * expected answer.
 */
export async function checkLabTaskAsGuest(input: unknown): Promise<ActionResult<{ passed: boolean; verdict?: { ok: boolean; message: string } }>> {
  if (!await enforceRateLimit("guestPractice")) return { ok: false, message: GUEST_BUSY };
  const parsed = practiceSubmissionSchema.safeParse(input);
  const exercise = parsed.success && parseLabTaskId(parsed.data.lessonId) ? await findExercise(parsed.data.lessonId) : undefined;
  if (!parsed.success || !isLabTask(exercise) || exercise.kind === "trace") return { ok: false, message: "Unknown Lab task." };
  const passed = practicePassed(exercise, { code: parsed.data.code, reportedOutput: parsed.data.reportedOutput, prediction: parsed.data.prediction });
  const verdict = passed ? undefined : labVerdict(exercise.kind, exercise.rule);
  return { ok: true, data: { passed, ...(verdict ? { verdict } : {}) } };
}

/** A visitor without an account checks a "Trace it" table. Nothing is stored. */
export async function checkLabTraceAsGuest(input: unknown): Promise<ActionResult<{ passed: boolean; wrong: [number, number][] }>> {
  if (!await enforceRateLimit("guestPractice")) return { ok: false, message: GUEST_BUSY };
  const parsed = traceSubmissionSchema.safeParse(input);
  const ids = parsed.success ? parseLabTaskId(parsed.data.taskId) : undefined;
  const task = parsed.success && ids ? await findExercise(parsed.data.taskId) : undefined;
  if (!parsed.success || !ids || !isLabTask(task) || !task.trace) return { ok: false, message: "Unknown trace task." };
  const wrong = traceMistakes(task.trace.rows, parsed.data.cells);
  return { ok: true, data: { passed: wrong.length === 0, wrong } };
}

/* ------------------------------------------------------- stuck help (WI-21) */

const labTaskIdSchema = z.string().min(1).max(120);

/** A Lab task that offers arrange and the line-by-line reveal, or undefined. */
async function stuckHelpTask(taskId: unknown) {
  const id = labTaskIdSchema.safeParse(taskId);
  if (!id.success || !parseLabTaskId(id.data)) return undefined;
  const task = await findExercise(id.data);
  return isLabTask(task) && offersArrange(task.kind) ? { id: id.data, task } : undefined;
}

/** Arrange opens only after every written hint was revealed and recorded. */
async function hintsExhausted(userId: number, taskId: string, hintCount: number) {
  if (hintCount === 0) return true;
  const record = await getExerciseRecord(userId, taskId);
  return (record?.hintsUsed ?? 0) >= hintCount;
}

/**
 * Opens "Arrange the lines" for a Lab task once its written hints are used up.
 * Returns the reference solution's non-empty lines in a seeded shuffle that is
 * never the solved order, with stable ids; never the order itself. `lines` is
 * null when the solution is too short or too long to arrange, and the learner
 * goes straight to the line-by-line reveal.
 */
export async function startLabArrange(taskId: unknown): Promise<ActionResult<{ lines: ArrangeLine[] | null; total: number }>> {
  const me = await currentUser();
  if (!me) return { ok: false, message: GUEST };
  if (!await enforceRateLimit("learning", String(me.id))) return { ok: false, message: "Too many learning updates. Please try again later." };
  const found = await stuckHelpTask(taskId);
  if (!found) return { ok: false, message: "Unknown Lab task." };
  if (!await hintsExhausted(me.id, found.id, found.task.hints.length)) return { ok: false, message: "Use the written hints first." };
  return { ok: true, data: { lines: arrangeLines(found.id, found.task.solution), total: revealableLineCount(found.task.solution) } };
}

const arrangeSubmissionSchema = z.strictObject({
  taskId: labTaskIdSchema,
  order: z.array(z.string().min(1).max(8)).min(ARRANGE_LIMITS.min).max(ARRANGE_LIMITS.max),
});

/**
 * Checks an arranged order. A right order returns the code to put in the
 * editor; a wrong one returns only the position of the first line out of
 * place. Arranging is not a solution reveal and saves nothing; no XP.
 */
export async function checkLabOrder(input: unknown): Promise<ActionResult<{ correct: boolean; firstWrong: number; code?: string }>> {
  const me = await currentUser();
  if (!me) return { ok: false, message: GUEST };
  if (!await enforceRateLimit("learning", String(me.id))) return { ok: false, message: "Too many learning updates. Please try again later." };
  const parsed = arrangeSubmissionSchema.safeParse(input);
  const found = parsed.success ? await stuckHelpTask(parsed.data.taskId) : undefined;
  if (!parsed.success || !found) return { ok: false, message: "Unknown Lab task." };
  if (!await hintsExhausted(me.id, found.id, found.task.hints.length)) return { ok: false, message: "Use the written hints first." };
  const result = checkArrangement(found.id, found.task.solution, parsed.data.order);
  if (!result) return { ok: false, message: "That arrangement does not match these lines." };
  return {
    ok: true,
    data: result.correct
      ? { correct: true, firstWrong: -1, code: `${solutionLines(found.task.solution).join("\n")}\n` }
      : { correct: false, firstWrong: result.firstWrong },
  };
}

const lineRevealSchema = z.strictObject({
  taskId: labTaskIdSchema,
  count: z.number().int().min(1).max(500),
});

/**
 * Reveals the reference solution up to its `count`th non-empty line, after
 * recording a solution reveal exactly like "Show solution": a later pass is
 * saved as practice, not solved, and XP is unchanged.
 */
export async function revealLabSolutionLines(input: unknown): Promise<ActionResult<{ code: string; shown: number; total: number }>> {
  const me = await currentUser();
  if (!me) return { ok: false, message: "Sign in to reveal solutions." };
  if (!await enforceRateLimit("learning", String(me.id))) return { ok: false, message: "Too many learning updates. Please try again later." };
  const parsed = lineRevealSchema.safeParse(input);
  const found = parsed.success ? await stuckHelpTask(parsed.data.taskId) : undefined;
  if (!parsed.success || !found) return { ok: false, message: "Unknown Lab task." };
  await recordExerciseSolutionReveal(me.id, found.id);
  const total = revealableLineCount(found.task.solution);
  const shown = Math.min(parsed.data.count, total);
  return { ok: true, data: { code: revealSolutionLines(found.task.solution, shown), shown, total } };
}

/**
 * Reveals one flashcard's answer when it is flipped. Answer keys are never
 * shipped in the deck itself, because module and final exams draw from the
 * same question bank.
 */
export async function revealFlashcardAnswer(
  questionId: unknown,
): Promise<ActionResult<{ answer: string; explain: string }>> {
  const parsed = z.string().min(1).max(120).safeParse(questionId);
  if (!parsed.success) return { ok: false, message: "Unknown card." };
  const me = await currentUser();
  if (!await enforceRateLimit("flashcards", me ? String(me.id) : undefined)) {
    return { ok: false, message: "Too many cards flipped. Please try again later." };
  }
  const question = await findQuestion(parsed.data);
  if (!question) return { ok: false, message: "Unknown card." };
  return { ok: true, data: { answer: answerText(question), explain: question.explain } };
}

const flashcardGradeSchema = z.object({ questionId: z.string().min(1).max(120), known: z.boolean() }).strict();

/**
 * "Still learning" puts a flashcard's question in the learner's review queue at
 * box 0, due now. "Know it" changes nothing on the server: a flip is not a
 * graded answer, so it never promotes a card or pays XP. Guests may use both
 * buttons; nothing is saved for them.
 */
export async function gradeFlashcard(input: unknown): Promise<ActionResult<{ saved: boolean }>> {
  const parsed = flashcardGradeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Unknown card." };
  const me = await currentUser();
  if (!me) return { ok: true, data: { saved: false } };
  if (!await enforceRateLimit("learning", String(me.id))) return { ok: false, message: "Too many learning updates. Please try again later." };
  if (parsed.data.known) return { ok: true, data: { saved: false } };
  try {
    if (!await queueFlashcardReview(me.id, parsed.data.questionId)) return { ok: false, message: "Unknown card." };
  } catch {
    console.error("flashcard.review.failed");
    return { ok: false, message: "The card could not be added to review. Please retry." };
  }
  revalidatePath("/review");
  revalidatePath("/dashboard");
  return { ok: true, data: { saved: true } };
}

/** Compatibility action name; the old client-score payload is rejected. */
export async function submitQuiz(input: unknown): Promise<ActionResult<AssessmentResult>> {
  return submitIssuedQuiz(input);
}

/* ------------------------------------------------------ review, notes, saves */

/** Grades one review card and reschedules it. */
export async function submitReview(input: unknown): Promise<ActionResult<ReviewResult & { newAchievements: string[] }>> {
  const me = await currentUser();
  if (!me) return { ok: false, message: GUEST };
  if (!await enforceRateLimit("learning", String(me.id))) return { ok: false, message: "Too many learning updates. Please try again later." };
  try {
    const result = await finalizeReview(me.id, input);
    let newAchievements: string[] = [];
    try { newAchievements = await syncAchievementsFor(me.id, ["reviewsCleared", "streak"]); } catch { console.error("review.achievements.failed"); }
    revalidatePath("/review");
    revalidatePath("/dashboard");
    return { ok: true, data: { ...result, newAchievements } };
  } catch (error) {
    if (!(error instanceof AssessmentError)) console.error("review.save.failed");
    return { ok: false, message: error instanceof AssessmentError ? error.message : "Review could not be saved. Please retry." };
  }
}

/** The one note the dock dialog is about to show, read from primary when it opens. */
export async function getMyNote(key: string): Promise<ActionResult<string>> {
  const me = await currentUser();
  if (!me) return { ok: false, message: GUEST };
  if (!isNoteKey(key)) return { ok: false, message: "Unknown note." };
  return { ok: true, data: await getNote(me.id, key) };
}

export async function updateNote(
  key: string,
  body: string,
): Promise<ActionResult<{ newAchievements: string[] }>> {
  const me = await currentUser();
  if (!me) return { ok: false, message: GUEST };
  if (!await enforceRateLimit("learning", String(me.id))) return { ok: false, message: "Too many learning updates. Please try again later." };
  if (typeof body !== "string" || body.length > 8000)
    return { ok: false, message: "Notes are capped at 8,000 characters." };
  // An empty body deletes the learner's own row, so a note whose page is gone can still be deleted.
  if (typeof key !== "string" || key.length > 200 || (body.trim() && !isNoteKey(key))) return { ok: false, message: "Unknown note." };

  // Only a new note can move the notes badge.
  const newAchievements = await saveNote(me.id, key, body) === "created" ? await syncAchievementsFor(me.id, ["notesWritten"]) : [];
  revalidatePath("/notes");
  return { ok: true, data: { newAchievements } };
}

export async function updateDailyGoal(goal: number): Promise<ActionResult> {
  const me = await currentUser();
  if (!me) return { ok: false, message: GUEST };
  if (!await enforceRateLimit("learning", String(me.id))) return { ok: false, message: "Too many learning updates. Please try again later." };

  if (!Number.isInteger(goal) || goal < 1 || goal > 10) return { ok: false, message: "Choose a daily goal from 1 to 10." };
  await setDailyGoal(me.id, goal);
  revalidatePath("/dashboard");
  revalidatePath("/account");
  return { ok: true };
}
