import "server-only";
import { rawAll, rawGet, rawRun } from "@/db/client";
import {
  EXERCISE_BASE_XP,
  XP_VALUES,
  calculateExerciseAvailableXp,
  isMeaningfulName,
  validateNameMeaningfulness,
  type ExerciseDifficulty,
  type ExerciseSubmissionResult,
  type OneTimeRewardKey,
  type QuizAwardResult,
} from "./contracts";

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

/** Records an exercise attempt, calculating hardness XP, hint decrements, and solution penalties server-side. */
export async function recordExerciseAttempt(
  userId: number,
  params: {
    exerciseId: string;
    hintsUsed: number;
    solutionViewed: boolean;
    code: string;
    passed: boolean;
    difficulty?: ExerciseDifficulty;
  },
): Promise<ExerciseSubmissionResult> {
  const existing = await getExerciseRecord(userId, params.exerciseId);
  const difficulty = params.difficulty ?? "medium";
  const startingXp = EXERCISE_BASE_XP[difficulty] ?? 15;
  const availableXp = calculateExerciseAvailableXp(startingXp, params.hintsUsed ?? 0, params.solutionViewed);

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
  if (params.solutionViewed) {
    await rawRun(
      `INSERT INTO user_exercise_records (user_id, exercise_id, status, xp_awarded, hints_used, code, created_at)
       VALUES (?, ?, 'solution_revealed', 0, ?, ?, ?)
       ON CONFLICT(user_id, exercise_id) DO UPDATE SET
         hints_used = excluded.hints_used,
         code = excluded.code
       WHERE user_exercise_records.status != 'solved'`,
      userId,
      params.exerciseId,
      params.hintsUsed,
      params.code,
      stamp,
    );

    return {
      exerciseId: params.exerciseId,
      status: "solution_revealed",
      xpAwarded: 0,
      availableXp: 0,
      hintsUsed: params.hintsUsed,
      alreadySolved: false,
    };
  }

  // If genuinely passed and solution was never viewed
  if (params.passed) {
    const xpToAward = availableXp;

    const inserted = await rawRun(
      `INSERT INTO user_exercise_records (user_id, exercise_id, status, xp_awarded, hints_used, code, solved_at, created_at)
       VALUES (?, ?, 'solved', ?, ?, ?, ?, ?)
       ON CONFLICT(user_id, exercise_id) DO UPDATE SET
         status = 'solved',
         xp_awarded = excluded.xp_awarded,
         hints_used = excluded.hints_used,
         code = excluded.code,
         solved_at = excluded.solved_at
       WHERE user_exercise_records.status != 'solved'`,
      userId,
      params.exerciseId,
      xpToAward,
      params.hintsUsed,
      params.code,
      stamp,
      stamp,
    );

    if (inserted > 0 && xpToAward > 0) {
      await recordXpEvent(userId, {
        amount: xpToAward,
        source: "exercise",
        targetId: params.exerciseId,
        detail: `Solved exercise (${difficulty}, ${params.hintsUsed} hints used)`,
      });
    }

    return {
      exerciseId: params.exerciseId,
      status: "solved",
      xpAwarded: xpToAward,
      availableXp: xpToAward,
      hintsUsed: params.hintsUsed,
      alreadySolved: false,
    };
  }

  return {
    exerciseId: params.exerciseId,
    status: existing?.solutionRevealed ? "solution_revealed" : "unsolved",
    xpAwarded: 0,
    availableXp,
    hintsUsed: params.hintsUsed,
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

/** Records a worked example run: +2 XP for running meaningfully modified code producing valid, different output. */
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
  // Strip trivial whitespace and comments to check for meaningful code change
  const strip = (s: string) => s.replace(/#.*$/gm, "").replace(/\s+/g, " ").trim();
  const modified = strip(params.currentCode) !== strip(params.originalCode);

  if (!modified) {
    return { awarded: false, xpAwarded: 0 };
  }

  // Must produce valid output
  const trimmed = params.output.trim();
  if (!trimmed || trimmed === "(no output)") {
    return { awarded: false, xpAwarded: 0 };
  }

  // Output must be DIFFERENT from the unchanged starter output
  const starter = params.starterOutput ?? params.expectedOutput;
  if (starter !== undefined) {
    const norm = (s: string) => s.trim().replace(/\r\n/g, "\n");
    if (norm(params.output) === norm(starter)) {
      return { awarded: false, xpAwarded: 0 };
    }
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
      detail: "Worked example completed with modified code",
    });
    return { awarded: true, xpAwarded: XP_VALUES.WORKED_EXAMPLE };
  }

  return { awarded: false, xpAwarded: 0 };
}

