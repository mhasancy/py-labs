/** Server-only learning data access. See docs/ARCHITECTURE.md for consistency boundaries. */
import "server-only";
import { getDb, rawGet, rawRun, rawAll, rawBatch } from "@/db/client";
import { activity, notes, bookmarks, achievements } from "@/db/schema";
import type { QuizAttempt } from "@/lib/scoring";
import { and, eq, desc } from "drizzle-orm";
import { assessmentReviewStats } from "@/lib/assessment";
import { ACHIEVEMENTS } from "@/lib/achievements";
import type { AchievementStats } from "@/lib/achievements";
import { MODULES } from "@/content";
import { FINAL_PASS_RATIO } from "@/lib/assessment-contract";
import { now } from "./shared";
import { progressSnapshot } from "./analytics";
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

export async function logActivity(
  userId: number | null,
  kind: string,
  detail = "",
): Promise<void> {
  await (await getDb()).insert(activity).values({ userId, kind, detail, createdAt: now() }).run();
}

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
  // A view changes only its timestamp; it never writes a stale completion value.
  await rawRun(
    `INSERT INTO lesson_progress(user_id,lesson_id,module_id,completed,viewed_at,completed_at)
     VALUES(?,?,?,0,?,NULL) ON CONFLICT(user_id,lesson_id) DO UPDATE SET
     viewed_at=MAX(lesson_progress.viewed_at,excluded.viewed_at),
     completed=CASE WHEN ?=1 THEN 0 ELSE lesson_progress.completed END,
     completed_at=CASE WHEN ?=1 THEN NULL ELSE lesson_progress.completed_at END`,
    userId, lessonId, moduleIdForLesson(lessonId), stamp,
    completed === false ? 1 : 0, completed === false ? 1 : 0,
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

/**
 * Primary read: has the learner completed every one of these lessons and
 * finalized a verified quiz for each? Gates module labs (see practice-lock).
 */
/** Primary read: it gates a lesson quiz, so it never comes from a read replica. */
export async function isLessonCompleted(userId: number, lessonId: string): Promise<boolean> {
  const row = await rawGet<{ completed: number }>(
    "SELECT completed FROM lesson_progress WHERE user_id = ? AND lesson_id = ?",
    userId, lessonId,
  );
  return row?.completed === 1 || (await lessonTimerOffIds(userId)).includes(lessonId);
}

export async function lessonsAndQuizzesComplete(userId: number, lessonIds: readonly string[]): Promise<boolean> {
  if (lessonIds.length === 0) return true;
  if (lessonIds.length > 40) throw new RangeError("Too many lessons for one check");
  // Timer-off lessons waive both the completion and the quiz requirement.
  const off = new Set(await lessonTimerOffIds(userId));
  const needCompleted = lessonIds.filter((id) => !off.has(id));
  if (needCompleted.length === 0) return true;
  const marks = needCompleted.map(() => "?").join(",");
  const row = await rawGet<{ lessons: number; quizzes: number }>(
    `SELECT
       (SELECT COUNT(DISTINCT lesson_id) FROM lesson_progress WHERE user_id = ? AND completed = 1 AND lesson_id IN (${marks})) AS lessons,
       (SELECT COUNT(*) FROM learning_quiz_best WHERE user_id = ? AND scope = 'lesson' AND target_id IN (${marks})) AS quizzes`,
    userId, ...needCompleted, userId, ...needCompleted,
  );
  return row?.lessons === needCompleted.length && row?.quizzes === needCompleted.length;
}

export async function getNote(userId: number, lessonId: string): Promise<string> {
  const row = await (await getDb()).select()
    .from(notes)
    .where(and(eq(notes.userId, userId), eq(notes.lessonId, lessonId)))
    .get();
  return row?.body ?? "";
}

/** Writing an empty note deletes it, so the notebook never fills with blanks. */
export async function saveNote(userId: number, lessonId: string, body: string): Promise<void> {
  const trimmed = body.trim();
  if (!trimmed) {
    await (await getDb()).delete(notes)
      .where(and(eq(notes.userId, userId), eq(notes.lessonId, lessonId)))
      .run();
    return;
  }
  await (await getDb()).insert(notes)
    .values({ userId, lessonId, body: trimmed, updatedAt: now() })
    .onConflictDoUpdate({
      target: [notes.userId, notes.lessonId],
      set: { body: trimmed, updatedAt: now() },
    })
    .run();
}

export async function listNotes(userId: number) {
  return await (await getDb()).select()
    .from(notes)
    .where(eq(notes.userId, userId))
    .orderBy(desc(notes.updatedAt))
    .all();
}

export type BookmarkKind = "lesson" | "reference" | "cheatsheet";

/** Returns the state after the toggle, so the caller can render immediately. */
export async function toggleBookmark(
  userId: number,
  kind: BookmarkKind,
  targetId: string,
): Promise<boolean> {
  const existing = await (await getDb()).select()
    .from(bookmarks)
    .where(
      and(
        eq(bookmarks.userId, userId),
        eq(bookmarks.kind, kind),
        eq(bookmarks.targetId, targetId),
      ),
    )
    .get();

  if (existing) {
    await (await getDb()).delete(bookmarks).where(eq(bookmarks.id, existing.id)).run();
    return false;
  }
  await (await getDb()).insert(bookmarks)
    .values({ userId, kind, targetId, createdAt: now() })
    .run();
  return true;
}

export async function isBookmarked(
  userId: number,
  kind: BookmarkKind,
  targetId: string,
): Promise<boolean> {
  return Boolean(
    await (await getDb()).select({ id: bookmarks.id })
      .from(bookmarks)
      .where(
        and(
          eq(bookmarks.userId, userId),
          eq(bookmarks.kind, kind),
          eq(bookmarks.targetId, targetId),
        ),
      )
      .get(),
  );
}

export async function listBookmarks(userId: number) {
  return await (await getDb()).select()
    .from(bookmarks)
    .where(eq(bookmarks.userId, userId))
    .orderBy(desc(bookmarks.createdAt))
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

/**
 * Re-evaluates every badge and inserts the newly earned ones.
 *
 * Called after any progress write. Because each predicate reads a snapshot
 * rather than an event, running it twice is harmless and a badge can be added to
 * the list later and still be awarded retroactively.
 */
export async function syncAchievements(userId: number): Promise<string[]> {
  const snapshot = await progressSnapshot(userId);
  const quizzes = Object.values(snapshot.quizzes);
  const reviews = await reviewStats(userId);

  const modulesCompleted = MODULES.filter((courseModule) =>
    courseModule.lessons.every(
      (lesson) => snapshot.lessons[lesson.id]?.completed,
    ),
  ).length;

  const playgroundRuns = await getPlaygroundRunCount(userId);

  const stats: AchievementStats = {
    lessonsCompleted: Object.values(snapshot.lessons).filter((l) => l.completed)
      .length,
    // These badges are explicitly labelled practice; they award no mastery XP.
    exercisesPassed: Object.values(snapshot.exercises).filter((exercise) => exercise.passed).length,
    quizzesTaken: quizzes.length,
    perfectQuizzes: quizzes.filter((q) => q.best > 0 && q.best === q.total)
      .length,
    modulesCompleted,
    finalExamPassed: Boolean(
      snapshot.quizzes["final:all"] &&
      snapshot.quizzes["final:all"].best /
        snapshot.quizzes["final:all"].total >=
        FINAL_PASS_RATIO,
    ),
    streak: snapshot.streak,
    xp: snapshot.xp,
    reviewsCleared: reviews.reviewsCleared,
    notesWritten: (await listNotes(userId)).length,
    playgroundRuns,
  };

  const eligible = ACHIEVEMENTS.filter((achievement) => achievement.earned(stats)).map((achievement) => achievement.code);
  if (eligible.length === 0) return [];
  const fresh = await rawAll<{ code: string }>(
    `INSERT INTO achievements(user_id,code,earned_at)
     SELECT ?,value,? FROM json_each(?) WHERE 1
     ON CONFLICT(user_id,code) DO NOTHING RETURNING code`,
    userId, now(), JSON.stringify(eligible),
  );
  return fresh.map((achievement) => achievement.code);
}

export async function achievementStatsFor(userId: number) {
  return { earned: await listAchievements(userId), all: ACHIEVEMENTS };
}

/* ------------------------------------------------------- admin timer switch */

/** Lesson ids whose study timer an admin turned off for this learner. */
export async function lessonTimerOffIds(userId: number): Promise<string[]> {
  const rows = await rawAll<{ lesson_id: string }>(
    `SELECT lesson_id FROM user_lesson_timer_off WHERE user_id = ?`,
    userId,
  );
  return rows.map((row) => row.lesson_id);
}

export async function setLessonTimerOff(userId: number, lessonId: string, off: boolean): Promise<void> {
  if (off) {
    await rawRun(
      `INSERT INTO user_lesson_timer_off (user_id, lesson_id, created_at) VALUES (?, ?, ?)
       ON CONFLICT(user_id, lesson_id) DO NOTHING`,
      userId,
      lessonId,
      now(),
    );
  } else {
    await rawRun(`DELETE FROM user_lesson_timer_off WHERE user_id = ? AND lesson_id = ?`, userId, lessonId);
  }
}

/** Bulk form of setLessonTimerOff; bounded atomic batches of one statement per lesson. */
export async function setLessonTimersOff(userId: number, lessonIds: readonly string[], off: boolean): Promise<void> {
  const ts = now();
  const statements = lessonIds.map((lessonId) =>
    off
      ? {
          sql: `INSERT INTO user_lesson_timer_off (user_id, lesson_id, created_at) VALUES (?, ?, ?)
                ON CONFLICT(user_id, lesson_id) DO NOTHING`,
          params: [userId, lessonId, ts],
        }
      : { sql: `DELETE FROM user_lesson_timer_off WHERE user_id = ? AND lesson_id = ?`, params: [userId, lessonId] },
  );
  for (let i = 0; i < statements.length; i += 100) await rawBatch(statements.slice(i, i + 100));
}
