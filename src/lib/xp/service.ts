import "server-only";
import { rawAll, rawGet, rawRun } from "@/db/client";
import type { ExerciseSubmissionResult } from "./contracts";

/**
 * Practice records and XP history reads.
 *
 * XP itself is written only by the ledger writer (src/lib/xp/ledger.ts) from
 * the award paths in XP_SEASONS_PLAN.md section 3: lesson completion, lesson
 * quizzes, module exams and course finals. Practice, notifications, names,
 * account actions and one-time visits earn no XP, so this module records
 * practice state only and reads XP history from `xp_ledger`.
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

/** Records a solution reveal before the solution is returned. */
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
 * Records a practice attempt. Browser output never proves mastery, so practice
 * earns no XP: this only stores the self-reported status and the latest code.
 * Hint and solution reveals recorded by the server count even when a client
 * omits them, and a viewed solution keeps the attempt out of "solved".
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
      userId,
      params.exerciseId,
      hintsUsed,
      params.code,
      stamp,
    );
    return { exerciseId: params.exerciseId, status: "solution_revealed", hintsUsed, alreadySolved: false };
  }

  if (params.passed) {
    // The condition re-checks the reveal inside the write: a solution revealed
    // concurrently after the read above keeps this attempt out of "solved".
    const inserted = await rawRun(
      `INSERT INTO user_exercise_records (user_id, exercise_id, status, xp_awarded, hints_used, code, solved_at, created_at)
       VALUES (?, ?, 'solved', 0, ?, ?, ?, ?)
       ON CONFLICT(user_id, exercise_id) DO UPDATE SET
         status = 'solved',
         hints_used = MAX(user_exercise_records.hints_used, excluded.hints_used),
         code = excluded.code,
         solved_at = excluded.solved_at
       WHERE user_exercise_records.status NOT IN ('solved', 'solution_revealed')`,
      userId,
      params.exerciseId,
      hintsUsed,
      params.code,
      stamp,
      stamp,
    );
    return { exerciseId: params.exerciseId, status: inserted > 0 ? "solved" : "unsolved", hintsUsed, alreadySolved: false };
  }

  return { exerciseId: params.exerciseId, status: "unsolved", hintsUsed, alreadySolved: false };
}

/** One ledger row, newest first, for the XP history list. */
export type XpEventRecord = {
  id: number;
  userId: number;
  amount: number;
  source: string;
  targetId: string | null;
  courseId: string | null;
  seasonId: string | null;
  createdAt: number;
};

export async function getUserXpEvents(userId: number, limit = 50): Promise<XpEventRecord[]> {
  return await rawAll<XpEventRecord>(
    `SELECT id, user_id AS userId, amount, source, target_id AS targetId, course_id AS courseId,
            season_id AS seasonId, created_at AS createdAt
     FROM xp_ledger
     WHERE user_id = ? AND amount > 0
     ORDER BY created_at DESC, id DESC
     LIMIT ?`,
    userId,
    Math.max(1, Math.min(limit, 200)),
  );
}

/** Lifetime XP per ledger source; sums to `user_learning_stats.xp`. */
export async function getUserXpBreakdown(userId: number): Promise<Record<string, number>> {
  const rows = await rawAll<{ source: string; total: number }>(
    `SELECT source, SUM(amount) AS total
     FROM xp_ledger
     WHERE user_id = ?
     GROUP BY source`,
    userId,
  );
  const breakdown: Record<string, number> = {};
  for (const row of rows) breakdown[row.source] = row.total;
  return breakdown;
}
