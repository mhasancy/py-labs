"use server";

/**
 * Learning-progress actions: lesson completion, graded exercises, quiz marks.
 *
 * Explicit progress controls can refresh their rendered views. Coding practice
 * returns its snapshot directly: revalidating from that background save would
 * refresh an active editor in the installed Next Server Action implementation.
 */
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { enforceRateLimit } from "@/lib/rate-limit";
import { recordLessonProgress } from "@/lib/lesson-completion";
import { AssessmentError, recordPractice, finalizeReview } from "@/lib/assessment";
import { submitQuiz as submitIssuedQuiz } from "@/actions/quiz-submit";
import type { AssessmentResult } from "@/lib/assessment-contract";
import { getReferenceEntry, getCheatSheet } from "@/content";
import {
  progressSchema,
} from "@/lib/scoring";
import type { ActionResult, ProgressSnapshot } from "@/lib/scoring";
import { logActivity, syncAchievements, saveNote, toggleBookmark, lessonsAndQuizzesComplete } from "@/db/queries/learning";
import { progressSnapshot } from "@/db/queries/analytics";
import { setDailyGoal } from "@/db/queries/users";
import type { BookmarkKind } from "@/db/queries/learning";
import { currentUser } from "@/lib/session";
import {
  findQuestion,
  getLesson,
  moduleForLesson,
} from "@/content";
import {
  awardOneTimeReward,
  recordExerciseAttempt,
  recordExerciseHintReveal,
  recordExerciseSolutionReveal,
} from "@/lib/xp/service";
import { findExercise, isLabTask, labModule, moduleForExercise, practicePassed, revealedAnswer } from "@/lib/exercise-projection";
import { parseLabTaskId, TRACE_LIMITS, traceMistakes } from "@/lib/lab-tasks";
import { LAB_LOCKED_MESSAGE } from "@/lib/practice-lock";
import { COURSE_LOCKED_MESSAGE } from "@/lib/courses";
import { courseUnlocked } from "@/db/queries/certificates";
import {
  ONE_TIME_REWARDS,
  type OneTimeRewardKey,
} from "@/lib/xp/contracts";

const GUEST = "Sign in to save this to your progress.";

export async function touchLesson(
  lessonId: string,
  completed?: boolean,
): Promise<ActionResult<ProgressSnapshot & { xpAwarded: number }>> {
  const me = await currentUser();
  if (!me) return { ok: false, message: GUEST };
  if (!await enforceRateLimit("learning", String(me.id))) return { ok: false, message: "Too many learning updates. Please try again later." };
  const parsed = progressSchema.safeParse({ lessonId, completed });
  if (!parsed.success) return { ok: false, message: "Unknown lesson." };
  const lesson = getLesson(parsed.data.lessonId);
  const courseModule = lesson ? moduleForLesson(lesson.id) : undefined;
  if (!lesson || !courseModule)
    return { ok: false, message: "Unknown lesson." };

  const xpAwarded = await recordLessonProgress(me.id, lesson.id, courseModule.id, parsed.data.completed);
  const snapshot = await progressSnapshot(me.id);
  return { ok: true, data: { ...snapshot, xpAwarded } };
}

/**
 * Saves one practice attempt: a lesson exercise, a module lab or a lesson Lab
 * task. `passed` is the server's view of the attempt; `verdict` is set when
 * the server's own check of a Lab task (prediction or refactor rule) decides
 * differently from what the browser could see, so the card can show it.
 */
