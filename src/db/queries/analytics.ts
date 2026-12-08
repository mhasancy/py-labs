/** Server-only analytics data access. See docs/ARCHITECTURE.md for consistency boundaries. */
import "server-only";
import { cache } from "react";
import { getDb, rawAll, rawGet, rawReadAll, rawReadGet } from "@/db/client";
import { getUserLearningTotals, getPracticeProgress, getCurrentStreak, getDailyGoalCount, getActivityDayCounts, getPlaygroundRunCount } from "@/db/summary-queries";
import { lessonProgress } from "@/db/schema";
import type { ProgressSnapshot, LeaderboardRow } from "@/lib/scoring";
import { LESSON_ALIASES, aliasesOf, getCourse } from "@/content";
import { parseSeasonId } from "@/lib/xp/seasons";
import { seasonBadgeTier, type SeasonBadgeTier } from "@/lib/xp/badges";
import { eq } from "drizzle-orm";
import { DAY } from "./shared";
import { getUserById } from "./users";

/**
 * The learner's lifetime totals row, read once per request: the header's XP
 * badge, the account page and the progress snapshot share one read.
 */
export const learningTotalsFor = cache(getUserLearningTotals);

/** Canonical server-awarded XP from the transactional summary (cached per request). */
export async function xpForUser(userId: number): Promise<number> {
  return (await learningTotalsFor(userId)).totalXp;
}

type PracticeRow = { lessonId: string; passed: number; attempts: number };
type ExerciseRecordRow = { exercise_id: string; status: string; xp_awarded: number };

/** Practice summaries merged with exercise records, as every progress view shows them. */
function mergeExerciseRows(practiceRows: readonly PracticeRow[], exerciseRecords: readonly ExerciseRecordRow[]): ProgressSnapshot["exercises"] {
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
  return exercises;
}

/**
 * Practice state per exercise id (lesson exercises, Lab tasks and module
 * labs), cached per request. Lab pages need only this part of the snapshot.
 */
const exerciseProgressCached = cache(
  async (userId: number): Promise<ProgressSnapshot["exercises"]> => {
    const [practiceRows, exerciseRecords] = await Promise.all([
      getPracticeProgress(userId),
      rawAll<ExerciseRecordRow>(
        `SELECT exercise_id, status, xp_awarded FROM user_exercise_records WHERE user_id = ?`,
        userId,
      ).catch((): ExerciseRecordRow[] => []),
    ]);
    return mergeExerciseRows(practiceRows, exerciseRecords);
  },
);

export async function exerciseProgress(userId: number): Promise<ProgressSnapshot["exercises"]> {
  return exerciseProgressCached(userId);
}

/** One quiz best (primary key lookup), for pages that show only that figure. */
export async function quizBestFor(
  userId: number,
  scope: "lesson" | "module" | "final",
  targetId: string,
): Promise<{ best: number; total: number; attempts: number } | null> {
  return (await rawGet<{ best: number; total: number; attempts: number }>(
    "SELECT best_score AS best,total,attempts FROM learning_quiz_best WHERE user_id=? AND scope=? AND target_id=?",
    userId, scope, targetId,
  )) ?? null;
}

/**
 * Lesson state by lesson id, folding a completion stored under a merged-away
 * lesson into the lesson that absorbed it (progress only; XP stays with the
 * ledger). The snapshot and the page-sized readers share this rule.
 */
export function foldLessonRows(rows: readonly { lessonId: string; completed: number; viewedAt: number }[]): ProgressSnapshot["lessons"] {
  const lessons: ProgressSnapshot["lessons"] = {};
  for (const row of rows) lessons[row.lessonId] = { completed: row.completed === 1, viewedAt: row.viewedAt };
  for (const [merged, survivor] of Object.entries(LESSON_ALIASES)) {
    const old = lessons[merged];
    if (old?.completed && !lessons[survivor]?.completed) lessons[survivor] = { completed: true, viewedAt: lessons[survivor]?.viewedAt ?? old.viewedAt };
  }
  return lessons;
}

