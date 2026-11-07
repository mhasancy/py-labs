import "server-only";
import { rawAll, rawGet, rawRun } from "@/db/client";
import { moduleForLesson } from "@/content";
import { seasonAt } from "@/lib/seasons";
import { XP_RULES, type ExerciseSubmissionResult } from "./contracts";

/**
 * Server-side XP service. Every award is one positive xp_ledger row with a
 * globally unique idempotency key (migration 0030). The ledger's apply trigger
 * is the only writer of user_learning_stats.xp, daily XP and the season boards,
 * so a replay or a concurrent double submit can never award twice.
 */

/** Returns the stored exercise completion state for a user. */
export async function getExerciseRecord(
  userId: number,
  exerciseId: string,
): Promise<{
  solved: boolean;
  solutionRevealed: boolean;
  xpAwarded: number;
  hintsUsed: number;
  code: string | null;
} | null> {
  const row = await rawGet<{
    status: string;
    xp_awarded: number;
    hints_used: number;
    code: string | null;
  }>(
    `SELECT status, xp_awarded, hints_used, code
     FROM user_exercise_records
     WHERE user_id = ? AND exercise_id = ?`,
    userId,
    exerciseId,
  );

  if (!row) return null;

  return {
    solved: row.status === "solved",
    solutionRevealed: row.status === "solution_revealed",
    xpAwarded: row.xp_awarded,
    hintsUsed: row.hints_used,
    code: row.code,
  };
}

/**
 * Records a hint reveal before its text is returned. Hints only ever increase,
 * so re-requesting an earlier hint costs nothing extra.
 */
export async function recordExerciseHintReveal(userId: number, exerciseId: string, hintsUsed: number): Promise<void> {
  await rawRun(
    `INSERT INTO user_exercise_records (user_id, exercise_id, status, xp_awarded, hints_used, created_at)
     VALUES (?, ?, 'hinted', 0, ?, ?)
     ON CONFLICT(user_id, exercise_id) DO UPDATE SET
       hints_used = MAX(user_exercise_records.hints_used, excluded.hints_used)
     WHERE user_exercise_records.status != 'solved'`,
    userId,
    exerciseId,
    hintsUsed,
    Date.now(),
  );
}

/** Records a solution reveal (0 XP for the exercise) before the solution is returned. */
export async function recordExerciseSolutionReveal(userId: number, exerciseId: string): Promise<void> {
  await rawRun(
    `INSERT INTO user_exercise_records (user_id, exercise_id, status, xp_awarded, hints_used, created_at)
     VALUES (?, ?, 'solution_revealed', 0, 0, ?)
     ON CONFLICT(user_id, exercise_id) DO UPDATE SET status = 'solution_revealed'
     WHERE user_exercise_records.status != 'solved'`,
    userId,
    exerciseId,
    Date.now(),
  );
}

/**
 * Records an exercise attempt. Lab tasks are self-reported practice and earn
 * no XP (browser output can be forged); reveals recorded by the server still
 * decide whether the attempt counts as solved.
 */
