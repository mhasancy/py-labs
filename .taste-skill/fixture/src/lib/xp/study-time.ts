import { XP_VALUES, lessonCompletionXp, type TimerKey } from "./contracts";
export { lessonCompletionXp };

/**
 * Every study-timer duration, in one place. Browser timers, their labels and
 * the server's timer-XP check all read these functions.
 *
 * Current targets:
 * - a lesson asks for LESSON_STUDY_MINUTES of active study (3 min), regardless
 *   of the lesson's listed reading time;
 * - the cheat-sheet timer asks for XP_VALUES.CHEAT_SHEET_MINUTES (2 min);
 * - the docs timer asks for XP_VALUES.DOCS_MINUTES (2 min).
 */
export const LESSON_STUDY_MINUTES = 3;

/** Minutes of active study a lesson asks for. It is also the lesson's XP (+1 per minute). */
export function lessonStudyMinutes(): number {
  return LESSON_STUDY_MINUTES;
}

export function lessonRequiredSeconds(): number {
  return lessonStudyMinutes() * 60;
}

export function timerRequiredSeconds(key: TimerKey): number {
  const minutes = key === "cheatsheet" ? XP_VALUES.CHEAT_SHEET_MINUTES : XP_VALUES.DOCS_MINUTES;
  return minutes * 60;
}

/** "3 min", or "90 sec" below a minute; for labels next to a timer. */
export function studyTimeLabel(seconds: number): string {
  return seconds % 60 === 0 ? `${seconds / 60} min` : seconds < 60 ? `${seconds} sec` : `${(seconds / 60).toFixed(1)} min`;
}
