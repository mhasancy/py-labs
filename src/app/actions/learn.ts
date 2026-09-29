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
import { AssessmentError, recordPractice, finalizeReview } from "@/lib/assessment";
import { submitQuiz as submitIssuedQuiz } from "@/actions/quiz-submit";
import type { AssessmentResult } from "@/lib/assessment-contract";
import { getReferenceEntry, getCheatSheet } from "@/content";
import {
  progressSchema,
} from "@/lib/scoring";
import type { ActionResult, ProgressSnapshot } from "@/lib/scoring";
import { markLessonViewed, lessonTimerOffIds, logActivity, syncAchievements, saveNote, toggleBookmark, lessonsAndQuizzesComplete } from "@/db/queries/learning";
import { progressSnapshot } from "@/db/queries/analytics";
import { setDailyGoal } from "@/db/queries/users";
import type { BookmarkKind } from "@/db/queries/learning";
import { currentUser } from "@/lib/session";
import {
  getLesson,
  LESSONS,
  moduleForLesson,
  type QuizQuestion,
} from "@/content";
import {
  awardOneTimeReward,
  recordLessonCompletionXp,
  recordExerciseAttempt,
  recordExerciseHintReveal,
  recordExerciseSolutionReveal,
  recordWorkedExampleRun,
} from "@/lib/xp/service";
import { exerciseDifficulty, findExercise, labModule } from "@/lib/exercise-projection";
import { LAB_LOCKED_MESSAGE } from "@/lib/practice-lock";
import {
  ONE_TIME_REWARDS,
  lessonCompletionXp,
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

  const becameCompleted = await markLessonViewed(
    me.id,
    parsed.data.lessonId,
    parsed.data.completed,
  );
  // The transition above is the atomic exactly-once gate (conditional RETURNING
  // on completed=0), so the award below runs only for the winning call.
  // An admin-disabled timer means no lesson XP for this learner and lesson.
  const timerOff = becameCompleted && (await lessonTimerOffIds(me.id)).includes(parsed.data.lessonId);
  const completionAward = becameCompleted && !timerOff
    ? await recordLessonCompletionXp(me.id, parsed.data.lessonId, lessonCompletionXp(parsed.data.lessonId))
    : { awarded: false, xpAwarded: 0 };
  if (becameCompleted) {
    await logActivity(me.id, "lesson-complete", parsed.data.lessonId);
    await syncAchievements(me.id);
  }
  if (parsed.data.completed) {
    // Refresh every surface that displays lesson progress. The literal lesson
    // path also refreshes its header badge in the same Server Action response.
    revalidatePath(`/lesson/${lesson.id}`);
    revalidatePath(`/module/${courseModule.id}`);
    revalidatePath("/course");
    revalidatePath("/practice");
    revalidatePath("/practice/[moduleId]", "page");
    revalidatePath("/");
    revalidatePath("/dashboard");
    revalidatePath("/leaderboard");
    revalidatePath("/achievements");
  }
  const snapshot = await progressSnapshot(me.id);
  return { ok: true, data: { ...snapshot, xpAwarded: completionAward.xpAwarded } };
}

export async function submitExercise(input: unknown): Promise<ActionResult<ProgressSnapshot & { xpAwarded: number; status?: string; earnedXp?: number }>> {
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
    };
    // A module lab stays locked until that module's lessons and lesson quizzes
    // are done; the pages only hide it, so the rule is enforced here too.
    const lockedBy = typeof raw.lessonId === "string" ? labModule(raw.lessonId) : undefined;
    // Work in a lesson (or a lab whose module has a lesson) with its timer
    // turned off by an admin is saved but earns no XP.
    const timerOff = await lessonTimerOffIds(me.id);
    const noXp = timerOff.includes(raw.lessonId) || Boolean(lockedBy?.lessons.some((lesson) => timerOff.includes(lesson.id)));
    if (lockedBy && !await lessonsAndQuizzesComplete(me.id, lockedBy.lessons.map((lesson) => lesson.id))) {
      return { ok: false, message: LAB_LOCKED_MESSAGE };
    }
    // recordPractice validates the payload shape and exercise id first. The
    // difficulty (and so the XP value) is curriculum-owned; any client value is
    // ignored, and hint/solution reveals recorded by the server still apply.
    await recordPractice(me.id, input);
    const difficulty = exerciseDifficulty(raw.lessonId);
    const exercise = findExercise(raw.lessonId);
    const passed = Boolean(exercise && exercise.expectedOutput !== undefined && raw.reportedOutput?.trim() === exercise.expectedOutput.trim());

    const xpResult = await recordExerciseAttempt(me.id, {
      exerciseId: raw.lessonId,
      hintsUsed: raw.hintsUsed ?? 0,
      solutionViewed: Boolean(raw.solutionViewed),
      code: raw.code,
      passed,
      difficulty,
      noXp,
    });

    const snapshot = await progressSnapshot(me.id);
    return {
      ok: true,
      data: { ...snapshot, xpAwarded: 0, status: xpResult.status, earnedXp: xpResult.xpAwarded },
      message: xpResult.xpAwarded > 0
        ? `Practice complete! +${xpResult.xpAwarded} XP earned.`
        : xpResult.alreadySolved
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
  const exercise = id.success ? findExercise(id.data) : undefined;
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
  const exercise = id.success ? findExercise(id.data) : undefined;
  if (!id.success || !exercise) return { ok: false, message: "Unknown exercise." };
  await recordExerciseSolutionReveal(me.id, id.data);
  return { ok: true, data: { solution: exercise.solution } };
}

const questionsById = new Map<string, QuizQuestion>();
function findQuizQuestion(questionId: string): QuizQuestion | undefined {
  if (questionsById.size === 0) {
    for (const lesson of LESSONS) for (const question of lesson.quiz) questionsById.set(question.id, question);
  }
  return questionsById.get(questionId);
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
  const question = findQuizQuestion(parsed.data);
  if (!question) return { ok: false, message: "Unknown card." };
  return { ok: true, data: { answer: question.options[question.answer], explain: question.explain } };
}

/**
 * Worked-example XP is keyed by `${lessonId}#${caption ?? index}`, the ID
 * Blocks gives each runnable code block. Only an ID naming a real runnable
 * block may earn it; otherwise every invented string would be a fresh award.
 */
function isWorkedExampleId(id: unknown): id is string {
  if (typeof id !== "string" || id.length > 300) return false;
  const hash = id.indexOf("#");
  if (hash < 1) return false;
  const lesson = getLesson(id.slice(0, hash));
  const key = id.slice(hash + 1);
  return Boolean(lesson?.blocks.some((block, index) =>
    block.type === "code" && block.runnable !== false && String(block.caption ?? index) === key));
}

export async function submitWorkedExample(input: {
  lessonId: string;
  originalCode: string;
  currentCode: string;
  output: string;
  starterOutput?: string;
  expectedOutput?: string;
}): Promise<ActionResult<{ awarded: boolean; xpAwarded: number }>> {
  const me = await currentUser();
  if (!me) return { ok: false, message: GUEST };
  if (!isWorkedExampleId(input?.lessonId)) return { ok: false, message: "Unknown example." };
  if (!await enforceRateLimit("learning", String(me.id))) return { ok: false, message: "Too many learning updates. Please try again later." };
  const res = await recordWorkedExampleRun(me.id, input);
  if (res.awarded) {
    revalidatePath("/dashboard");
    revalidatePath("/leaderboard");
  }
  return { ok: true, data: res };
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
