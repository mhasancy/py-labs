/** Server-only analytics data access. See docs/ARCHITECTURE.md for consistency boundaries. */
import "server-only";
import { cache } from "react";
import { getDb, rawAll, rawGet, rawReadAll, rawReadGet, rawRun } from "@/db/client";
import { getUserLearningTotals, getPracticeProgress, getStreakDetails, getDailyGoalCount, type StreakDetails, getActivityDayCounts, getPlaygroundRunCount, readStreakAndGoalCount } from "@/db/summary-queries";
import { lessonProgress } from "@/db/schema";
import type { ProgressSnapshot, LeaderboardRow } from "@/lib/scoring";
import { LESSON_ALIASES, aliasesOf, getCourse } from "@/content";
import { parseSeasonId } from "@/lib/xp/seasons";
import { seasonBadgeTier, type SeasonBadgeTier } from "@/lib/xp/badges";
import { eq } from "drizzle-orm";
import { DAY } from "./shared";
import { getUserById } from "./users";
import { publicName } from "@/lib/public-name";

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

const streakDetailsCached = cache(async (userId: number): Promise<StreakDetails> => getStreakDetails(userId));

/**
 * Consecutive days (ending today or yesterday) with recorded activity, a day
 * covered by a streak freeze included (cached per request). Primary: the first
 * read of a day may save the learner's streak freeze state.
 */
export async function streakForUser(userId: number): Promise<number> {
  return (await streakDetailsCached(userId)).streak;
}

