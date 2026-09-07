"use server";

/**
 * Learning-progress actions: lesson completion, graded exercises, quiz marks.
 *
 * Each action revalidates only the paths whose rendered output depends on the
 * mutation, so a quiz submission refreshes the dashboard and leaderboard
 * without re-rendering the whole course tree.
 */
import { revalidatePath } from "next/cache";
import {
  progressSchema,
  exerciseSchema,
  quizSubmitSchema,
} from "@/lib/scoring";
import type { ActionResult, ProgressSnapshot } from "@/lib/scoring";
import {
  markLessonViewed,
  recordExercise,
  recordQuiz,
  progressSnapshot,
  logActivity,
  queueMissedQuestions,
  syncAchievements,
  gradeReview,
  saveNote,
  toggleBookmark,
  setDailyGoal,
} from "@/lib/queries";
import type { BookmarkKind } from "@/lib/queries";
import { currentUser } from "@/lib/session";
import { getQuestion } from "@/content";

const GUEST = "Sign in to save this to your progress.";

export async function touchLesson(
  lessonId: string,
  completed?: boolean,
): Promise<ActionResult<ProgressSnapshot>> {
  const me = await currentUser();
  if (!me) return { ok: false, message: GUEST };

  const parsed = progressSchema.safeParse({ lessonId, completed });
  if (!parsed.success)
    return { ok: false, message: "Could not save progress for that lesson." };

  const becameCompleted = await markLessonViewed(
    me.id,
    parsed.data.lessonId,
    parsed.data.completed,
  );
  if (becameCompleted) {
    await logActivity(me.id, "lesson-complete", parsed.data.lessonId);
    await syncAchievements(me.id);
    revalidatePath("/dashboard");
    revalidatePath("/leaderboard");
    revalidatePath("/practice/[moduleId]", "page");
    revalidatePath("/module/[id]", "page");
    revalidatePath("/lesson/[id]", "page");
  }
  return { ok: true, data: await progressSnapshot(me.id) };
}

export async function submitExercise(input: {
  lessonId: string;
  passed: boolean;
  hintsUsed: number;
  code: string;
  solutionViewed?: boolean;
}): Promise<
  ActionResult<
    ProgressSnapshot & { solutionViewed?: boolean; xpAwarded?: number }
  >
> {
  const me = await currentUser();
  if (!me) return { ok: false, message: GUEST };
  const parsed = exerciseSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, message: "Could not save that attempt." };

  const effectivePassed = parsed.data.solutionViewed
    ? false
    : parsed.data.passed;

  const becamePassed = await recordExercise({
    userId: me.id,
    lessonId: parsed.data.lessonId,
    passed: effectivePassed,
    hintsUsed: parsed.data.hintsUsed,
    code: parsed.data.code,
  });

  if (becamePassed) {
    await markLessonViewed(me.id, parsed.data.lessonId, true);
    await logActivity(me.id, "exercise-passed", parsed.data.lessonId);
    await syncAchievements(me.id);
    revalidatePath("/dashboard");
    revalidatePath("/leaderboard");
    revalidatePath("/practice/[moduleId]", "page");
    revalidatePath("/module/[id]", "page");
    revalidatePath("/lesson/[id]", "page");
  }
  const snapshot = await progressSnapshot(me.id);
  return {
    ok: true,
    data: {
      ...snapshot,
      solutionViewed: Boolean(parsed.data.solutionViewed),
      xpAwarded: becamePassed ? 25 : 0,
    },
    message: parsed.data.solutionViewed
      ? "Checks passed, but 0 XP was awarded because the solution was viewed. Solve on your own to earn 25 XP!"
      : undefined,
  };
}

export async function submitQuiz(input: {
  scope: "lesson" | "module" | "final";
  targetId: string;
  score: number;
  total: number;
  seconds?: number;
  answers?: { questionId: string; chosen: number; correct?: boolean }[];
}): Promise<ActionResult<ProgressSnapshot>> {
  const me = await currentUser();
  if (!me) return { ok: false, message: GUEST };
  const parsed = quizSubmitSchema.safeParse({ seconds: 0, ...input });
  if (!parsed.success)
    return { ok: false, message: "That quiz result could not be saved." };

  // Calculate scores and correctness authoritatively from the canonical question bank
  let computedScore = 0;
  let verifiedAnswers: { questionId: string; chosen: number; correct: boolean }[] = [];

  if (parsed.data.answers && parsed.data.answers.length > 0) {
    verifiedAnswers = parsed.data.answers.map((ans) => {
      const q = getQuestion(ans.questionId);
      const isCorrect = q ? q.answer === ans.chosen : false;
      if (isCorrect) computedScore += 1;
      return {
        questionId: ans.questionId,
        chosen: ans.chosen,
        correct: isCorrect,
      };
    });
  } else {
    computedScore = Math.min(parsed.data.score, parsed.data.total);
  }

  const finalTotal = verifiedAnswers.length > 0 ? verifiedAnswers.length : parsed.data.total;
  const finalScore = verifiedAnswers.length > 0 ? computedScore : Math.min(computedScore, finalTotal);

  await recordQuiz({
    userId: me.id,
    scope: parsed.data.scope,
    targetId: parsed.data.targetId,
    score: finalScore,
    total: finalTotal,
    seconds: parsed.data.seconds,
    answers: verifiedAnswers,
  });
  await logActivity(
    me.id,
    `quiz-${parsed.data.scope}`,
    `${parsed.data.targetId} ${finalScore}/${finalTotal}`,
  );

  // Wrong answers on a lesson quiz become spaced-repetition cards. Module and
  // final exams reuse the lesson pools, so queueing those would double-file.
  if (parsed.data.scope === "lesson") {
    const missed = verifiedAnswers
      .map((answer, index) => ({ answer, index }))
      .filter((entry) => !entry.answer.correct)
      .map((entry) => entry.index);
    await queueMissedQuestions(me.id, parsed.data.targetId, missed);
  }

  await syncAchievements(me.id);
  revalidatePath("/dashboard");
  revalidatePath("/leaderboard");
  revalidatePath("/review");
  revalidatePath("/achievements");
  return { ok: true, data: await progressSnapshot(me.id) };
}

/* ------------------------------------------------------ review, notes, saves */

/** Grades one review card and reschedules it. */
export async function submitReview(
  lessonId: string,
  questionIndex: number,
  correct: boolean,
): Promise<ActionResult> {
  const me = await currentUser();
  if (!me) return { ok: false, message: GUEST };

  await gradeReview(me.id, lessonId, questionIndex, correct);
  await logActivity(me.id, "review", `${lessonId}#${questionIndex}`);
  await syncAchievements(me.id);
  revalidatePath("/review");
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function updateNote(
  lessonId: string,
  body: string,
): Promise<ActionResult> {
  const me = await currentUser();
  if (!me) return { ok: false, message: GUEST };
  if (body.length > 8000)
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

  const saved = await toggleBookmark(me.id, kind, targetId);
  revalidatePath("/saved");
  return { ok: true, data: { saved } };
}

export async function updateDailyGoal(goal: number): Promise<ActionResult> {
  const me = await currentUser();
  if (!me) return { ok: false, message: GUEST };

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
  if (!me) return;
  await logActivity(me.id, "playground");
  await syncAchievements(me.id);
}
