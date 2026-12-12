import "server-only";
import { rawAll, rawGet, rawReadGet } from "@/db/client";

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

const STREAK_SQL = `WITH RECURSIVE consecutive(day,n) AS (
    SELECT day,1 FROM user_daily_activity WHERE user_id=? AND day=(
      SELECT MAX(day) FROM user_daily_activity WHERE user_id=? AND day>=? AND day<=?
        AND lesson_views+lessons+exercises+quizzes>0)
    UNION ALL
    SELECT d.day,c.n+1 FROM consecutive c JOIN user_daily_activity d
      ON d.user_id=? AND d.day=date(c.day,'-1 day')
      WHERE d.lesson_views+d.lessons+d.exercises+d.quizzes>0
    ) SELECT COALESCE(MAX(n),0) AS count FROM consecutive`;
const streakParams = (userId: number, nowMs: number) => [userId, userId, utcDay(nowMs - DAY_MS), utcDay(nowMs), userId] as const;

/** Walk only the consecutive indexed day chain; never inspect attempt history. */
export async function getCurrentStreak(userId: number, nowMs = Date.now()): Promise<number> {
  return (await rawGet<{ count: number }>(STREAK_SQL, ...streakParams(userId, nowMs)))?.count ?? 0;
}

/**
 * The same streak and daily-goal counts on the request's display session, for
 * a display-only line (the lesson page's "Day 4 of your streak"). After a
 * write in the same request the session reads from primary, so the figures
 * include that write and match the dashboard. The streak query is wrapped in
 * a plain SELECT because display handles accept SELECT statements only.
 */
export async function readStreakAndGoalCount(userId: number, nowMs = Date.now()): Promise<{ streak: number; done: number }> {
  const [streak, done] = await Promise.all([
    rawReadGet<{ count: number }>(`SELECT count FROM (${STREAK_SQL})`, ...streakParams(userId, nowMs)),
    rawReadGet<{ count: number }>(DAILY_GOAL_SQL, userId, utcDay(nowMs)),
  ]);
  return { streak: streak?.count ?? 0, done: done?.count ?? 0 };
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