/** The streak with the learner's streak freezes, from the same per-request read. */
export async function streakDetailsFor(userId: number): Promise<StreakDetails> {
  return streakDetailsCached(userId);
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

/** How often a stored board is rebuilt: the first visit of each UTC hour rebuilds it. */
export const LEADERBOARD_REFRESH_MS = 3_600_000;
/** Learners shown by name on a board. */
export const LEADERBOARD_TOP = 20;
/** How deep a stored board goes. A viewer below it is told no rank number. */
export const BOARD_DEPTH = 100;
/** Stored boards nobody has opened for this many windows are deleted at the next rebuild. */
const BOARD_PRUNE_WINDOWS = 24;

/**
 * Stored leaderboards (migration 0040, Phase 8 S13). Counting the learners
 * ahead of a viewer reads one row per learner ahead, so a low-ranked viewer on
 * a large board paid tens of thousands of rows a visit. Instead each board
 * (all time, a season across every course, a season course) keeps one
 * `board_snapshot` row: its top BOARD_DEPTH learners as JSON, rebuilt from the
 * rank index by the first visit of each hour. One conditional UPDATE builds
 * it, so racing visitors build it once and the losers re-read. Every Worker
 * reads the same row.
 *
 * A visit reads that one row. The board shows the first LEADERBOARD_TOP; the
 * viewer is placed by their live figures against the other stored learners,
 * so their own progress shows at once while others' is up to an hour old.
 * Below BOARD_DEPTH there is no rank number.
 *
 * Triggers on user_learning_stats edit every stored board in the same write:
 * a learner who is hidden, deactivated or erased is removed (learners below
 * move up at once) and a rename is applied, so no board shows or counts them
 * afterwards. A learner who comes back appears at the next rebuild.
 */
export type BoardTarget = SeasonBoard | "all-time";
export type BoardStanding = {
  /** 1 to BOARD_DEPTH; null when not on the board or below BOARD_DEPTH. */
  rank: number | null;
  /** The viewer's own XP on this board, eligible or not. */
  xp: number;
  /** XP still needed to pass the last stored place; set only below BOARD_DEPTH. */
  toTop: number | null;
};

type AllTimeEntry = Omit<LeaderboardRow, "position">;
type SeasonEntry = Omit<SeasonBoardRow, "position">;
type RankKeys = { userId: number; name: string; xp: number; lessonsCompleted: number; reachedAt?: number };

/** SQLite NOCASE folds ASCII letters only. */
const foldCase = (name: string) => name.replace(/[A-Z]/g, (letter) => letter.toLowerCase());
const byText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
/** LEADERBOARD_SQL order: XP, lessons, name ignoring ASCII case, id. */
const allTimeOrder = (a: RankKeys, b: RankKeys) =>
  b.xp - a.xp || b.lessonsCompleted - a.lessonsCompleted || byText(foldCase(a.name), foldCase(b.name)) || a.userId - b.userId;
/** SEASON_ORDER: XP, lessons, earliest to reach it, id. */
const seasonOrder = (a: RankKeys, b: RankKeys) =>
  b.xp - a.xp || b.lessonsCompleted - a.lessonsCompleted || (a.reachedAt ?? 0) - (b.reachedAt ?? 0) || a.userId - b.userId;

const ENTRY_JSON = {
  allTime: `json_object('userId', userId, 'name', name, 'lessonsCompleted', lessonsCompleted, 'exercisesPassed', exercisesPassed,
    'quizPoints', quizPoints, 'quizzesTaken', quizzesTaken, 'accuracy', accuracy, 'xp', xp, 'otherXp', COALESCE(otherXp, 0))`,
  season: "json_object('userId', userId, 'name', name, 'xp', xp, 'lessonsCompleted', lessonsCompleted, 'reachedAt', reachedAt)",
};

type BoardRef = { key: string; source: string; params: unknown[]; entry: string; viewer: string; viewerParams: unknown[] };

const VIEWER_SQL = {
  allTime: "SELECT user_id AS userId, name, xp, lessons_completed AS lessonsCompleted, eligible FROM user_learning_stats WHERE user_id = ?",
  overall: `SELECT s.user_id AS userId, u.name, s.xp, s.lessons_completed AS lessonsCompleted, s.reached_at AS reachedAt, u.eligible
    FROM user_season_xp s JOIN user_learning_stats u ON u.user_id = s.user_id WHERE s.user_id = ? AND s.season_id = ?`,
  course: `SELECT s.user_id AS userId, u.name, s.xp, s.lessons_completed AS lessonsCompleted, s.reached_at AS reachedAt, u.eligible
    FROM user_season_course_xp s JOIN user_learning_stats u ON u.user_id = s.user_id WHERE s.user_id = ? AND s.season_id = ? AND s.course_id = ?`,
};

/** Board key, rank-index source and viewer read; null for an unknown season or course. */
function boardRef(target: BoardTarget, userId = 0): BoardRef | null {
  if (target === "all-time") {
    return { key: "all-time", source: LEADERBOARD_SQL, params: [BOARD_DEPTH], entry: ENTRY_JSON.allTime, viewer: VIEWER_SQL.allTime, viewerParams: [userId] };
  }
  const checked = checkedBoard(target);
  if (!checked) return null;
  return checked.courseId === null
    ? {
        key: `season:${checked.seasonId}`, source: SEASON_SQL.overall.board, params: [checked.seasonId, BOARD_DEPTH],
        entry: ENTRY_JSON.season, viewer: VIEWER_SQL.overall, viewerParams: [userId, checked.seasonId],
      }
    : {
        key: `season:${checked.seasonId}:${checked.courseId}`, source: SEASON_SQL.course.board, params: [checked.seasonId, checked.courseId, BOARD_DEPTH],
        entry: ENTRY_JSON.season, viewer: VIEWER_SQL.course, viewerParams: [userId, checked.seasonId, checked.courseId],
      };
}

const targetKey = (target: BoardTarget) => (target === "all-time" ? "all-time" : `${target.seasonId}|${target.courseId ?? ""}`);
const targetFromKey = (key: string): BoardTarget => {
  if (key === "all-time") return key;
  const [seasonId, courseId] = key.split("|");
  return { seasonId, courseId: courseId || null };
};

/** One board's stored entries for an hour window, rebuilt first if older; read once per request. */
type StoredBoard = { builtAt: number; full: boolean; entries: unknown[] };
const storedBoard = cache(async (key: string, window: number): Promise<StoredBoard | null> => {
  const ref = boardRef(targetFromKey(key));
  if (!ref) return null;
  const read = () => rawGet<{ builtWindow: number; builtAt: number; full: number; entries: string }>(
    "SELECT built_window AS builtWindow, built_at AS builtAt, built_full AS full, entries FROM board_snapshot WHERE board = ?", ref.key);
  let row = await read();
  if (!row || row.builtWindow < window) {
    if (!row) await rawRun("INSERT OR IGNORE INTO board_snapshot(board, built_window, built_at, entries) VALUES (?, -1, 0, '[]')", ref.key);
    const start = window * LEADERBOARD_REFRESH_MS;
    const builtAt = Math.min(Math.max(Date.now(), start), start + LEADERBOARD_REFRESH_MS - 1);
    // The WHERE is checked before the SET subquery runs, so a visitor who
    // lost the race to a newer build reads no rank index at all.
    const [built] = await rawAll<{ builtAt: number; entries: string }>(
      `UPDATE board_snapshot SET built_window = ?, built_at = ?, entries = (SELECT json_group_array(${ref.entry}) FROM (${ref.source}))
        WHERE board = ? AND built_window < ? RETURNING built_at AS builtAt, entries`,
      window, builtAt, ...ref.params, ref.key, window,
    );
    if (built) {
      const full = (JSON.parse(built.entries) as unknown[]).length >= BOARD_DEPTH ? 1 : 0;
      row = { builtWindow: window, full, ...built };
      // Whether learners exist below the stored ones is fixed at build time:
      // later removals shorten the list but do not empty the board below it.
      await rawRun("UPDATE board_snapshot SET built_full = ? WHERE board = ? AND built_window = ?", full, ref.key, window);
      await rawRun("DELETE FROM board_snapshot WHERE built_window < ?", window - BOARD_PRUNE_WINDOWS);
    } else {
      row = await read();
    }
  }
  return row ? { builtAt: row.builtAt, full: row.full === 1, entries: JSON.parse(row.entries) as unknown[] } : null;
});

function boardTiming(builtAt: number | undefined, now: number) {
  const window = Math.floor(now / LEADERBOARD_REFRESH_MS);
  return {
    updatedAt: builtAt ?? window * LEADERBOARD_REFRESH_MS,
    nextRefreshAt: (window + 1) * LEADERBOARD_REFRESH_MS,
    msUntilRefresh: (window + 1) * LEADERBOARD_REFRESH_MS - now,
  };
}

/** The all-time board's first LEADERBOARD_TOP from its stored snapshot. */
export async function leaderboardSnapshot(now = Date.now()) {
  const stored = await storedBoard("all-time", Math.floor(now / LEADERBOARD_REFRESH_MS));
  const rows: LeaderboardRow[] = [...((stored?.entries ?? []) as AllTimeEntry[])]
    .sort(allTimeOrder)
    .slice(0, LEADERBOARD_TOP)
    .map((row, index) => ({ ...row, position: index + 1 }));
  return { rows, ...boardTiming(stored?.builtAt, now) };
}

/**
 * The viewer's place on a board, from the stored snapshot and their own live
 * row: one stored row and one viewer row, never a count of other learners.
 */
export async function boardStanding(userId: number, target: BoardTarget, now = Date.now()): Promise<BoardStanding> {
  const none: BoardStanding = { rank: null, xp: 0, toTop: null };
  if (!Number.isSafeInteger(userId) || userId <= 0) return none;
  const ref = boardRef(target, userId);
  if (!ref) return none;
  const [viewer, stored] = await Promise.all([
    rawGet<RankKeys & { eligible: number }>(ref.viewer, ...ref.viewerParams),
    storedBoard(targetKey(target), Math.floor(now / LEADERBOARD_REFRESH_MS)),
  ]);
  if (!viewer) return none;
  if (viewer.eligible !== 1 || viewer.xp <= 0 || !stored) return { ...none, xp: Math.max(0, viewer.xp) };
  const order = target === "all-time" ? allTimeOrder : seasonOrder;
  const entries = stored.entries as RankKeys[];
  const others = entries.filter((entry) => entry.userId !== userId).sort(order);
  const ahead = others.filter((entry) => order(entry, viewer) < 0).length;
  // Behind every stored learner of a board that was full when built, the
  // viewer's place is unknown: unseen learners may sit between them.
  const known = ahead < others.length || !stored.full || others.length < entries.length;
  if (known && ahead < BOARD_DEPTH) return { rank: ahead + 1, xp: viewer.xp, toTop: null };
  const last = others[Math.min(others.length, BOARD_DEPTH) - 1];
  return { rank: null, xp: viewer.xp, toTop: last ? Math.max(1, last.xp - viewer.xp + 1) : null };
}

/** All-time rank, 1 to BOARD_DEPTH; null when not on the board or below it. */
export async function rankForUser(userId: number, now = Date.now()): Promise<number | null> {
  return (await boardStanding(userId, "all-time", now)).rank;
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
const SEASON_SQL = {
  course: {
    board: `SELECT ${SEASON_ROW_COLUMNS} FROM user_season_course_xp s JOIN user_learning_stats u ON u.user_id = s.user_id
      WHERE s.season_id = ? AND s.course_id = ? AND s.xp > 0 AND u.eligible = 1 ${SEASON_ORDER} LIMIT ?`,
  },
  overall: {
    board: `SELECT ${SEASON_ROW_COLUMNS} FROM user_season_xp s JOIN user_learning_stats u ON u.user_id = s.user_id
      WHERE s.season_id = ? AND s.xp > 0 AND u.eligible = 1 ${SEASON_ORDER} LIMIT ?`,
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

/** A learner's season rank, 1 to BOARD_DEPTH; null when not on the board or below it. */
export async function seasonRankForUser(userId: number, board: SeasonBoard, now = Date.now()): Promise<number | null> {
  return (await boardStanding(userId, board, now)).rank;
}

/**
 * A season board's first LEADERBOARD_TOP from its stored snapshot (rebuilt
 * hourly, kept clear of hidden, erased and renamed learners by 0040's
 * triggers); empty for an unknown season or course.
 */
export async function seasonLeaderboardSnapshot(board: SeasonBoard, now = Date.now()) {
  const checked = checkedBoard(board);
  if (!checked) return { rows: [] as SeasonBoardRow[], ...boardTiming(undefined, now) };
  const stored = await storedBoard(targetKey(checked), Math.floor(now / LEADERBOARD_REFRESH_MS));
  const rows: SeasonBoardRow[] = [...((stored?.entries ?? []) as SeasonEntry[])]
    .sort(seasonOrder)
    .slice(0, LEADERBOARD_TOP)
    .map((row, index) => ({ ...row, position: index + 1 }));
  return { rows, ...boardTiming(stored?.builtAt, now) };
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
 * A caller that already holds the learner's users row (the session) passes
 * its goal, which saves re-reading that row.
 */
export async function dailyGoalProgress(userId: number, knownGoal?: number) {
  const goal = knownGoal ?? (await getUserById(userId))?.dailyGoal ?? 2;
  const done = await getDailyGoalCount(userId);
  return { goal, done, met: done >= goal, pct: Math.min(100, (done / goal) * 100) };
}

/** The streak and today's goal, as the lesson page shows them after a completion. */
export type LessonMomentum = { streak: number; goal: number; done: number; met: boolean; pct: number };

/**
 * Display only: the dashboard's streak and daily-goal figures, read on the
 * request's display session (never a primary read of its own).
 */
export async function lessonMomentum(userId: number, goal: number): Promise<LessonMomentum> {
  const { streak, done } = await readStreakAndGoalCount(userId);
  return { streak, goal, done, met: done >= goal, pct: Math.min(100, (done / goal) * 100) };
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

/**
 * Leaderboard privacy (improvement guide WI-22, migration 0043; owner change
 * 2026-12-12). Boards show a learner's public name (first name and last
 * initial, src/lib/public-name.ts), never their username, since a username is
 * enough to share files with someone, and never their full name. The names of
 * the rows a page shows are read here at display time, on primary, so a rename
 * reaches every board at once.
 */
export async function boardNames(userIds: readonly number[]): Promise<Map<number, string>> {
  const ids = [...new Set(userIds.filter((id) => Number.isSafeInteger(id) && id > 0))].slice(0, 90);
  if (!ids.length) return new Map();
  const rows = await rawAll<{ id: number; name: string | null }>(
    `SELECT id, name FROM users WHERE id IN (${ids.map(() => "?").join(", ")})`,
    ...ids,
  );
  return new Map(rows.map((row) => [row.id, publicName(row.name)]));
}

/** Whether the learner chose to leave the leaderboards (an administrator's hide is separate). */
export async function leaderboardHiddenFor(userId: number): Promise<boolean> {
  const row = await rawGet<{ hidden: number }>("SELECT hidden FROM leaderboard_preferences WHERE user_id = ?", userId);
  return row?.hidden === 1;
}

/**
 * The learner's own choice. Migration 0043's triggers fold it into
 * user_learning_stats.included in the same write, so leaving removes them
 * from every stored board at once; rejoining shows at the next hourly rebuild.
 */
export async function setLeaderboardHidden(userId: number, hidden: boolean): Promise<void> {
  await rawRun(
    `INSERT INTO leaderboard_preferences (user_id, hidden, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET hidden = excluded.hidden, updated_at = excluded.updated_at`,
    userId, hidden ? 1 : 0, Date.now(),
  );
}

/** How long one Worker isolate reuses the weekly lesson count before reading it again. */
export const WEEKLY_COUNT_TTL = 10 * 60_000;
let weeklyCount: { value: number; at: number } | null = null;

/**
 * Lessons completed by all learners in the last seven UTC days, today included,
 * from the hourly summary rows (at most seven rows read). A display number for
 * Home only (WI-9c): it reads through the request's read session, and one
 * isolate reuses it for ten minutes, so it may trail the summary job a little.
 */
export async function weeklyLessonCompletions(at = Date.now()): Promise<number> {
  if (weeklyCount && at - weeklyCount.at < WEEKLY_COUNT_TTL) return weeklyCount.value;
  const row = await rawReadGet<{ n: number | null }>(
    `SELECT SUM(lessons) AS n FROM daily_activity_stats WHERE date>=date(?/1000,'unixepoch')`,
    at - 6 * DAY,
  );
  weeklyCount = { value: Number(row?.n ?? 0), at };
  return weeklyCount.value;
}

/** Test seam: forget the cached weekly count. */
export function resetWeeklyCountCache(): void {
  weeklyCount = null;
}
