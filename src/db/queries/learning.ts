/** Server-only learning data access. See docs/ARCHITECTURE.md for consistency boundaries. */
import "server-only";
import { getDb, rawGet, rawRun, rawAll, rawBatch } from "@/db/client";
import { notes, achievements } from "@/db/schema";
import type { ProgressSnapshot, QuizAttempt } from "@/lib/scoring";
import { and, eq, desc } from "drizzle-orm";
import { assessmentReviewStats } from "@/lib/assessment";
import { ACHIEVEMENTS, ACHIEVEMENT_STATS, RETIRED_ACHIEVEMENTS, badgeReads, bestFinalRatio } from "@/lib/achievements";
import type { AchievementStats } from "@/lib/achievements";
import { MODULES } from "@/content";
import { FINAL_PASS_RATIO } from "@/lib/assessment-contract";
import { now } from "./shared";
import { exerciseProgress, lessonStates, quizBests, streakForUser, xpForUser } from "./analytics";
import { getPlaygroundRunCount } from "@/db/summary-queries";

/** lessonId → moduleId, built once from the content bundle. */
const LESSON_MODULE = new Map<string, string>(
  MODULES.flatMap((courseModule) =>
    courseModule.lessons.map(
      (lesson) => [lesson.id, courseModule.id] as const,
    ),
  ),
);

const moduleIdForLesson = (lessonId: string): string =>
  LESSON_MODULE.get(lessonId) ?? "unknown";

/* --------------------------------------------------------------- activity */

export { logActivity } from "./activity";

/* --------------------------------------------------------------- progress */

export async function markLessonViewed(
  userId: number,
  lessonId: string,
  completed?: boolean,
): Promise<boolean> {
  if (!LESSON_MODULE.has(lessonId)) throw new Error("Unknown curriculum lesson");
  const stamp = now();
  if (completed === true) {
    // The winning transition alone returns a row, even with D1 trigger writes.
    const changed = await rawGet<{ id: number }>(
      `INSERT INTO lesson_progress(user_id,lesson_id,module_id,completed,viewed_at,completed_at)
       VALUES(?,?,?,1,?,?) ON CONFLICT(user_id,lesson_id) DO UPDATE SET
       completed=1,viewed_at=MAX(lesson_progress.viewed_at,excluded.viewed_at),
       completed_at=COALESCE(lesson_progress.completed_at,excluded.completed_at)
       WHERE lesson_progress.completed=0 RETURNING id`,
      userId, lessonId, moduleIdForLesson(lessonId), stamp, stamp,
    );
    return changed !== undefined;
  }
  if (completed === undefined) {
    // A plain view sets only `viewed_at`. Naming `completed` in the SET list,
    // even unchanged, fires every `AFTER UPDATE OF completed` trigger (P: 12 W
    // a view); this form fires only the daily-activity view trigger.
    await rawRun(
      `INSERT INTO lesson_progress(user_id,lesson_id,module_id,completed,viewed_at,completed_at)
       VALUES(?,?,?,0,?,NULL) ON CONFLICT(user_id,lesson_id) DO UPDATE SET
       viewed_at=MAX(lesson_progress.viewed_at,excluded.viewed_at)`,
      userId, lessonId, moduleIdForLesson(lessonId), stamp,
    );
    return false;
  }
  // Marking incomplete resets the completion; it never writes a stale completion value.
  await rawRun(
    `INSERT INTO lesson_progress(user_id,lesson_id,module_id,completed,viewed_at,completed_at)
     VALUES(?,?,?,0,?,NULL) ON CONFLICT(user_id,lesson_id) DO UPDATE SET
     viewed_at=MAX(lesson_progress.viewed_at,excluded.viewed_at),
     completed=0,completed_at=NULL`,
    userId, lessonId, moduleIdForLesson(lessonId), stamp,
  );
  return false;
}

export async function recordExercise(input: {
  userId: number;
  lessonId: string;
  passed: boolean;
  hintsUsed: number;
  code: string;
}): Promise<boolean> {
  void input;
  return Promise.reject(new Error("Client-graded exercises are retired; submit a practice attempt through the learning action"));
}

/** @deprecated Client-controlled score persistence is permanently disabled. */
export async function recordQuiz(_input: unknown): Promise<QuizAttempt> {
  void _input;
  return Promise.reject(new Error("Use createQuizAttempt/finalizeQuizAttempt from lib/assessment."));
}