export async function recordExerciseAttempt(
  userId: number,
  params: {
    exerciseId: string;
    hintsUsed: number;
    solutionViewed: boolean;
    code: string;
    passed: boolean;
  },
): Promise<ExerciseSubmissionResult> {
  const existing = await getExerciseRecord(userId, params.exerciseId);
  const hintsUsed = Math.max(params.hintsUsed ?? 0, existing?.hintsUsed ?? 0);
  const solutionViewed = params.solutionViewed || Boolean(existing?.solutionRevealed);

  if (existing?.solved) {
    return { exerciseId: params.exerciseId, status: "solved", hintsUsed: existing.hintsUsed, alreadySolved: true };
  }

  const stamp = Date.now();
  if (solutionViewed) {
    await rawRun(
      `INSERT INTO user_exercise_records (user_id, exercise_id, status, xp_awarded, hints_used, code, created_at)
       VALUES (?, ?, 'solution_revealed', 0, ?, ?, ?)
       ON CONFLICT(user_id, exercise_id) DO UPDATE SET
         status = 'solution_revealed',
         hints_used = MAX(user_exercise_records.hints_used, excluded.hints_used),
         code = excluded.code
       WHERE user_exercise_records.status != 'solved'`,
      userId, params.exerciseId, hintsUsed, params.code, stamp,
    );
    return { exerciseId: params.exerciseId, status: "solution_revealed", hintsUsed, alreadySolved: false };
  }

  if (params.passed) {
    // The conditions re-check reveals inside the write: a solution revealed
    // concurrently after the read above keeps this attempt unsolved.
    const inserted = await rawRun(
      `INSERT INTO user_exercise_records (user_id, exercise_id, status, xp_awarded, hints_used, code, solved_at, created_at)
       VALUES (?, ?, 'solved', 0, ?, ?, ?, ?)
       ON CONFLICT(user_id, exercise_id) DO UPDATE SET
         status = 'solved',
         hints_used = excluded.hints_used,
         code = excluded.code,
         solved_at = excluded.solved_at
       WHERE user_exercise_records.status NOT IN ('solved', 'solution_revealed')
         AND user_exercise_records.hints_used <= excluded.hints_used`,
      userId, params.exerciseId, hintsUsed, params.code, stamp, stamp,
    );
    return { exerciseId: params.exerciseId, status: inserted > 0 ? "solved" : "unsolved", hintsUsed, alreadySolved: false };
  }

  return { exerciseId: params.exerciseId, status: "unsolved", hintsUsed, alreadySolved: false };
}

/**
 * Awards lesson completion XP once per learner and lesson. Call it after the
 * winning 0 to 1 completion write (markLessonViewed's conditional RETURNING).
 * Un-completing and completing again can win that write again, so the
 * idempotency key refuses a second award. Lessons completed before the ledger
 * have a 'lesson' or 'lesson_timer' row in the retired user_xp_events table;
 * their XP is already inside the learner's legacy ledger row.
 */
export async function recordLessonCompletionXp(
  userId: number,
  lessonId: string,
): Promise<{ awarded: boolean; xpAwarded: number }> {
  const courseId = moduleForLesson(lessonId)?.course;
  if (!courseId) return { awarded: false, xpAwarded: 0 };
  const stamp = Date.now();
  const inserted = await rawRun(
    `INSERT INTO xp_ledger(user_id,amount,source,target_id,course_id,season_id,idempotency_key,created_at)
     SELECT ?,?,'lesson',?,?,?,?,?
     WHERE EXISTS (SELECT 1 FROM lesson_progress WHERE user_id = ? AND lesson_id = ? AND completed = 1)
       AND NOT EXISTS (SELECT 1 FROM user_xp_events WHERE user_id = ? AND source IN ('lesson', 'lesson_timer') AND target_id = ?)
     ON CONFLICT(idempotency_key) DO NOTHING`,
    userId, XP_RULES.lesson, lessonId, courseId, seasonAt(stamp).id, `lesson:${userId}:${lessonId}`, stamp,
    userId, lessonId, userId, lessonId,
  );
  return inserted === 1 ? { awarded: true, xpAwarded: XP_RULES.lesson } : { awarded: false, xpAwarded: 0 };
}

export type XpEventRecord = {
  id: number;
  userId: number;
  amount: number;
  source: string;
  targetId: string | null;
  detail: string | null;
  createdAt: number;
};

/** Most recent ledger awards, newest first. */
export async function getUserXpEvents(userId: number, limit = 50): Promise<XpEventRecord[]> {
  try {
    return await rawAll<XpEventRecord>(
      `SELECT id, user_id AS userId, amount, source, target_id AS targetId, NULL AS detail, created_at AS createdAt
       FROM xp_ledger
       WHERE user_id = ?
       ORDER BY created_at DESC, id DESC
       LIMIT ?`,
      userId,
      limit,
    );
  } catch {
    return [];
  }
}

export async function getUserXpBreakdown(userId: number): Promise<Record<string, number>> {
  try {
    const rows = await rawAll<{ source: string; total: number }>(
      `SELECT source, SUM(amount) total
       FROM xp_ledger
       WHERE user_id = ?
       GROUP BY source`,
      userId,
    );
    const breakdown: Record<string, number> = {};
    for (const row of rows) {
      breakdown[row.source] = row.total;
    }
    return breakdown;
  } catch {
    return {};
  }
}
