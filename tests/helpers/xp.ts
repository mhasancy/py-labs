import type Database from "better-sqlite3";
import { XP_RULES } from "../../src/lib/xp/rules";

/** XP one lesson completion pays (src/lib/xp/rules.ts). */
export const LESSON_XP = XP_RULES.lessonComplete;

/**
 * Seeds a completed lesson the way the app records one since migration 0031:
 * a `lesson_progress` row plus the once-only `xp_ledger` award that
 * src/lib/xp/ledger.ts writes in the same request. No SQL trigger pays XP any
 * more, so a fixture that only inserts progress leaves the learner at 0 XP.
 */
export function completeLesson(
  db: Database.Database,
  userId: number,
  lessonId: string,
  options: { moduleId?: string; at?: number; courseId?: string | null; xp?: number } = {},
): void {
  const at = options.at ?? Date.now();
  db.prepare(
    `INSERT INTO lesson_progress(user_id, lesson_id, module_id, completed, viewed_at, completed_at)
     VALUES (?, ?, ?, 1, ?, ?)
     ON CONFLICT(user_id, lesson_id) DO UPDATE SET completed = 1, completed_at = excluded.completed_at`,
  ).run(userId, lessonId, options.moduleId ?? "basics", at, at);
  payLessonXp(db, userId, lessonId, options);
}

/** The ledger half of `completeLesson`, for fixtures that already hold the progress row. */
export function payLessonXp(
  db: Database.Database,
  userId: number,
  lessonId: string,
  options: { at?: number; courseId?: string | null; xp?: number } = {},
): void {
  db.prepare(
    `INSERT INTO xp_ledger(user_id, amount, source, target_id, course_id, idempotency_key, created_at)
     VALUES (?, ?, 'lesson', ?, ?, ?, ?) ON CONFLICT(idempotency_key) DO NOTHING`,
  ).run(userId, options.xp ?? LESSON_XP, lessonId, options.courseId ?? null, `lesson:${userId}:${lessonId}`, options.at ?? Date.now());
}