/* --------------------------------------------------------- notes & saves */
// `notes.lesson_id` holds a note key (src/lib/note-context.ts): a lesson id,
// `module:<id>`, `course:<id>` or `general`. The column name predates the dock.

export async function getNote(userId: number, lessonId: string): Promise<string> {
  const row = await (await getDb()).select()
    .from(notes)
    .where(and(eq(notes.userId, userId), eq(notes.lessonId, lessonId)))
    .get();
  return row?.body ?? "";
}

/**
 * Writing an empty note deletes it, so the notebook never fills with blanks.
 * Returns what happened, so callers sync note badges only when a note is new
 * (editing or deleting one can never earn a badge).
 */
export async function saveNote(userId: number, lessonId: string, body: string): Promise<"created" | "updated" | "deleted"> {
  const trimmed = body.trim();
  if (!trimmed) {
    await (await getDb()).delete(notes)
      .where(and(eq(notes.userId, userId), eq(notes.lessonId, lessonId)))
      .run();
    return "deleted";
  }
  const stamp = now();
  // Insert first: only a new note returns a row. An existing note is updated
  // in place; if it was deleted between the two statements, insert again.
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const created = await rawGet<{ id: number }>(
      `INSERT INTO notes(user_id,lesson_id,body,updated_at) VALUES(?,?,?,?)
       ON CONFLICT(user_id,lesson_id) DO NOTHING RETURNING id`,
      userId, lessonId, trimmed, stamp,
    );
    if (created) return "created";
    const updated = await rawRun("UPDATE notes SET body=?,updated_at=? WHERE user_id=? AND lesson_id=?", trimmed, stamp, userId, lessonId);
    if (updated > 0) return "updated";
  }
  throw new Error("Note could not be saved");
}

/** Number of notes a learner has written, counted in SQL rather than by loading bodies. */
export async function countNotes(userId: number): Promise<number> {
  return (await rawGet<{ n: number }>("SELECT COUNT(*) AS n FROM notes WHERE user_id=?", userId))?.n ?? 0;
}

export async function listNotes(userId: number) {
  return await (await getDb()).select()
    .from(notes)
    .where(eq(notes.userId, userId))
    .orderBy(desc(notes.updatedAt))
    .all();
}

/* -------------------------------------------------------------- reviews */

/**
 * Files every wrong answer from a finished quiz into the review queue.
 *
 * Only lesson quizzes are queued: module and final exams draw their questions
 * from the lesson pools, so queuing those too would double-file the same card
 * under a different scope.
 */
/** @deprecated Only server-finalized assessments may populate the review queue. */
export async function queueMissedQuestions(..._input: unknown[]): Promise<void> {
  void _input;
  return Promise.reject(new Error("Review cards are created atomically by verified assessment finalization"));
}

/** @deprecated Use dueAssessmentReviews to enforce stable IDs and curriculum revision. */
export async function dueReviews(..._input: unknown[]): Promise<void> {
  void _input;
  return Promise.reject(new Error("Use dueAssessmentReviews from lib/assessment"));
}

export async function reviewStats(userId: number) {
  return await assessmentReviewStats(userId);
}

/** Applies one graded review and returns the new schedule. */
/** @deprecated Review booleans are not trusted; use finalizeReview with a selected option and revision. */
export async function gradeReview(..._input: unknown[]): Promise<void> {
  void _input;
  return Promise.reject(new Error("Use finalizeReview from lib/assessment."));
}

/* --------------------------------------------------------- achievements */

export async function listAchievements(userId: number) {
  return await (await getDb()).select()
    .from(achievements)
    .where(eq(achievements.userId, userId))
    .all();
}

type StatKey = keyof AchievementStats;
const NO_LESSONS: ProgressSnapshot["lessons"] = {};
const NO_EXERCISES: ProgressSnapshot["exercises"] = {};
const NO_QUIZZES: ProgressSnapshot["quizzes"] = {};

/**
 * The counters badge predicates read. `needed` names the stats to load; the
 * others stay zero and must not be evaluated. The parts are independent and
 * cached per request, so they run together and a page that also shows
 * progress reads each part once.
 */
