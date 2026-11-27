import "server-only";
import { z } from "zod";
import { rawAll, rawBatch, rawGet, rawRun } from "@/db/client";
import {
  EXERCISE_BASE_XP,
  MAX_TIMER_ACTIVE_SECONDS,
  TIMER_KEYS,
  XP_VALUES,
  calculateExerciseAvailableXp,
  lessonCompletionXp,
  validateNameMeaningfulness,
  type ExerciseDifficulty,
  type ExerciseSubmissionResult,
  type OneTimeRewardKey,
  type TimerKey,
} from "./contracts";
import { timerRequiredSeconds } from "./study-time";

/**
 * Central Server-Side XP, Timer and Completion Service.
 * Ensures strict atomicity, single-source of truth in user_learning_stats,
 * permanent idempotency, and anti-abuse validation across all features.
 */

/** Records an auditable XP change and triggers transactional update to user_learning_stats and daily activity. */
export async function recordXpEvent(
  userId: number,
  params: {
    amount: number;
    source: string;
    targetId?: string | null;
    detail?: string | null;
  },
): Promise<number> {
  const stamp = Date.now();
  await rawRun(
    `INSERT INTO user_xp_events (user_id, amount, source, target_id, detail, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    userId,
    params.amount,
    params.source,
    params.targetId ?? null,
    params.detail ?? null,
    stamp,
  );
  return params.amount;
}

/** Atomically claims a permanent one-time reward (e.g. first bookmark, first note, first playground visit). */
export async function awardOneTimeReward(
  userId: number,
  rewardKey: OneTimeRewardKey,
  amount: number = XP_VALUES.ONE_TIME_REWARD,
  detail?: string,
): Promise<{ awarded: boolean; xpAwarded: number }> {
  const stamp = Date.now();
  // Attempt atomic insert into user_one_time_rewards
  const inserted = await rawRun(
    `INSERT INTO user_one_time_rewards (user_id, reward_key, xp_awarded, created_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(user_id, reward_key) DO NOTHING`,
    userId,
    rewardKey,
    amount,
    stamp,
  );

  if (inserted === 1) {
    await recordXpEvent(userId, {
      amount,
      source: "one_time",
      targetId: rewardKey,
      detail: detail ?? `One-time reward: ${rewardKey}`,
    });
    return { awarded: true, xpAwarded: amount };
  }

  return { awarded: false, xpAwarded: 0 };
}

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
 * Records an exercise attempt, calculating hardness XP, hint decrements, and
 * solution penalties server-side. Reveals recorded by the server count even
 * when a client omits them.
 */
export async function recordExerciseAttempt(
  userId: number,
  params: {
    exerciseId: string;
    hintsUsed: number;
    solutionViewed: boolean;
    code: string;
    passed: boolean;
    difficulty?: ExerciseDifficulty;
    /** An admin turned the timer off for this work: it is recorded but earns 0 XP. */
    noXp?: boolean;
  },
): Promise<ExerciseSubmissionResult> {
  const existing = await getExerciseRecord(userId, params.exerciseId);
  const difficulty = params.difficulty ?? "medium";
  const startingXp = EXERCISE_BASE_XP[difficulty] ?? 15;
  const hintsUsed = Math.max(params.hintsUsed ?? 0, existing?.hintsUsed ?? 0);
  const solutionViewed = params.solutionViewed || Boolean(existing?.solutionRevealed);
  const availableXp = params.noXp ? 0 : calculateExerciseAvailableXp(startingXp, hintsUsed, solutionViewed);

  // If already solved, return immutable achieved state
  if (existing?.solved) {
    return {
      exerciseId: params.exerciseId,
      status: "solved",
      xpAwarded: existing.xpAwarded,
      availableXp: existing.xpAwarded,
      hintsUsed: existing.hintsUsed,
      alreadySolved: true,
    };
  }

  const stamp = Date.now();

  // If solution was viewed, mark as solution_revealed with 0 XP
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

    return {
      exerciseId: params.exerciseId,
      status: "solution_revealed",
      xpAwarded: 0,
      availableXp: 0,
      hintsUsed,
      alreadySolved: false,
    };
  }

  // If genuinely passed and solution was never viewed
  if (params.passed) {
    const xpToAward = availableXp;

    // The conditions re-check reveals inside the write: a solution or extra hint
    // revealed concurrently after the read above forfeits this award.
    const inserted = await rawRun(
      `INSERT INTO user_exercise_records (user_id, exercise_id, status, xp_awarded, hints_used, code, solved_at, created_at)
       VALUES (?, ?, 'solved', ?, ?, ?, ?, ?)
       ON CONFLICT(user_id, exercise_id) DO UPDATE SET
         status = 'solved',
         xp_awarded = excluded.xp_awarded,
         hints_used = excluded.hints_used,
         code = excluded.code,
         solved_at = excluded.solved_at
       WHERE user_exercise_records.status NOT IN ('solved', 'solution_revealed')
         AND user_exercise_records.hints_used <= excluded.hints_used`,
      userId,
      params.exerciseId,
      xpToAward,
      hintsUsed,
      params.code,
      stamp,
      stamp,
    );
    const xpAwarded = inserted > 0 ? xpToAward : 0;

    if (xpAwarded > 0) {
      await recordXpEvent(userId, {
        amount: xpAwarded,
        source: "exercise",
        targetId: params.exerciseId,
        detail: `Solved exercise (${difficulty}, ${hintsUsed} hints used)`,
      });
    }

    return {
      exerciseId: params.exerciseId,
      status: inserted > 0 ? "solved" : "unsolved",
      xpAwarded,
      availableXp: xpAwarded,
      hintsUsed,
      alreadySolved: false,
    };
  }

  return {
    exerciseId: params.exerciseId,
    status: "unsolved",
    xpAwarded: 0,
    availableXp,
    hintsUsed,
    alreadySolved: false,
  };
}

export async function hasCompletedWorkedExample(userId: number, lessonId: string): Promise<boolean> {
  const row = await rawGet<{ count: number }>(
    `SELECT COUNT(*) as count FROM user_worked_example_records WHERE user_id = ? AND lesson_id = ?`,
    userId,
    lessonId,
  );
  return (row?.count ?? 0) > 0;
}

/** Records a worked example run: +1 XP for running example code producing clean output. */
export async function recordWorkedExampleRun(
  userId: number,
  params: {
    lessonId: string;
    originalCode: string;
    currentCode: string;
    output: string;
    starterOutput?: string;
    expectedOutput?: string;
  },
): Promise<{ awarded: boolean; xpAwarded: number }> {
  // Must not have failed with runtime/syntax error
  if (params.output.includes("Traceback (most recent call last):") || params.output.includes("SyntaxError:")) {
    return { awarded: false, xpAwarded: 0 };
  }

  const stamp = Date.now();
  const inserted = await rawRun(
    `INSERT INTO user_worked_example_records (user_id, lesson_id, xp_awarded, created_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(user_id, lesson_id) DO NOTHING`,
    userId,
    params.lessonId,
    XP_VALUES.WORKED_EXAMPLE,
    stamp,
  );

  if (inserted === 1) {
    await recordXpEvent(userId, {
      amount: XP_VALUES.WORKED_EXAMPLE,
      source: "worked_example",
      targetId: params.lessonId,
      detail: "Worked example run completed",
    });
    return { awarded: true, xpAwarded: XP_VALUES.WORKED_EXAMPLE };
  }

  return { awarded: false, xpAwarded: 0 };
}

/**
 * Awards lesson completion XP (+5 for lessons, +10 for projects) for a just-completed
 * transition. The caller must only invoke this after winning the atomic 0→1
 * completion write (markLessonViewed's conditional RETURNING); reading the flag
 * here would always observe the already-written 1 and deny every award.
 *
 * The award is paid once per learner and lesson. Un-completing a lesson and
 * completing it again wins the 0→1 write a second time, so one conditional
 * insert refuses a second `lesson_timer` event for the same lesson.
 */
export async function recordLessonCompletionXp(
  userId: number,
  lessonId: string,
  xpAward?: number,
): Promise<{ awarded: boolean; xpAwarded: number }> {
  const xpAmount = Math.max(1, xpAward ?? lessonCompletionXp(lessonId));
  const isProject = lessonId.startsWith("project-");
  const inserted = await rawRun(
    `INSERT INTO user_xp_events (user_id, amount, source, target_id, detail, created_at)
     SELECT ?, ?, 'lesson_timer', ?, ?, ?
     WHERE NOT EXISTS (
       SELECT 1 FROM user_xp_events WHERE user_id = ? AND source = 'lesson_timer' AND target_id = ?
     )`,
    userId,
    xpAmount,
    lessonId,
    isProject ? "Project completed" : "Lesson completed",
    Date.now(),
    userId,
    lessonId,
  );

  return inserted === 1 ? { awarded: true, xpAwarded: xpAmount } : { awarded: false, xpAwarded: 0 };
}

// Accepting any other key would mint fresh leaderboard XP per invented key.
const timerCompletionSchema = z.object({
  timerKey: z.enum(TIMER_KEYS),
  activeSeconds: z.number().int().min(0).max(MAX_TIMER_ACTIVE_SECONDS),
});

/** Awards Cheat Sheet or Docs timer XP (+5 or +15) once per user upon reaching required active time. */
export async function recordTimerCompletion(
  userId: number,
  timerKey: TimerKey,
  activeSeconds: number,
): Promise<{ awarded: boolean; xpAwarded: number }> {
  // The award path does not trust its caller to have validated the input.
  if (!timerCompletionSchema.safeParse({ timerKey, activeSeconds }).success) {
    return { awarded: false, xpAwarded: 0 };
  }
  const requiredSeconds = timerRequiredSeconds(timerKey);
  const xpAmount = timerKey === "cheatsheet" ? XP_VALUES.CHEAT_SHEET_TIMER : XP_VALUES.DOCS_TIMER;

  if (activeSeconds < requiredSeconds) {
    return { awarded: false, xpAwarded: 0 };
  }

  const stamp = Date.now();
  const inserted = await rawRun(
    `INSERT INTO user_timer_records (user_id, timer_key, active_seconds, completed, xp_awarded, completed_at, updated_at)
     VALUES (?, ?, ?, 1, ?, ?, ?)
     ON CONFLICT(user_id, timer_key) DO NOTHING`,
    userId,
    timerKey,
    activeSeconds,
    xpAmount,
    stamp,
    stamp,
  );

  if (inserted === 1) {
    await recordXpEvent(userId, {
      amount: xpAmount,
      source: `${timerKey}_timer`,
      targetId: timerKey,
      detail: `${timerKey === "cheatsheet" ? "Cheat Sheet" : "Docs"} active timer completed`,
    });
    return { awarded: true, xpAwarded: xpAmount };
  }

  return { awarded: false, xpAwarded: 0 };
}

/** Awards +2 XP for viewing/reading a notification (one-time per notification). */
export async function recordNotificationView(
  userId: number,
  notificationId: number,
): Promise<{ awarded: boolean; xpAwarded: number }> {
  const stamp = Date.now();
  const inserted = await rawRun(
    `INSERT INTO user_notification_xp (user_id, notification_id, xp_awarded, created_at)
     VALUES (?, ?, 2, ?)
     ON CONFLICT(user_id, notification_id) DO NOTHING`,
    userId,
    notificationId,
    stamp,
  );

  if (inserted === 1) {
    await recordXpEvent(userId, {
      amount: XP_VALUES.NOTIFICATION_VIEW,
      source: "notification",
      targetId: String(notificationId),
      detail: `Viewed notification #${notificationId}`,
    });
    return { awarded: true, xpAwarded: XP_VALUES.NOTIFICATION_VIEW };
  }

  return { awarded: false, xpAwarded: 0 };
}