/** Every lesson state of one learner (cached per request). */
const lessonStatesCached = cache(async (userId: number): Promise<ProgressSnapshot["lessons"]> =>
  foldLessonRows(await (await getDb()).select().from(lessonProgress).where(eq(lessonProgress.userId, userId)).all()),
);
export async function lessonStates(userId: number): Promise<ProgressSnapshot["lessons"]> {
  return lessonStatesCached(userId);
}

/** Every quiz best of one learner, keyed `scope:targetId` (cached per request). */
const quizBestsCached = cache(async (userId: number): Promise<ProgressSnapshot["quizzes"]> => {
  const rows = await rawAll<{ scope: string; targetId: string; best: number; total: number; attempts: number }>(
    `SELECT scope,target_id AS targetId,best_score AS best,total,attempts
     FROM learning_quiz_best WHERE user_id=?`,
    userId,
  );
  const quizzes: ProgressSnapshot["quizzes"] = {};
  for (const row of rows) quizzes[`${row.scope}:${row.targetId}`] = { best: row.best, total: row.total, attempts: row.attempts };
  return quizzes;
});
export async function quizBests(userId: number): Promise<ProgressSnapshot["quizzes"]> {
  return quizBestsCached(userId);
}

const progressSnapshotCached = cache(
  async (userId: number): Promise<ProgressSnapshot> => {
    // Independent per-user reads issued together; each part is cached per
    // request, so a page that also reads one part alone pays for it once.
    const [lessons, exercises, quizzes, xp, streak] = await Promise.all([
      lessonStatesCached(userId),
      exerciseProgressCached(userId),
      quizBestsCached(userId),
      xpForUser(userId),
      streakForUser(userId),
    ]);
    return { lessons, exercises, quizzes, xp, rank: null, streak };
  },
);

export async function progressSnapshot(userId: number): Promise<ProgressSnapshot> {
  return progressSnapshotCached(userId);
}

/** D1 allows 100 bound parameters a statement; one more is the user id. */
const IN_CHUNK = 90;
async function inChunks<T>(ids: readonly string[], read: (chunk: readonly string[]) => Promise<T[]>): Promise<T[]> {
  const unique = [...new Set(ids)];
  const chunks: string[][] = [];
  for (let start = 0; start < unique.length; start += IN_CHUNK) chunks.push(unique.slice(start, start + IN_CHUNK));
  return (await Promise.all(chunks.map(read))).flat();
}
const marks = (chunk: readonly unknown[]) => chunk.map(() => "?").join(",");

export type PageProgress = Pick<ProgressSnapshot, "lessons" | "quizzes" | "exercises">;

/**
 * The part of a learner's progress one page shows (Phase 8, S5): the named
 * lessons, quiz bests (`scope:targetId`) and exercises, read by primary key
 * prefix and IN lists instead of every row the learner owns. Lesson aliases
 * fold exactly as in the snapshot, so a page shows the same state either way.
 * Primary, like the snapshot; display only, never an access or credit decision.
 */