export async function achievementStats(userId: number, needed: ReadonlySet<StatKey> = new Set(ACHIEVEMENT_STATS)): Promise<AchievementStats> {
  const want = (...keys: StatKey[]) => keys.some((key) => needed.has(key));
  const [lessons, exercises, quizBestRows, xp, streak, reviews, playgroundRuns, notesWritten] = await Promise.all([
    want("lessonsCompleted", "modulesCompleted") ? lessonStates(userId) : NO_LESSONS,
    want("exercisesPassed") ? exerciseProgress(userId) : NO_EXERCISES,
    want("quizzesTaken", "perfectQuizzes", "finalExamPassed") ? quizBests(userId) : NO_QUIZZES,
    want("xp") ? xpForUser(userId) : 0,
    want("streak") ? streakForUser(userId) : 0,
    want("reviewsCleared") ? reviewStats(userId) : { reviewsCleared: 0 },
    want("playgroundRuns") ? getPlaygroundRunCount(userId) : 0,
    want("notesWritten") ? countNotes(userId) : 0,
  ]);
  const quizzes = Object.values(quizBestRows);
  const finalRatio = bestFinalRatio(quizBestRows);
  return {
    lessonsCompleted: Object.values(lessons).filter((l) => l.completed).length,
    // These badges are explicitly labelled practice; they award no mastery XP.
    exercisesPassed: Object.values(exercises).filter((exercise) => exercise.passed).length,
    quizzesTaken: quizzes.length,
    perfectQuizzes: quizzes.filter((q) => q.best > 0 && q.best === q.total).length,
    modulesCompleted: MODULES.filter((courseModule) =>
      courseModule.lessons.every((lesson) => lessons[lesson.id]?.completed),
    ).length,
    finalExamPassed: finalRatio >= FINAL_PASS_RATIO,
    finalExamScore: Math.round(finalRatio * 100),
    streak,
    xp,
    reviewsCleared: reviews.reviewsCleared,
    notesWritten,
    playgroundRuns,
  };
}

async function insertEarned(userId: number, codes: string[]): Promise<string[]> {
  if (codes.length === 0) return [];
  const fresh = await rawAll<{ code: string }>(
    `INSERT INTO achievements(user_id,code,earned_at)
     SELECT ?,value,? FROM json_each(?) WHERE 1
     ON CONFLICT(user_id,code) DO NOTHING RETURNING code`,
    userId, now(), JSON.stringify(codes),
  );
  return fresh.map((achievement) => achievement.code);
}

/**
 * Re-evaluates every badge and inserts the newly earned ones. The achievements
 * page uses this, with the stats it already read, so a badge added to the list
 * later is still awarded retroactively. Running it twice is harmless.
 */
export async function syncAchievements(userId: number, known?: AchievementStats): Promise<string[]> {
  const stats = known ?? await achievementStats(userId);
  return insertEarned(userId, ACHIEVEMENTS.filter((achievement) => achievement.earned(stats)).map((achievement) => achievement.code));
}

/**
 * The badge check after a learning write (Phase 8, S12). `moved` names the
 * stats that write can change. It reads the learner's earned codes first (one
 * indexed query), keeps only the unearned badges that read a moved stat, and
 * loads just the stats those badges need, so a learner who already holds every
 * reachable badge pays one small read and nothing else. The predicates are the
 * same as the full sync, so a badge is never awarded early or skipped; a badge
 * missed by a failed check is still awarded by the next write that moves its
 * stat, or by the achievements page.
 */
export async function syncAchievementsFor(userId: number, moved: readonly StatKey[]): Promise<string[]> {
  const earned = new Set((await rawAll<{ code: string }>("SELECT code FROM achievements WHERE user_id=?", userId)).map((row) => row.code));
  const open = ACHIEVEMENTS.filter((achievement) => !earned.has(achievement.code) && badgeReads(achievement).some((key) => moved.includes(key)));
  if (open.length === 0) return [];
  const stats = await achievementStats(userId, new Set(open.flatMap(badgeReads)));
  return insertEarned(userId, open.filter((achievement) => achievement.earned(stats)).map((achievement) => achievement.code));
}

/** Every earnable badge, plus each retired badge this learner already holds. */
export async function achievementStatsFor(userId: number) {
  const earned = await listAchievements(userId);
  const held = new Set(earned.map((row) => row.code));
  return { earned, all: [...ACHIEVEMENTS, ...RETIRED_ACHIEVEMENTS.filter((achievement) => held.has(achievement.code))] };
}