/** Handles name change reward (+20 XP), warning, and penalties (-20 immediate, -5/day ongoing). */
export async function checkAndApplyNameChange(
  userId: number,
  params: {
    name: string;
    forceProceed?: boolean;
  },
): Promise<{
  ok: boolean;
  meaningful: boolean;
  requiresConfirmation?: boolean;
  xpDelta: number;
  message?: string;
}> {
  const validation = validateNameMeaningfulness(params.name);
  if (!validation.valid && validation.isForbidden) {
    return {
      ok: false,
      meaningful: false,
      requiresConfirmation: false,
      xpDelta: 0,
      message: validation.reason ?? "Names cannot contain dictionary words, keyboard patterns, or numbers.",
    };
  }
  const meaningful = validation.valid;
  const stamp = Date.now();

  // If user sets a meaningful name
  if (meaningful) {
    // Grant +20 XP once per account (anti-farming protection). The claim and
    // the state change are one conditional upsert: it only changes a row whose
    // reward is still unclaimed, so of two concurrent saves exactly one sees a
    // change and records the XP.
    const claimed = await rawRun(
      `INSERT INTO user_name_penalties (user_id, is_meaningful, meaningful_reward_granted, penalty_applied, non_meaningful_since, last_penalized_day, created_at, updated_at)
       VALUES (?, 1, 1, 0, NULL, NULL, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         is_meaningful = 1,
         meaningful_reward_granted = 1,
         penalty_applied = 0,
         non_meaningful_since = NULL,
         updated_at = excluded.updated_at
       WHERE user_name_penalties.meaningful_reward_granted = 0`,
      userId,
      stamp,
      stamp,
    );
    if (claimed === 1) {
      await recordXpEvent(userId, {
        amount: XP_VALUES.MEANINGFUL_NAME_REWARD,
        source: "name_reward",
        detail: "Set a meaningful first and second name",
      });
      return { ok: true, meaningful: true, xpDelta: XP_VALUES.MEANINGFUL_NAME_REWARD };
    }

    // Already rewarded: record the meaningful state only.
    await rawRun(
      `INSERT INTO user_name_penalties (user_id, is_meaningful, meaningful_reward_granted, penalty_applied, non_meaningful_since, last_penalized_day, created_at, updated_at)
       VALUES (?, 1, 1, 0, NULL, NULL, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         is_meaningful = 1,
         meaningful_reward_granted = 1,
         penalty_applied = 0,
         non_meaningful_since = NULL,
         updated_at = excluded.updated_at`,
      userId,
      stamp,
      stamp,
    );

    return { ok: true, meaningful: true, xpDelta: 0 };
  }

  // Non-meaningful name: require confirmation unless explicitly forced
  if (!params.forceProceed) {
    return {
      ok: false,
      meaningful: false,
      requiresConfirmation: true,
      xpDelta: 0,
      message:
        "Changing to a non-meaningful name will deduct 20 XP immediately, plus an ongoing -5 XP per day penalty until a meaningful name is set.",
    };
  }

  // User confirmed non-meaningful name: apply immediate -20 XP penalty
  const penalty = XP_VALUES.NON_MEANINGFUL_NAME_PENALTY;
  await recordXpEvent(userId, {
    amount: penalty,
    source: "name_penalty",
    detail: "Non-meaningful name penalty applied",
  });

  const todayStr = new Date(stamp).toISOString().slice(0, 10);
  await rawRun(
    `INSERT INTO user_name_penalties (user_id, is_meaningful, meaningful_reward_granted, penalty_applied, non_meaningful_since, last_penalized_day, created_at, updated_at)
     VALUES (?, 0, 0, 1, ?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET
       is_meaningful = 0,
       penalty_applied = 1,
       non_meaningful_since = excluded.non_meaningful_since,
       last_penalized_day = excluded.last_penalized_day,
       updated_at = excluded.updated_at`,
    userId,
    stamp,
    todayStr,
    stamp,
    stamp,
  );

  return { ok: true, meaningful: false, xpDelta: penalty };
}

