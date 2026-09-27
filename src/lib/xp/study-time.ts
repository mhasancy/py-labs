import { XP_VALUES, lessonCompletionXp, type TimerKey } from "./contracts";
export { lessonCompletionXp };

/**
 * Every study-timer duration, in one place. Browser timers, their labels and
 * the server's timer-XP check all read these functions.
 *
 * Full targets:
 * - a lesson asks for LESSON_ACTIVE_FRACTION of its listed `minutes` (set per
 *   lesson in the curriculum content);
 * - the cheat-sheet timer asks for XP_VALUES.CHEAT_SHEET_MINUTES (2 min);
 * - the docs timer asks for XP_VALUES.DOCS_MINUTES (2 min).
 *
 * While lessons are being tested, every target is capped at
 * NEXT_PUBLIC_STUDY_TIMER_MAX_SECONDS (default 30). Set it to 0 to use the full
 * targets. It is a build input, so the browser and the server read the same
 * value; rebuild after changing it.
 */
export const LESSON_ACTIVE_FRACTION = 0.9;
export const DEFAULT_STUDY_TIMER_MAX_SECONDS = 30;

/** The configured cap in seconds, or null when the full targets apply. */
export function studyTimerMaxSeconds(): number | null {
  const raw = process.env.NEXT_PUBLIC_STUDY_TIMER_MAX_SECONDS?.trim();
  if (!raw) return DEFAULT_STUDY_TIMER_MAX_SECONDS;
  const value = Number(raw);
  if (value === 0) return null;
  // An unreadable value keeps today's behaviour rather than removing the cap.
  return Number.isInteger(value) && value >= 30 && value <= 3_600 ? value : DEFAULT_STUDY_TIMER_MAX_SECONDS;
}

function capped(seconds: number): number {
  const max = studyTimerMaxSeconds();
  return max === null ? seconds : Math.min(seconds, max);
}

/** Minutes of active study a lesson asks for, uncapped. It is also the lesson's XP (+1 per minute). */
export function lessonStudyMinutes(lessonMinutes: number | undefined): number {
  return Math.max(1, Math.ceil((lessonMinutes ?? 5) * LESSON_ACTIVE_FRACTION));
}

export function lessonRequiredSeconds(lessonMinutes: number | undefined): number {
  return capped(lessonStudyMinutes(lessonMinutes) * 60);
}

export function timerRequiredSeconds(key: TimerKey): number {
  const minutes = key === "cheatsheet" ? XP_VALUES.CHEAT_SHEET_MINUTES : XP_VALUES.DOCS_MINUTES;
  return capped(minutes * 60);
}

/** "3 min", or "90 sec" below a minute; for labels next to a timer. */
export function studyTimeLabel(seconds: number): string {
  return seconds % 60 === 0 ? `${seconds / 60} min` : seconds < 60 ? `${seconds} sec` : `${(seconds / 60).toFixed(1)} min`;
}