export async function submitExercise(input: unknown): Promise<ActionResult<ProgressSnapshot & { xpAwarded: number; status?: string; passed?: boolean; verdict?: { ok: boolean; message: string } }>> {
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
    // A module lab stays locked until that module's lessons and lesson quizzes
    // are done; the pages only hide it, so the rule is enforced here too.
    const lockedBy = typeof raw.lessonId === "string" ? labModule(raw.lessonId) : undefined;
    // The owning course must be unlocked on primary before any Lab is served or graded.
    // A Lab task (`lab:<lessonId>:<taskId>`) is gated by its lesson's course.
    const courseId = (lockedBy ?? (typeof raw.lessonId === "string" ? moduleForExercise(raw.lessonId) : undefined))?.course;
    if (courseId && !await courseUnlocked(me.id, courseId)) {
      return { ok: false, message: COURSE_LOCKED_MESSAGE };
    }
    if (lockedBy && !await lessonsAndQuizzesComplete(me.id, lockedBy.lessons.map((lesson) => lesson.id))) {
      return { ok: false, message: LAB_LOCKED_MESSAGE };
    }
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

    const snapshot = await progressSnapshot(me.id);
    return {
      ok: true,
      data: { ...snapshot, xpAwarded: 0, status: practice.status, passed, ...(verdict ? { verdict } : {}) },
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

const traceSubmissionSchema = z.object({
  taskId: z.string().min(1).max(120),
  cells: z.array(z.array(z.string().max(TRACE_LIMITS.cell)).max(TRACE_LIMITS.columns)).max(TRACE_LIMITS.rows),
}).strict();

/**
 * Checks a "Trace it" table against the authored trace (verified against a
 * real CPython line trace by script/validate-labs.mjs). Only the coordinates
 * of wrong cells are returned, never the expected values. A right table is
 * saved as solved practice, unless the answer was revealed first; no XP.
 */
export async function checkLabTrace(input: unknown): Promise<ActionResult<{ passed: boolean; wrong: [number, number][]; status: string }>> {
  const me = await currentUser();
  if (!me) return { ok: false, message: GUEST };
  if (!await enforceRateLimit("learning", String(me.id))) return { ok: false, message: "Too many learning updates. Please try again later." };
  const parsed = traceSubmissionSchema.safeParse(input);
  const ids = parsed.success ? parseLabTaskId(parsed.data.taskId) : undefined;
  const task = parsed.success && ids ? await findExercise(parsed.data.taskId) : undefined;
  if (!parsed.success || !ids || !isLabTask(task) || !task.trace) return { ok: false, message: "Unknown trace task." };
  const courseId = moduleForLesson(ids.lessonId)?.course;
  if (courseId && !await courseUnlocked(me.id, courseId)) return { ok: false, message: COURSE_LOCKED_MESSAGE };

  const wrong = traceMistakes(task.trace.rows, parsed.data.cells);
  const practice = await recordExerciseAttempt(me.id, {
    exerciseId: parsed.data.taskId,
    hintsUsed: 0,
    solutionViewed: false,
    code: JSON.stringify(parsed.data.cells),
    passed: wrong.length === 0,
  });
  return { ok: true, data: { passed: wrong.length === 0, wrong, status: practice.status } };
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
  return { ok: true, data: { answer: question.options[question.answer], explain: question.explain } };
}

export async function recordPageVisit(
  rewardKey:
    | "first_playground"
    | "first_reference"
    | "first_privacy"
    | "first_terms"
    | "first_bookmarks_visit"
    | "first_xp_tracker",
): Promise<ActionResult<{ awarded: boolean; xpAwarded: number }>> {
  const me = await currentUser();
  if (!me) return { ok: false, message: GUEST };
  const validKeys: Record<string, OneTimeRewardKey> = {
    first_playground: ONE_TIME_REWARDS.FIRST_PLAYGROUND,
    first_reference: ONE_TIME_REWARDS.FIRST_REFERENCE,
    first_privacy: ONE_TIME_REWARDS.FIRST_PRIVACY,
    first_terms: ONE_TIME_REWARDS.FIRST_TERMS,
    first_bookmarks_visit: ONE_TIME_REWARDS.FIRST_BOOKMARKS_VISIT,
    first_xp_tracker: ONE_TIME_REWARDS.FIRST_XP_TRACKER,
  };
  const key = validKeys[rewardKey];
  if (!key) return { ok: false, message: "Invalid reward key" };
  const res = await awardOneTimeReward(me.id, key, 5);
  if (res.awarded) {
    revalidatePath("/dashboard");
    revalidatePath("/leaderboard");
  }
  return { ok: true, data: res };
}

/** Compatibility action name; the old client-score payload is rejected. */
export async function submitQuiz(input: unknown): Promise<ActionResult<AssessmentResult>> {
  return submitIssuedQuiz(input);
}

/* ------------------------------------------------------ review, notes, saves */

/** Grades one review card and reschedules it. */
export async function submitReview(input: unknown): Promise<ActionResult<{ correct: boolean; answer: number; explain: string }>> {
  const me = await currentUser();
  if (!me) return { ok: false, message: GUEST };
  if (!await enforceRateLimit("learning", String(me.id))) return { ok: false, message: "Too many learning updates. Please try again later." };
  try {
    const result = await finalizeReview(me.id, input);
    try { await syncAchievements(me.id); } catch { console.error("review.achievements.failed"); }
    revalidatePath("/review");
    revalidatePath("/dashboard");
    return { ok: true, data: result };
  } catch (error) {
    if (!(error instanceof AssessmentError)) console.error("review.save.failed");
    return { ok: false, message: error instanceof AssessmentError ? error.message : "Review could not be saved. Please retry." };
  }
}

export async function updateNote(
  lessonId: string,
  body: string,
): Promise<ActionResult<{ xpAwarded?: number }>> {
  const me = await currentUser();
  if (!me) return { ok: false, message: GUEST };
  if (!await enforceRateLimit("learning", String(me.id))) return { ok: false, message: "Too many learning updates. Please try again later." };
  if (typeof lessonId !== "string" || !getLesson(lessonId) || typeof body !== "string" || body.length > 8000)
    return { ok: false, message: "Notes are capped at 8,000 characters." };

  await saveNote(me.id, lessonId, body);
  let xpAwarded = 0;
  if (body.trim().length >= 3) {
    const res = await awardOneTimeReward(me.id, ONE_TIME_REWARDS.FIRST_NOTE, 5);
    xpAwarded = res.xpAwarded;
  }
  await syncAchievements(me.id);
  revalidatePath("/notes");
  return { ok: true, data: { xpAwarded } };
}

export async function toggleSaved(
  kind: BookmarkKind,
  targetId: string,
): Promise<ActionResult<{ saved: boolean; xpAwarded?: number }>> {
  const me = await currentUser();
  if (!me) return { ok: false, message: GUEST };
  if (!await enforceRateLimit("learning", String(me.id))) return { ok: false, message: "Too many learning updates. Please try again later." };

  const parsed = z.object({ kind: z.enum(["lesson", "reference", "cheatsheet"]), targetId: z.string().min(1).max(100) }).safeParse({kind, targetId});
  if (!parsed.success || !(kind === "lesson" ? getLesson(targetId) : kind === "reference" ? getReferenceEntry(targetId) : getCheatSheet(targetId))) return { ok: false, message: "Unknown saved item." };
  const saved = await toggleBookmark(me.id, kind, targetId);
  let xpAwarded = 0;
  if (saved) {
    const reward = await awardOneTimeReward(me.id, ONE_TIME_REWARDS.FIRST_BOOKMARK, 5);
    xpAwarded = reward.xpAwarded;
  }
  revalidatePath("/bookmarks");
  revalidatePath("/saved");
  revalidatePath("/dashboard");
  return { ok: true, data: { saved, xpAwarded } };
}

export async function updateDailyGoal(goal: number): Promise<ActionResult<{ xpAwarded?: number }>> {
  const me = await currentUser();
  if (!me) return { ok: false, message: GUEST };
  if (!await enforceRateLimit("learning", String(me.id))) return { ok: false, message: "Too many learning updates. Please try again later." };

  if (!Number.isInteger(goal) || goal < 1 || goal > 10) return { ok: false, message: "Choose a daily goal from 1 to 10." };
  await setDailyGoal(me.id, goal);
  const reward = await awardOneTimeReward(me.id, ONE_TIME_REWARDS.FIRST_GOAL, 5, "Daily goal set");
  revalidatePath("/dashboard");
  revalidatePath("/account");
  return { ok: true, data: { xpAwarded: reward.xpAwarded } };
}

/**
 * Playground runs are logged for the streak and the tinkerer badge. Fire and
 * forget: a failed log must never block the program the learner just ran.
 */
export async function logPlaygroundRun(): Promise<void> {
  const me = await currentUser();
  if (!me || !await enforceRateLimit("playground", String(me.id))) return;
  try {
    await logActivity(me.id, "playground");
    await syncAchievements(me.id);
  } catch { console.error("playground.activity.failed"); }
}