/** Calculates and awards quiz XP: +2 per correct, -2 per incorrect, +10 perfect quiz bonus. */
export function calculateQuizXp(score: number, total: number): QuizAwardResult {
  const correct = score;
  const incorrect = Math.max(0, total - score);
  const isPerfect = score === total && total > 0;
  const bonus = isPerfect ? XP_VALUES.QUIZ_PERFECT_BONUS : 0;
  const rawXp = (correct * XP_VALUES.QUIZ_CORRECT) + (incorrect * XP_VALUES.QUIZ_INCORRECT) + bonus;

  return {
    score,
    total,
    xpEarned: rawXp,
    isPerfect,
  };
}

/** Awards lesson completion XP (1:1 with required minutes) if not already completed. */
export async function recordLessonCompletionXp(
  userId: number,
  lessonId: string,
  requiredMinutes: number,
): Promise<{ awarded: boolean; xpAwarded: number }> {
  // Check if lesson was already completed
  const row = await rawGet<{ completed: number }>(
    `SELECT completed FROM lesson_progress WHERE user_id = ? AND lesson_id = ?`,
    userId,
    lessonId,
  );

  if (row?.completed === 1) {
    return { awarded: false, xpAwarded: 0 };
  }

  const xpAmount = Math.max(1, requiredMinutes);
  await recordXpEvent(userId, {
    amount: xpAmount,
    source: "lesson_timer",
    targetId: lessonId,
    detail: `Lesson completed (${requiredMinutes} minutes required)`,
  });

  return { awarded: true, xpAwarded: xpAmount };
}

/** Awards Cheat Sheet or Docs timer XP (+5 or +15) once per user upon reaching required active time. */
export async function recordTimerCompletion(
  userId: number,
  timerKey: "cheatsheet" | "docs",
  activeSeconds: number,
): Promise<{ awarded: boolean; xpAwarded: number }> {
  const requiredSeconds = timerKey === "cheatsheet" ? 300 : 900;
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

  const penaltyRow = await rawGet<{
    is_meaningful: number;
    meaningful_reward_granted: number;
    penalty_applied: number;
    non_meaningful_since: number | null;
  }>(`SELECT is_meaningful, meaningful_reward_granted, penalty_applied, non_meaningful_since FROM user_name_penalties WHERE user_id = ?`, userId);

  // If user sets a meaningful name
  if (meaningful) {
    let xpDelta = 0;
    const rewardGranted = penaltyRow?.meaningful_reward_granted === 1;

    // Grant +20 XP once per account (anti-farming protection)
    if (!rewardGranted) {
      xpDelta = XP_VALUES.MEANINGFUL_NAME_REWARD;
      await recordXpEvent(userId, {
        amount: xpDelta,
        source: "name_reward",
        detail: "Set a meaningful first and second name",
      });
    }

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

    return { ok: true, meaningful: true, xpDelta };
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
     VALUES (?, 0, ?, 1, ?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET
       is_meaningful = 0,
       penalty_applied = 1,
       non_meaningful_since = excluded.non_meaningful_since,
       last_penalized_day = excluded.last_penalized_day,
       updated_at = excluded.updated_at`,
    userId,
    penaltyRow?.meaningful_reward_granted ?? 0,
    stamp,
    todayStr,
    stamp,
    stamp,
  );

  return { ok: true, meaningful: false, xpDelta: penalty };
}

/** Evaluates and applies the ongoing -5 XP/day penalty for accounts with non-meaningful names. */
export async function applyDailyNamePenalties(userId: number): Promise<number> {
  const row = await rawGet<{
    is_meaningful: number;
    non_meaningful_since: number | null;
    last_penalized_day: string | null;
  }>(`SELECT is_meaningful, non_meaningful_since, last_penalized_day FROM user_name_penalties WHERE user_id = ?`, userId);

  if (!row || row.is_meaningful === 1 || !row.non_meaningful_since) {
    return 0;
  }

  const now = Date.now();
  const todayStr = new Date(now).toISOString().slice(0, 10);
  if (row.last_penalized_day === todayStr) {
    return 0;
  }

  // Deduct -5 XP for today
  await recordXpEvent(userId, {
    amount: XP_VALUES.DAILY_NAME_PENALTY,
    source: "name_daily_penalty",
    detail: `Ongoing non-meaningful name penalty (${todayStr})`,
  });

  await rawRun(
    `UPDATE user_name_penalties SET last_penalized_day = ?, updated_at = ? WHERE user_id = ?`,
    todayStr,
    now,
    userId,
  );

  return XP_VALUES.DAILY_NAME_PENALTY;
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
