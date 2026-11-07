/** Server-only analytics data access. See docs/ARCHITECTURE.md for consistency boundaries. */
import "server-only";
import { cache } from "react";
import { getDb, rawAll, rawGet, rawReadAll, rawReadGet } from "@/db/client";
import { getUserLearningTotals, getPracticeProgress, getCurrentStreak, getDailyGoalCount, getActivityDayCounts, getPlaygroundRunCount } from "@/db/summary-queries";
import { lessonProgress } from "@/db/schema";
import { LESSON_ALIASES } from "@/content/lesson-aliases";
import type { ProgressSnapshot, LeaderboardRow } from "@/lib/scoring";
import { eq } from "drizzle-orm";
import { DAY } from "./shared";
import { getUserById } from "./users";
import { seasonAt } from "@/lib/seasons";

const xpForUserCached = cache(async (userId: number): Promise<number> => {
  return (await getUserLearningTotals(userId)).totalXp;
});

/** Canonical server-awarded XP from the transactional summary (cached per request). */
export async function xpForUser(userId: number): Promise<number> {
  return xpForUserCached(userId);
}

const progressSnapshotCached = cache(
  async (userId: number): Promise<ProgressSnapshot> => {
    // Independent per-user reads issued together; merging below is
    // synchronous and order-preserving, so the snapshot is identical.
    const [lessonRows, practiceRows, exerciseRecords, quizBestRows, xp, streak] =
      await Promise.all([
        (await getDb())
          .select()
          .from(lessonProgress)
          .where(eq(lessonProgress.userId, userId))
          .all(),
        getPracticeProgress(userId),
        rawAll<{
          exercise_id: string;
          status: string;
          xp_awarded: number;
        }>(
          `SELECT exercise_id, status, xp_awarded FROM user_exercise_records WHERE user_id = ?`,
          userId,
        ).catch((): {
          exercise_id: string;
          status: string;
          xp_awarded: number;
        }[] => []),
        rawAll(
          `SELECT scope,target_id AS targetId,best_score AS best,total,attempts
           FROM learning_quiz_best WHERE user_id=?`,
          userId,
        ) as Promise<
          {
            scope: string;
            targetId: string;
            best: number;
            total: number;
            attempts: number;
          }[]
        >,
        xpForUser(userId),
        streakForUser(userId),
      ]);

    const lessons: ProgressSnapshot["lessons"] = {};
    for (const row of lessonRows) {
      lessons[row.lessonId] = {
        completed: row.completed === 1,
        viewedAt: row.viewedAt,
      };
    }

    // A completed hidden lesson counts for the lesson it was merged into.
    for (const [survivor, hidden] of Object.entries(LESSON_ALIASES)) {
      const viaAlias = hidden.map((id) => lessons[id]).find((entry) => entry?.completed);
      if (viaAlias && !lessons[survivor]?.completed) {
        lessons[survivor] = { completed: true, viewedAt: Math.max(lessons[survivor]?.viewedAt ?? 0, viaAlias.viewedAt) };
      }
    }

    const exercises: ProgressSnapshot["exercises"] = {};
    for (const row of practiceRows) {
      exercises[row.lessonId] = {
        passed: row.passed === 1,
        attempts: row.attempts,
      };
    }

    for (const rec of exerciseRecords) {
      // A hint reveal alone is not an attempt.
      if (rec.status === "hinted") continue;
      if (exercises[rec.exercise_id]) {
        exercises[rec.exercise_id].passed = rec.status === "solved" || exercises[rec.exercise_id].passed;
        exercises[rec.exercise_id].xpEarned = rec.xp_awarded;
        exercises[rec.exercise_id].status = rec.status;
      } else {
        exercises[rec.exercise_id] = {
          passed: rec.status === "solved",
          attempts: 1,
          xpEarned: rec.xp_awarded,
          status: rec.status,
        };
      }
    }

    const quizzes: ProgressSnapshot["quizzes"] = {};
    for (const row of quizBestRows) {
      quizzes[`${row.scope}:${row.targetId}`] = {
        best: row.best,
        total: row.total,
        attempts: row.attempts,
      };
    }

    return {
      lessons,
      exercises,
      quizzes,
      xp,
      rank: null,
      streak,
    };
  },
);