export async function progressFor(
  userId: number,
  want: { lessonIds?: readonly string[]; quizKeys?: readonly string[]; exerciseIds?: readonly string[] },
): Promise<PageProgress> {
  const lessonIds = want.lessonIds ?? [];
  const withAliases = lessonIds.flatMap((id) => [id, ...aliasesOf(id)]);
  const byScope = new Map<string, string[]>();
  for (const key of want.quizKeys ?? []) {
    const split = key.indexOf(":");
    if (split > 0) byScope.set(key.slice(0, split), [...(byScope.get(key.slice(0, split)) ?? []), key.slice(split + 1)]);
  }
  const exerciseIds = want.exerciseIds ?? [];
  const [lessonRows, quizRows, practiceRows, recordRows] = await Promise.all([
    inChunks(withAliases, (chunk) => rawAll<{ lessonId: string; completed: number; viewedAt: number }>(
      `SELECT lesson_id AS lessonId, completed, viewed_at AS viewedAt FROM lesson_progress WHERE user_id=? AND lesson_id IN (${marks(chunk)})`,
      userId, ...chunk)),
    Promise.all([...byScope].map(([scope, targets]) => inChunks(targets, (chunk) => rawAll<{ scope: string; targetId: string; best: number; total: number; attempts: number }>(
      `SELECT scope, target_id AS targetId, best_score AS best, total, attempts FROM learning_quiz_best WHERE user_id=? AND scope=? AND target_id IN (${marks(chunk)})`,
      userId, scope, ...chunk)))).then((rows) => rows.flat()),
    inChunks(exerciseIds, (chunk) => rawAll<PracticeRow>(
      `SELECT lesson_id AS lessonId, completions>0 AS passed, attempts FROM learning_exercise_summary WHERE user_id=? AND lesson_id IN (${marks(chunk)})`,
      userId, ...chunk)),
    inChunks(exerciseIds, (chunk) => rawAll<ExerciseRecordRow>(
      `SELECT exercise_id, status, xp_awarded FROM user_exercise_records WHERE user_id=? AND exercise_id IN (${marks(chunk)})`,
      userId, ...chunk)).catch((): ExerciseRecordRow[] => []),
  ]);
  const folded = foldLessonRows(lessonRows);
  const lessons: ProgressSnapshot["lessons"] = {};
  for (const id of lessonIds) if (folded[id]) lessons[id] = folded[id];
  const quizzes: ProgressSnapshot["quizzes"] = {};
  for (const row of quizRows) quizzes[`${row.scope}:${row.targetId}`] = { best: row.best, total: row.total, attempts: row.attempts };
  return { lessons, quizzes, exercises: mergeExerciseRows(practiceRows, recordRows) };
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

export const LEADERBOARD_REFRESH_MS = 4 * 3_600_000;
export const LEADERBOARD_TOP = 20;
let boardSnapshot: { bucket: number; rows: LeaderboardRow[] } | null = null;

/**
 * Top-20 order and XP are frozen per UTC 4-hour window to skip the ranking sort.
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

/**
 * A viewer's own rank, frozen per board for the same UTC 4-hour window as the
 * board's top 20 (Phase 8, S13). Counting the learners ahead reads one row per
 * learner ahead, so a low-ranked viewer on a large board paid tens of
 * thousands of rows on every visit. The number alone is kept, per isolate, at
 * most RANK_CACHE_LIMIT entries, oldest dropped first. It never outlives an
 * exclusion, deactivation, rename or erasure: every visit re-reads, on
 * primary and in one query, the viewer's own eligibility and the board
 * generation (migration 0040), which any learner's exclusion, rename or
 * erasure moves. A new generation misses every cached rank; an ineligible
 * viewer gets no rank and loses the cached one. Names are never cached.
 */
const RANK_CACHE_LIMIT = 1000;
const rankCache = new Map<string, number>();

/** The board generation, read with an eligibility check of the viewer. */
const WITH_GENERATION = "(SELECT generation FROM board_generation WHERE id=1) AS generation";

async function cachedRank(
  key: string,
  onBoard: () => Promise<{ generation: number } | undefined>,
  count: () => Promise<number | null>,
  now: number,
): Promise<number | null> {
  const viewer = await onBoard();
  if (!viewer) {
    for (const cached of rankCache.keys()) if (cached.startsWith(`${key}|`)) rankCache.delete(cached);
    return null;
  }
  const slot = `${key}|${Math.floor(now / LEADERBOARD_REFRESH_MS)}|${viewer.generation}`;
  const hit = rankCache.get(slot);
  if (hit !== undefined) return hit;
  const position = await count();
  if (position === null) return null;
  rankCache.set(slot, position);
  while (rankCache.size > RANK_CACHE_LIMIT) rankCache.delete(rankCache.keys().next().value!);
  return position;
}

/** Indexed rank over summaries includes learners beyond the first 1,000 rows. */
export async function rankForUser(userId: number, now = Date.now()): Promise<number | null> {
  if (!Number.isSafeInteger(userId) || userId <= 0) return null;
  // Match the primary leaderboard, including immediate exclusion and erasure.
  return cachedRank(
    `all|${userId}`,
    () => rawGet<{ generation: number }>(`SELECT ${WITH_GENERATION} FROM user_learning_stats WHERE user_id=? AND eligible=1 AND xp>0`, userId),
    async () => (await rawGet<{ position: number }>(
      // s.xp>=t.xp bounds the index range to the learners at or above the viewer;
      // every counted row already satisfies it, so the rank is unchanged.
      `SELECT 1+(SELECT COUNT(*) FROM user_learning_stats s WHERE s.eligible=1 AND s.xp>=t.xp AND s.xp>0 AND
        (s.xp>t.xp OR (s.xp=t.xp AND s.lessons_completed>t.lessons_completed) OR
         (s.xp=t.xp AND s.lessons_completed=t.lessons_completed AND s.name COLLATE NOCASE<t.name COLLATE NOCASE) OR
         (s.xp=t.xp AND s.lessons_completed=t.lessons_completed AND s.name COLLATE NOCASE=t.name COLLATE NOCASE AND s.user_id<t.user_id))) AS position
       FROM user_learning_stats t WHERE t.user_id=? AND t.eligible=1 AND t.xp>0`, userId,
    ))?.position ?? null,
    now,
  );
}

/**
 * Season leaderboards (XP_SEASONS_PLAN.md section 4, phase X3). One board per
 * course per season (`user_season_course_xp`) and one overall board per season
 * (`user_season_xp`), both derived from the XP ledger by migration 0032's
 * trigger. Ranked by season XP, then lessons completed that season, then the
 * earliest to reach that XP, then user id. Lifetime XP is unaffected.
 *
 * Reads stay on primary, as for the all-time board: current names and
 * eligibility (exclusion, deactivation, erasure) are a privacy boundary.
 */
export type SeasonBoard = { seasonId: string; courseId: string | null };
export type SeasonBoardRow = {
  userId: number;
  name: string;
  xp: number;
  lessonsCompleted: number;
  /** Epoch ms of the learner's latest award that season. */
  reachedAt: number;
  position: number;
};

/** Season id and course checked against the calendar and the course registry; null for an unknown board. */
function checkedBoard(board: SeasonBoard): SeasonBoard | null {
  const season = parseSeasonId(board.seasonId);
  if (!season) return null;
  if (board.courseId !== null && !getCourse(board.courseId)) return null;
  return { seasonId: season.id, courseId: board.courseId };
}

// Fixed SQL per board kind; only bound values vary. The ORDER BY matches the
// rank indexes from 0032, so the board reads in index order and stops early.
const SEASON_ROW_COLUMNS = "s.user_id AS userId, u.name, s.xp, s.lessons_completed AS lessonsCompleted, s.reached_at AS reachedAt";
const SEASON_ORDER = "ORDER BY s.xp DESC, s.lessons_completed DESC, s.reached_at, s.user_id";
const SEASON_AHEAD = `(s.xp > t.xp OR (s.xp = t.xp AND (s.lessons_completed > t.lessons_completed OR
  (s.lessons_completed = t.lessons_completed AND (s.reached_at < t.reached_at OR
  (s.reached_at = t.reached_at AND s.user_id < t.user_id))))))`;
const SEASON_SQL = {
  course: {
    board: `SELECT ${SEASON_ROW_COLUMNS} FROM user_season_course_xp s JOIN user_learning_stats u ON u.user_id = s.user_id
      WHERE s.season_id = ? AND s.course_id = ? AND s.xp > 0 AND u.eligible = 1 ${SEASON_ORDER} LIMIT ?`,
    rank: `SELECT 1 + (SELECT COUNT(*) FROM user_season_course_xp s JOIN user_learning_stats u ON u.user_id = s.user_id
        WHERE s.season_id = t.season_id AND s.course_id = t.course_id AND s.xp >= t.xp AND s.xp > 0 AND u.eligible = 1 AND ${SEASON_AHEAD}) AS position
      FROM user_season_course_xp t JOIN user_learning_stats tu ON tu.user_id = t.user_id
      WHERE t.user_id = ? AND t.season_id = ? AND t.course_id = ? AND t.xp > 0 AND tu.eligible = 1`,
  },
  overall: {
    board: `SELECT ${SEASON_ROW_COLUMNS} FROM user_season_xp s JOIN user_learning_stats u ON u.user_id = s.user_id
      WHERE s.season_id = ? AND s.xp > 0 AND u.eligible = 1 ${SEASON_ORDER} LIMIT ?`,
    rank: `SELECT 1 + (SELECT COUNT(*) FROM user_season_xp s JOIN user_learning_stats u ON u.user_id = s.user_id
        WHERE s.season_id = t.season_id AND s.xp >= t.xp AND s.xp > 0 AND u.eligible = 1 AND ${SEASON_AHEAD}) AS position
      FROM user_season_xp t JOIN user_learning_stats tu ON tu.user_id = t.user_id
      WHERE t.user_id = ? AND t.season_id = ? AND t.xp > 0 AND tu.eligible = 1`,
  },
} as const;

/** Top of one season board on primary; empty for an unknown season or course. */
export async function seasonLeaderboard(board: SeasonBoard, limit = 50): Promise<SeasonBoardRow[]> {
  const checked = checkedBoard(board);
  if (!checked) return [];
  const bounded = Math.min(1000, Math.max(1, Math.trunc(limit) || 1));
  const rows = checked.courseId === null
    ? await rawAll<Omit<SeasonBoardRow, "position">>(SEASON_SQL.overall.board, checked.seasonId, bounded)
    : await rawAll<Omit<SeasonBoardRow, "position">>(SEASON_SQL.course.board, checked.seasonId, checked.courseId, bounded);
  return rows.map((row, index) => ({ ...row, position: index + 1 }));
}

/** A learner's position on one season board, counting every eligible learner; null when not on it. */
export async function seasonRankForUser(userId: number, board: SeasonBoard, now = Date.now()): Promise<number | null> {
  const checked = checkedBoard(board);
  if (!checked || !Number.isSafeInteger(userId) || userId <= 0) return null;
  const { seasonId, courseId } = checked;
  return cachedRank(
    `season|${seasonId}|${courseId ?? ""}|${userId}`,
    () => courseId === null
      ? rawGet<{ generation: number }>(`SELECT ${WITH_GENERATION} FROM user_season_xp s JOIN user_learning_stats u ON u.user_id=s.user_id WHERE s.user_id=? AND s.season_id=? AND s.xp>0 AND u.eligible=1`, userId, seasonId)
      : rawGet<{ generation: number }>(`SELECT ${WITH_GENERATION} FROM user_season_course_xp s JOIN user_learning_stats u ON u.user_id=s.user_id WHERE s.user_id=? AND s.season_id=? AND s.course_id=? AND s.xp>0 AND u.eligible=1`, userId, seasonId, courseId),
    async () => (courseId === null
      ? await rawGet<{ position: number }>(SEASON_SQL.overall.rank, userId, seasonId)
      : await rawGet<{ position: number }>(SEASON_SQL.course.rank, userId, seasonId, courseId))?.position ?? null,
    now,
  );
}

/** Boards kept frozen per isolate; at most this many, oldest dropped first. */
const SEASON_SNAPSHOT_BOARDS = 32;
const seasonSnapshots = new Map<string, { bucket: number; rows: SeasonBoardRow[] }>();

/**
 * The season board's top 20, frozen per UTC 4-hour window like the all-time
 * board (same `LEADERBOARD_REFRESH_MS` buckets), one snapshot per season and
 * course. Order and XP come from the snapshot; names and eligibility are
 * re-read on primary for just those rows, so exclusion and erasure apply
 * immediately. Per isolate, like `leaderboardSnapshot`.
 */
export async function seasonLeaderboardSnapshot(board: SeasonBoard, now = Date.now()) {
  const bucket = Math.floor(now / LEADERBOARD_REFRESH_MS);
  const timing = {
    updatedAt: bucket * LEADERBOARD_REFRESH_MS,
    nextRefreshAt: (bucket + 1) * LEADERBOARD_REFRESH_MS,
    msUntilRefresh: (bucket + 1) * LEADERBOARD_REFRESH_MS - now,
  };
  const checked = checkedBoard(board);
  if (!checked) return { rows: [] as SeasonBoardRow[], ...timing };
  const key = `${checked.seasonId}|${checked.courseId ?? "*"}`;
  let snapshot = seasonSnapshots.get(key);
  if (snapshot?.bucket !== bucket) {
    snapshot = { bucket, rows: await seasonLeaderboard(checked, LEADERBOARD_TOP) };
    seasonSnapshots.delete(key);
    seasonSnapshots.set(key, snapshot);
    while (seasonSnapshots.size > SEASON_SNAPSHOT_BOARDS) seasonSnapshots.delete(seasonSnapshots.keys().next().value!);
  }
  const { rows } = snapshot;
  const live = rows.length
    ? await rawAll<{ userId: number; name: string }>(
        `SELECT user_id AS userId, name FROM user_learning_stats WHERE eligible=1 AND user_id IN (${rows.map(() => "?").join(",")})`,
        ...rows.map((row) => row.userId))
    : [];
  const names = new Map(live.map((row) => [row.userId, row.name] as const));
  return {
    rows: rows.filter((row) => names.has(row.userId)).map((row) => ({ ...row, name: names.get(row.userId)! })),
    ...timing,
  };
}

/**
 * Final standings of closed seasons (migration 0033, written by
 * src/jobs/season-close.ts). Archives hold ids, rank and XP only; names and
 * eligibility are read here on primary, so renames, exclusion and erasure
 * apply to past seasons at once. Ranks are the final ones and are not
 * renumbered when a learner above drops out.
 */
export type ClosedSeason = { seasonId: string; closedAt: number };
export type SeasonArchiveRow = { userId: number; name: string; xp: number; position: number };

/** Closed seasons, newest first, for a season picker. */
export async function closedSeasons(limit = 12): Promise<ClosedSeason[]> {
  const bounded = Math.min(60, Math.max(1, Math.trunc(limit) || 1));
  return await rawAll<ClosedSeason>(
    "SELECT season_id AS seasonId, closed_at AS closedAt FROM seasons WHERE closed_at IS NOT NULL ORDER BY season_id DESC LIMIT ?", bounded);
}

const CLOSED = "EXISTS (SELECT 1 FROM seasons WHERE season_id = a.season_id AND closed_at IS NOT NULL)";
const ARCHIVE_SQL = {
  course: {
    board: `SELECT a.user_id AS userId, u.name, a.xp, a.rank AS position FROM season_course_archive a
      JOIN user_learning_stats u ON u.user_id = a.user_id
      WHERE a.season_id = ? AND a.course_id = ? AND u.eligible = 1 AND ${CLOSED} ORDER BY a.rank LIMIT ?`,
    rank: `SELECT a.rank AS position FROM season_course_archive a JOIN user_learning_stats u ON u.user_id = a.user_id
      WHERE a.season_id = ? AND a.course_id = ? AND a.user_id = ? AND u.eligible = 1 AND ${CLOSED}`,
  },
  overall: {
    board: `SELECT a.user_id AS userId, u.name, a.xp, a.rank AS position FROM season_archive a
      JOIN user_learning_stats u ON u.user_id = a.user_id
      WHERE a.season_id = ? AND u.eligible = 1 AND ${CLOSED} ORDER BY a.rank LIMIT ?`,
    rank: `SELECT a.rank AS position FROM season_archive a JOIN user_learning_stats u ON u.user_id = a.user_id
      WHERE a.season_id = ? AND a.user_id = ? AND u.eligible = 1 AND ${CLOSED}`,
  },
} as const;

/** Top of a closed season's final standings; empty for an open or unknown season or course. */
export async function seasonArchiveBoard(board: SeasonBoard, limit = 50): Promise<SeasonArchiveRow[]> {
  const checked = checkedBoard(board);
  if (!checked) return [];
  const bounded = Math.min(1000, Math.max(1, Math.trunc(limit) || 1));
  return checked.courseId === null
    ? await rawAll<SeasonArchiveRow>(ARCHIVE_SQL.overall.board, checked.seasonId, bounded)
    : await rawAll<SeasonArchiveRow>(ARCHIVE_SQL.course.board, checked.seasonId, checked.courseId, bounded);
}

/** A learner's final rank on a closed season board; null when not on it or no longer eligible. */
export async function seasonArchiveRankForUser(userId: number, board: SeasonBoard): Promise<number | null> {
  const checked = checkedBoard(board);
  if (!checked || !Number.isSafeInteger(userId) || userId <= 0) return null;
  const row = checked.courseId === null
    ? await rawGet<{ position: number }>(ARCHIVE_SQL.overall.rank, checked.seasonId, userId)
    : await rawGet<{ position: number }>(ARCHIVE_SQL.course.rank, checked.seasonId, checked.courseId, userId);
  return row?.position ?? null;
}

/**
 * A learner's XP on one season board, from the 0032 summary; 0 when they have
 * none. Valid for open and closed seasons alike: a closed season's archive XP
 * equals its summary (0033 guards), and no award lands after the close.
 * The learner's own figure, so no eligibility filter.
 */
export async function seasonXpForUser(userId: number, board: SeasonBoard): Promise<number> {
  const checked = checkedBoard(board);
  if (!checked || !Number.isSafeInteger(userId) || userId <= 0) return 0;
  const row = checked.courseId === null
    ? await rawGet<{ xp: number }>("SELECT xp FROM user_season_xp WHERE user_id = ? AND season_id = ?", userId, checked.seasonId)
    : await rawGet<{ xp: number }>(
        "SELECT xp FROM user_season_course_xp WHERE user_id = ? AND season_id = ? AND course_id = ?",
        userId, checked.seasonId, checked.courseId);
  return row?.xp ?? 0;
}

/**
 * Season badges (XP_SEASONS_PLAN.md section 4, phase X5): read from the
 * per-course archives of closed seasons, never stored. `entrants` is the
 * board's highest final rank (one index seek on `season_course_archive_rank`);
 * the learner-first read uses 0034's `season_course_archive_user`. Only a
 * learner still eligible gets badges, as on the archived boards themselves.
 * The SQL keeps only ranks that earn a tier; `seasonBadgeTier` names it.
 */
export type SeasonBadge = { seasonId: string; courseId: string; rank: number; entrants: number; tier: SeasonBadgeTier };

const SEASON_BADGES_SQL = `SELECT seasonId, courseId, rank, entrants FROM (
    SELECT a.season_id AS seasonId, a.course_id AS courseId, a.rank AS rank,
      (SELECT MAX(b.rank) FROM season_course_archive b WHERE b.season_id = a.season_id AND b.course_id = a.course_id) AS entrants
    FROM season_course_archive a JOIN user_learning_stats u ON u.user_id = a.user_id
    WHERE a.user_id = ? AND u.eligible = 1 AND ${CLOSED}
  ) WHERE rank <= 10 OR rank * 10 <= entrants + 9
  ORDER BY seasonId DESC, rank, courseId LIMIT ?`;

/** A learner's season badges, newest season first, best rank first within a season. */
export async function seasonBadgesForUser(userId: number, limit = 24): Promise<SeasonBadge[]> {
  if (!Number.isSafeInteger(userId) || userId <= 0) return [];
  const bounded = Math.min(60, Math.max(1, Math.trunc(limit) || 1));
  const rows = await rawAll<Omit<SeasonBadge, "tier">>(SEASON_BADGES_SQL, userId, bounded);
  return rows.flatMap((row) => {
    const tier = seasonBadgeTier(row.rank, row.entrants);
    return tier ? [{ ...row, tier }] : [];
  });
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
  return (await learningTotalsFor(userId)).completedLessons;
}
