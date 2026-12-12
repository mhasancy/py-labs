import "server-only";
import { rawAll, rawGet, rawReadGet, rawRun } from "@/db/client";
import { REPLAY_WINDOW_DAYS, recentCoveredDay, replayStreak, shiftDay, type FreezeState } from "@/lib/streak";

const DAY_MS = 86_400_000;
const utcDay = (stamp: number): string => new Date(stamp).toISOString().slice(0, 10);

export type UserLearningTotals = {
  totalXp: number;
  completedLessons: number;
  /** Self-reported practice, not verified mastery. */
  completedExercises: number;
  completedQuizzes: number;
};

/** A compatibility view over canonical XP and incremental practice summaries. */
export async function getUserLearningTotals(userId: number): Promise<UserLearningTotals> {
  return await rawGet<UserLearningTotals>(
    `SELECT total_xp AS totalXp,completed_lessons AS completedLessons,
      completed_exercises AS completedExercises,completed_quizzes AS completedQuizzes
      FROM user_learning_totals WHERE user_id=?`, userId,
  ) ?? { totalXp: 0, completedLessons: 0, completedExercises: 0, completedQuizzes: 0 };
}

/** Primary summary for badge decisions; independent of activity-history length. */
export async function getPlaygroundRunCount(userId: number): Promise<number> {
  return (await rawGet<{ count: number }>(
    "SELECT playground_runs AS count FROM user_learning_stats WHERE user_id=?", userId,
  ))?.count ?? 0;
}

export async function getPracticeProgress(userId: number): Promise<Array<{ lessonId: string; passed: number; attempts: number }>> {
  return await rawAll(`SELECT lesson_id AS lessonId,completions>0 AS passed,attempts
    FROM learning_exercise_summary WHERE user_id=?`, userId);
}

/** UTC calendar days; a repeated attempt changes one row, not the read cost. */
export async function getActivityDayCounts(userId: number, days = 119, nowMs = Date.now()): Promise<Array<{ day: string; n: number }>> {
  const bounded = Math.min(366, Math.max(1, Math.trunc(Number.isFinite(days) ? days : 119)));
  return await rawAll(`SELECT day,lessons+exercises+quizzes AS n FROM user_daily_activity
    WHERE user_id=? AND day>=? AND day<=? ORDER BY day`, userId, utcDay(nowMs - (bounded - 1) * DAY_MS), utcDay(nowMs));
}

const DAILY_GOAL_SQL = `SELECT lessons+practice_completions+quizzes AS count
    FROM user_daily_activity WHERE user_id=? AND day=?`;

export async function getDailyGoalCount(userId: number, nowMs = Date.now()): Promise<number> {
  return (await rawGet<{ count: number }>(DAILY_GOAL_SQL, userId, utcDay(nowMs)))?.count ?? 0;
}

const ACTIVE_DAY = "lesson_views+lessons+exercises+quizzes>0";

/** Run of active days ending exactly on `day` (0 when that day had none); history only. */
async function historyRunThrough(userId: number, day: string): Promise<number> {
  const result = await rawGet<{ count: number }>(`WITH RECURSIVE consecutive(day,n) AS (
    SELECT day,1 FROM user_daily_activity WHERE user_id=? AND day=? AND ${ACTIVE_DAY}
    UNION ALL
    SELECT d.day,c.n+1 FROM consecutive c JOIN user_daily_activity d
      ON d.user_id=? AND d.day=date(c.day,'-1 day')
      WHERE d.lesson_views+d.lessons+d.exercises+d.quizzes>0
    ) SELECT COALESCE(MAX(n),0) AS count FROM consecutive`, userId, day, userId);
  return result?.count ?? 0;
}

function parseUsedDates(raw: string | null | undefined): string[] {
  try {
    const value: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(value) ? value.filter((day): day is string => typeof day === "string") : [];
  } catch {
    return [];
  }
}

export type StreakDetails = {
  streak: number;
  /** Streak freezes held now (0 to 2). */
  freezes: number;
  /** A day a freeze covered within the last week, or null. */
  coveredDay: string | null;
};