export async function progressSnapshot(userId: number): Promise<ProgressSnapshot> {
  return progressSnapshotCached(userId);
}

export type RecentQuizAttempt = {
  id: number;
  scope: "lesson" | "module" | "final";
  targetId: string;
  score: number;
  total: number;
  createdAt: number;
};

export async function recentQuizAttempts(
  userId: number,
  limit = 10,
): Promise<RecentQuizAttempt[]> {
  return rawReadAll<RecentQuizAttempt>(
    `SELECT id, scope, target_id AS targetId, score, total,
            created_at AS createdAt
     FROM quiz_attempts WHERE user_id = ? AND verified=1
     ORDER BY created_at DESC LIMIT ?`,
    userId,
    Math.min(100, Math.max(1, Math.trunc(limit))),
  );
}

export async function latestLessonCompletionAt(
  userId: number,
): Promise<number | null> {
  const row = await rawReadGet<{ completedAt: number | null }>(
    `SELECT MAX(completed_at) AS completedAt
     FROM lesson_progress WHERE user_id = ? AND completed = 1`,
    userId,
  );
  return row?.completedAt ?? null;
}

export async function playgroundRunsCount(userId: number): Promise<number> {
  return await getPlaygroundRunCount(userId);
}

const streakForUserCached = cache(async (userId: number): Promise<number> => getCurrentStreak(userId));

/** Consecutive days (ending today or yesterday) with any recorded activity (cached per request). */
export async function streakForUser(userId: number): Promise<number> {
  return streakForUserCached(userId);
}

/** Transactionally maintained summaries remove request-time history scans. */
const LEADERBOARD_SQL = `SELECT s.user_id AS userId, s.name, s.lessons_completed AS lessonsCompleted,
 s.exercises_passed AS exercisesPassed, s.quiz_points AS quizPoints, s.quizzes_taken AS quizzesTaken,
 CASE WHEN s.answered>0 THEN CAST(ROUND(100.0*s.quiz_points/s.answered) AS INTEGER) ELSE 0 END AS accuracy, s.xp,
 s.other_xp AS otherXp
 FROM user_learning_stats s WHERE s.eligible=1 AND s.xp>0
 ORDER BY s.xp DESC, s.lessons_completed DESC, s.name COLLATE NOCASE, s.user_id LIMIT ?`;

/** Retained for callers; database triggers now make cross-isolate cache invalidation unnecessary. */
export function invalidateLeaderboardCache(): void {}

export async function leaderboard(limit = 50): Promise<LeaderboardRow[]> {
  // Current names and eligibility are a privacy boundary: never use a replica.
  const rows = await rawAll<Omit<LeaderboardRow, "position">>(
    LEADERBOARD_SQL, Math.min(1000, Math.max(1, Math.trunc(limit))),
  );
  return rows.map((row, index) => ({
    ...row,
    otherXp: row.otherXp ?? 0,
    position: index + 1,
  }));
}

export const LEADERBOARD_REFRESH_MS = 2 * 3_600_000;
export const LEADERBOARD_TOP = 20;
let boardSnapshot: { bucket: number; rows: LeaderboardRow[] } | null = null;

/**
 * Top-20 order and XP are frozen per UTC 2-hour window to skip the ranking sort.
 * Eligibility and names are re-read on primary for just those rows, so exclusion
 * and erasure still apply immediately. Snapshot is per isolate; ponytail: windows
 * can differ slightly between isolates, move it to D1/KV if exact sync matters.
 */
