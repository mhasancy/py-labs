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
import { getReferenceEntry, getCheatSheet, isChoiceQuestion } from "@/content";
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
  recordExerciseAttempt,
  recordExerciseHintReveal,
  recordExerciseSolutionReveal,
} from "@/lib/xp/service";
import { findExercise, findLabTask, labModule, labTaskPassed, parseLabTaskId } from "@/lib/exercise-projection";
import { LAB_LOCKED_MESSAGE } from "@/lib/practice-lock";
import { COURSE_LOCKED_MESSAGE } from "@/lib/courses";
import { courseUnlocked } from "@/db/queries/certificates";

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

export async function submitExercise(input: unknown): Promise<ActionResult<ProgressSnapshot & { xpAwarded: number; status?: string }>> {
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
    // A `lab:<lessonId>:<taskId>` task belongs to its lesson's course.
    const owningLessonId = typeof raw.lessonId === "string" ? (parseLabTaskId(raw.lessonId)?.lessonId ?? raw.lessonId) : undefined;
    const courseId = (lockedBy ?? (owningLessonId ? moduleForLesson(owningLessonId) : undefined))?.course;
    if (courseId && !await courseUnlocked(me.id, courseId)) {
      return { ok: false, message: COURSE_LOCKED_MESSAGE };
    }
    if (lockedBy && !await lessonsAndQuizzesComplete(me.id, lockedBy.lessons.map((lesson) => lesson.id))) {
      return { ok: false, message: LAB_LOCKED_MESSAGE };
    }
    // recordPractice validates the payload shape and exercise id first. Lab
    // tasks earn no XP; hint/solution reveals recorded by the server still apply.
    await recordPractice(me.id, input);
    const exercise = await findExercise(raw.lessonId);
    const passed = Boolean(exercise && labTaskPassed(exercise, { reportedOutput: raw.reportedOutput, prediction: raw.prediction, code: raw.code }));

    const xpResult = await recordExerciseAttempt(me.id, {
      exerciseId: raw.lessonId,
      hintsUsed: raw.hintsUsed ?? 0,
      solutionViewed: Boolean(raw.solutionViewed),
      code: raw.code,
      passed,
    });

    const snapshot = await progressSnapshot(me.id);
    return {
      ok: true,
      data: { ...snapshot, xpAwarded: 0, status: xpResult.status },
      message: xpResult.alreadySolved
        ? "Practice saved. Already completed."
        : "Practice saved.",
    };
  } catch (error) {
    if (!(error instanceof AssessmentError)) console.error("practice.save.failed");
    return { ok: false, message: error instanceof AssessmentError ? error.message : "Practice could not be saved. Please retry." };
  }
}

const exerciseIdSchema = z.string().min(1).max(120);

/**
 * Returns hint `index` of an exercise after recording that `index + 1` hints
 * were used. The hint text is never shipped with the exercise, so the XP
 * penalty cannot be skipped by reading it from the page.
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

/** Returns the reference solution after recording the 0-XP reveal. */
export async function revealExerciseSolution(
  exerciseId: unknown,
): Promise<ActionResult<{ solution: string }>> {
  const me = await currentUser();
  if (!me) return { ok: false, message: "Sign in to reveal solutions." };
  if (!await enforceRateLimit("learning", String(me.id))) return { ok: false, message: "Too many learning updates. Please try again later." };
  const id = exerciseIdSchema.safeParse(exerciseId);
  const exercise = id.success ? await findExercise(id.data) : undefined;
  if (!id.success || !exercise) return { ok: false, message: "Unknown exercise." };
  await recordExerciseSolutionReveal(me.id, id.data);
  return { ok: true, data: { solution: exercise.solution } };
}

const traceCellsSchema = z.array(z.array(z.string().max(80)).min(1).max(12)).min(1).max(40);

/**
 * Checks a learner's filled trace table against the task's real trace, cell by
 * cell (trimmed, exact). Returns wrong cell coordinates only, never the answer.
 * Passing is self-reported practice like every Lab task: zero XP.
 */
export async function checkLabTrace(
  exerciseId: unknown,
  cells: unknown,
): Promise<ActionResult<{ correct: boolean; wrong: [number, number][] }>> {
  const me = await currentUser();
  if (!me) return { ok: false, message: GUEST };
  if (!await enforceRateLimit("learning", String(me.id))) return { ok: false, message: "Too many learning updates. Please try again later." };
  const id = exerciseIdSchema.safeParse(exerciseId);
  const grid = traceCellsSchema.safeParse(cells);
  const task = id.success ? await findLabTask(id.data) : undefined;
  if (!id.success || !grid.success || !task?.trace) return { ok: false, message: "Unknown trace task." };
  const lessonId = parseLabTaskId(id.data)!.lessonId;
  const courseId = moduleForLesson(lessonId)?.course;
  if (courseId && !await courseUnlocked(me.id, courseId)) return { ok: false, message: COURSE_LOCKED_MESSAGE };
  const { rows } = task.trace;
  if (grid.data.length !== rows.length || grid.data.some((row, r) => row.length !== rows[r].length)) {
    return { ok: false, message: "Fill every cell of the table." };
  }
  const wrong: [number, number][] = [];
  rows.forEach((row, r) => row.forEach((expected, c) => {
    if (grid.data[r][c].trim() !== expected.trim()) wrong.push([r, c]);
  }));
  try {
    await recordExerciseAttempt(me.id, {
      exerciseId: id.data,
      hintsUsed: 0,
      solutionViewed: false,
      code: JSON.stringify(grid.data),
      passed: wrong.length === 0,
    });
  } catch {
    console.error("practice.save.failed");
    return { ok: false, message: "Practice could not be saved. Please retry." };
  }
  return { ok: true, data: { correct: wrong.length === 0, wrong } };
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
  if (!question || !isChoiceQuestion(question)) return { ok: false, message: "Unknown card." };
  return { ok: true, data: { answer: question.options[question.answer], explain: question.explain } };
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
): Promise<ActionResult> {
  const me = await currentUser();
  if (!me) return { ok: false, message: GUEST };
  if (!await enforceRateLimit("learning", String(me.id))) return { ok: false, message: "Too many learning updates. Please try again later." };
  if (typeof lessonId !== "string" || !getLesson(lessonId) || typeof body !== "string" || body.length > 8000)
    return { ok: false, message: "Notes are capped at 8,000 characters." };

  await saveNote(me.id, lessonId, body);
  await syncAchievements(me.id);
  revalidatePath("/notes");
  return { ok: true };
}

export async function toggleSaved(
  kind: BookmarkKind,
  targetId: string,
): Promise<ActionResult<{ saved: boolean }>> {
  const me = await currentUser();
  if (!me) return { ok: false, message: GUEST };
  if (!await enforceRateLimit("learning", String(me.id))) return { ok: false, message: "Too many learning updates. Please try again later." };

  const parsed = z.object({ kind: z.enum(["lesson", "reference", "cheatsheet"]), targetId: z.string().min(1).max(100) }).safeParse({kind, targetId});
  if (!parsed.success || !(kind === "lesson" ? getLesson(targetId) : kind === "reference" ? getReferenceEntry(targetId) : getCheatSheet(targetId))) return { ok: false, message: "Unknown saved item." };
  const saved = await toggleBookmark(me.id, kind, targetId);
  revalidatePath("/bookmarks");
  revalidatePath("/saved");
  revalidatePath("/dashboard");
  return { ok: true, data: { saved } };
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