/**
 * The streak with streak freezes (WI-23). Primary: the first read of each UTC day
 * replays the complete days since the last one (src/lib/streak.ts) and saves the
 * result with one conditional write; later reads that day only read. Never scans
 * attempt history: the replay reads at most REPLAY_WINDOW_DAYS indexed day rows,
 * and a learner seen for the first time walks only their current run.
 */
export async function getStreakDetails(userId: number, nowMs = Date.now()): Promise<StreakDetails> {
  const today = utcDay(nowMs);
  const yesterday = shiftDay(today, -1);
  const row = await rawGet<{ available: number; usedDates: string; checkedDay: string; runDays: number }>(
    `SELECT available,used_dates AS usedDates,checked_day AS checkedDay,run_days AS runDays
      FROM streak_freezes WHERE user_id=?`, userId);
  const stale = !row || row.checkedDay < shiftDay(today, -REPLAY_WINDOW_DAYS);
  const state: FreezeState = stale
    ? { available: row?.available ?? 0, usedDates: parseUsedDates(row?.usedDates), checkedDay: yesterday, runDays: await historyRunThrough(userId, yesterday) }
    : { available: row.available, usedDates: parseUsedDates(row.usedDates), checkedDay: row.checkedDay, runDays: row.runDays };
  const from = state.checkedDay ?? yesterday;
  const days = await rawAll<{ day: string }>(`SELECT day FROM user_daily_activity
    WHERE user_id=? AND day>? AND day<=? AND ${ACTIVE_DAY}`, userId, from, today);
  const result = replayStreak(state, new Set(days.map((item) => item.day)), today);
  const next = result.state;
  if (!row) {
    // Nothing to remember for a learner with no run yet: no row, no write.
    if (result.streak > 0 || next.runDays > 0) {
      await rawRun(`INSERT INTO streak_freezes(user_id,available,used_dates,checked_day,run_days,updated_at)
        VALUES (?,?,?,?,?,?) ON CONFLICT(user_id) DO NOTHING`,
      userId, next.available, JSON.stringify(next.usedDates), next.checkedDay, next.runDays, nowMs);
    }
  } else if (result.changed || stale) {
    // Another request may have replayed the same days; the result is the same.
    await rawRun(`UPDATE streak_freezes SET available=?,used_dates=?,checked_day=?,run_days=?,updated_at=?
      WHERE user_id=? AND checked_day=?`,
    next.available, JSON.stringify(next.usedDates), next.checkedDay, next.runDays, nowMs, userId, row.checkedDay);
  }
  return { streak: result.streak, freezes: next.available, coveredDay: recentCoveredDay(next, today, result.streak) };
}

/** Consecutive active days ending today or yesterday; a day covered by a streak freeze counts. */
export async function getCurrentStreak(userId: number, nowMs = Date.now()): Promise<number> {
  return (await getStreakDetails(userId, nowMs)).streak;
}

/**
 * The streak and daily-goal counts for a display-only line (the lesson page's
 * "Day 4 of your streak"). The streak comes from getStreakDetails on primary,
 * because a day's first read may save the freeze replay (WI-23), so it matches
 * the dashboard; the goal count reads on the request's display session, which
 * after a write in the same request reads from primary.
 */
export async function readStreakAndGoalCount(userId: number, nowMs = Date.now()): Promise<{ streak: number; done: number }> {
  const [details, done] = await Promise.all([
    getStreakDetails(userId, nowMs),
    rawReadGet<{ count: number }>(DAILY_GOAL_SQL, userId, utcDay(nowMs)),
  ]);
  return { streak: details.streak, done: done?.count ?? 0 };
}

export type DailyActivityStats = {
  date: string; activeUsers: number; newUsers: number; completions: number;
  totalXp: number; files: number; lessons: number; quizzes: number;
  exercises: number; updatedAt: number;
};

export async function getDailyStats(days = 30): Promise<DailyActivityStats[]> {
  return await rawAll(`SELECT date,active_users AS activeUsers,new_users AS newUsers,
    completions,total_xp AS totalXp,files,lessons,quizzes,exercises,updated_at AS updatedAt
    FROM daily_activity_stats ORDER BY date DESC LIMIT ?`, Math.min(366, Math.max(1, Math.trunc(Number.isFinite(days) ? days : 30))));
}