export async function leaderboardSnapshot(now = Date.now()) {
  const bucket = Math.floor(now / LEADERBOARD_REFRESH_MS);
  if (boardSnapshot?.bucket !== bucket) boardSnapshot = { bucket, rows: await leaderboard(LEADERBOARD_TOP) };
  const { rows } = boardSnapshot;
  const live = rows.length
    ? await rawAll<{ userId: number; name: string }>(
        `SELECT user_id AS userId, name FROM user_learning_stats WHERE eligible=1 AND xp>0 AND user_id IN (${rows.map(() => "?").join(",")})`,
        ...rows.map((row) => row.userId))
    : [];
  const names = new Map(live.map((row) => [row.userId, row.name] as const));
  return {
    rows: rows.filter((row) => names.has(row.userId)).map((row) => ({ ...row, name: names.get(row.userId)! })),
    updatedAt: bucket * LEADERBOARD_REFRESH_MS,
    nextRefreshAt: (bucket + 1) * LEADERBOARD_REFRESH_MS,
    msUntilRefresh: (bucket + 1) * LEADERBOARD_REFRESH_MS - now,
  };
}

export type SeasonBoardRow = { position: number; userId: number; name: string; xp: number; lessonsCompleted: number };

/** Season XP per course; courseId ALL_COURSES ('*') is the overall board. */
const SEASON_BOARD_SQL = `SELECT x.user_id AS userId, s.name, x.xp, x.lessons_completed AS lessonsCompleted
 FROM user_season_course_xp x JOIN user_learning_stats s ON s.user_id = x.user_id
 WHERE x.season_id = ? AND x.course_id = ? AND s.eligible = 1 AND x.xp > 0
 ORDER BY x.xp DESC, x.lessons_completed DESC, x.reached_at, x.user_id LIMIT ?`;

export async function seasonLeaderboard(seasonId: string, courseId: string, limit = 50): Promise<SeasonBoardRow[]> {
  // Current names and eligibility are a privacy boundary: never use a replica.
  const rows = await rawAll<Omit<SeasonBoardRow, "position">>(
    SEASON_BOARD_SQL, seasonId, courseId, Math.min(1000, Math.max(1, Math.trunc(limit))),
  );
  return rows.map((row, index) => ({ ...row, position: index + 1 }));
}

let seasonSnapshots: { seasonId: string; boards: Map<string, { bucket: number; rows: SeasonBoardRow[] }> } | null = null;

/**
 * Current-season board for one course (or all courses), with the same frozen
 * top-20 window as the all-time board: order and XP are frozen per UTC 2-hour
 * window, while eligibility and names are re-read on primary for those rows.
 */
export async function seasonLeaderboardSnapshot(courseId: string, now = Date.now()) {
  const season = seasonAt(now);
  const bucket = Math.floor(now / LEADERBOARD_REFRESH_MS);
  if (seasonSnapshots?.seasonId !== season.id) seasonSnapshots = { seasonId: season.id, boards: new Map() };
  let board = seasonSnapshots.boards.get(courseId);
  if (board?.bucket !== bucket) {
    board = { bucket, rows: await seasonLeaderboard(season.id, courseId, LEADERBOARD_TOP) };
    seasonSnapshots.boards.set(courseId, board);
  }
  const { rows } = board;
  const live = rows.length
    ? await rawAll<{ userId: number; name: string }>(
        `SELECT user_id AS userId, name FROM user_learning_stats WHERE eligible=1 AND user_id IN (${rows.map(() => "?").join(",")})`,
        ...rows.map((row) => row.userId))
    : [];
  const names = new Map(live.map((row) => [row.userId, row.name] as const));
  return {
    season,
    rows: rows.filter((row) => names.has(row.userId)).map((row) => ({ ...row, name: names.get(row.userId)! })),
    updatedAt: bucket * LEADERBOARD_REFRESH_MS,
    nextRefreshAt: (bucket + 1) * LEADERBOARD_REFRESH_MS,
    msUntilRefresh: (bucket + 1) * LEADERBOARD_REFRESH_MS - now,
  };
}