const NAME_PENALTY_PENDING = `FROM user_name_penalties p JOIN users u ON u.id = p.user_id
  WHERE u.active = 1 AND p.is_meaningful = 0 AND p.non_meaningful_since IS NOT NULL
    AND (p.last_penalized_day IS NULL OR p.last_penalized_day < ?)
  ORDER BY p.user_id LIMIT ?`;

/**
 * Applies the ongoing -5 XP/day penalty to active accounts that kept a
 * non-meaningful name, at most once per account per UTC day. The day of the
 * name change is already covered by the immediate -20 penalty, so the first
 * daily deduction lands on the next UTC day. Deductions and the day claim are
 * one atomic batch over the same bounded set, so an overlapping or retried run
 * finds nothing left to charge. Runs from hourly maintenance; returns the
 * number of accounts penalized.
 */
export async function applyDailyNamePenalties(now = Date.now(), limit = 500): Promise<number> {
  const day = new Date(now).toISOString().slice(0, 10);
  const [penalized] = await rawBatch([
    {
      sql: `INSERT INTO user_xp_events (user_id, amount, source, target_id, detail, created_at)
            SELECT p.user_id, ?, 'name_daily_penalty', ?, ?, ? ${NAME_PENALTY_PENDING}`,
      params: [XP_VALUES.DAILY_NAME_PENALTY, day, `Ongoing non-meaningful name penalty (${day})`, now, day, limit],
    },
    {
      sql: `UPDATE user_name_penalties SET last_penalized_day = ?, updated_at = ?
            WHERE user_id IN (SELECT p.user_id ${NAME_PENALTY_PENDING})`,
      params: [day, now, day, limit],
    },
  ]);
  return penalized.changes;
}

/** Validates whether user is allowed to run active timers (checking 2+ concurrent sessions). */
export async function checkTimerSessionEligibility(userId: number): Promise<{
  eligible: boolean;
  reason?: "multi_device" | "unauthorized";
  activeSessions: number;
}> {
  const now = Date.now();
  const row = await rawGet<{ count: number }>(
    `SELECT COUNT(*) AS count FROM sessions WHERE user_id = ? AND expires_at > ?`,
    userId,
    now,
  );

  const activeSessions = row?.count ?? 0;
  if (activeSessions >= 2) {
    return { eligible: false, reason: "multi_device", activeSessions };
  }

  return { eligible: true, activeSessions };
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

export async function getUserXpEvents(userId: number, limit = 50): Promise<XpEventRecord[]> {
  try {
    return await rawAll<XpEventRecord>(
      `SELECT id, user_id as userId, amount, source, target_id as targetId, detail, created_at as createdAt
       FROM user_xp_events
       WHERE user_id = ?
       ORDER BY created_at DESC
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
      `SELECT source, SUM(amount) as total
       FROM user_xp_events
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