/** Live rank on one season board, over every eligible learner on it. */
export async function seasonRankForUser(userId: number, seasonId: string, courseId: string): Promise<number | null> {
  const row = await rawGet<{ position: number }>(
    `SELECT 1+(SELECT COUNT(*) FROM user_season_course_xp o JOIN user_learning_stats s ON s.user_id=o.user_id
      WHERE o.season_id=t.season_id AND o.course_id=t.course_id AND s.eligible=1 AND o.xp>0 AND
      (o.xp>t.xp OR (o.xp=t.xp AND o.lessons_completed>t.lessons_completed) OR
       (o.xp=t.xp AND o.lessons_completed=t.lessons_completed AND o.reached_at<t.reached_at) OR
       (o.xp=t.xp AND o.lessons_completed=t.lessons_completed AND o.reached_at=t.reached_at AND o.user_id<t.user_id))) AS position
     FROM user_season_course_xp t JOIN user_learning_stats u ON u.user_id=t.user_id
     WHERE t.user_id=? AND t.season_id=? AND t.course_id=? AND u.eligible=1 AND t.xp>0`,
    userId, seasonId, courseId,
  );
  return row?.position ?? null;
}

/** Indexed rank over summaries includes learners beyond the first 1,000 rows. */
export async function rankForUser(userId: number): Promise<number | null> {
  // Match the primary leaderboard, including immediate exclusion and erasure.
  const row = await rawGet<{ position: number }>(
    `SELECT 1+(SELECT COUNT(*) FROM user_learning_stats s WHERE s.eligible=1 AND s.xp>0 AND
      (s.xp>t.xp OR (s.xp=t.xp AND s.lessons_completed>t.lessons_completed) OR
       (s.xp=t.xp AND s.lessons_completed=t.lessons_completed AND s.name COLLATE NOCASE<t.name COLLATE NOCASE) OR
       (s.xp=t.xp AND s.lessons_completed=t.lessons_completed AND s.name COLLATE NOCASE=t.name COLLATE NOCASE AND s.user_id<t.user_id))) AS position
     FROM user_learning_stats t WHERE t.user_id=? AND t.eligible=1 AND t.xp>0`, userId,
  );
  return row?.position ?? null;
}

/**
 * Today's completed lessons, self-reported practice and verified quiz attempts.
 * Practice advances a personal habit goal and never grants mastery XP.
 */
export async function dailyGoalProgress(userId: number) {
  const user = await getUserById(userId);
  const goal = user?.dailyGoal ?? 2;
  const done = await getDailyGoalCount(userId);
  return { goal, done, met: done >= goal, pct: Math.min(100, (done / goal) * 100) };
}

/**
 * Day-by-day activity counts for the heatmap. By default the window ends today
 * and reaches back `days`; pass `startMs` (a UTC day start) to anchor the window
 * at the learner's account-creation day instead.
 */
export async function activityHeatmap(userId: number, days = 119, startMs?: number) {
  const boundedDays = Math.min(366, Math.max(1, Math.trunc(Number.isFinite(days) ? days : 119)));
  const anchoredStart =
    startMs !== undefined && Number.isFinite(startMs) ? Math.trunc(startMs) : null;
  const stamp =
    anchoredStart === null ? Date.now() : anchoredStart + (boundedDays - 1) * DAY;
  const rows = await getActivityDayCounts(userId, boundedDays, stamp);
  const counts = new Map(rows.map((row) => [row.day, row.n] as const));
  const out: Array<{ day: string; count: number }> = [];
  for (let offset = boundedDays - 1; offset >= 0; offset -= 1) {
    const day = new Date(stamp - offset * DAY).toISOString().slice(0, 10);
    out.push({ day, count: counts.get(day) ?? 0 });
  }
  return out;
}

/** Explicit summary-query names for integrations; old xpForUser remains compatible. */
export async function getUserTotalXP(userId: number): Promise<number> { return xpForUser(userId); }
export async function getUserCompletedLessons(userId: number): Promise<number> {
  return (await getUserLearningTotals(userId)).completedLessons;
}
