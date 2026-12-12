/**
 * The weekly learner count on Home (WI-9c). Off unless HOME_WEEKLY_COUNT_MIN
 * holds a whole number of at least 1, and then shown only once the lessons
 * completed in the last seven days reach it, because a small number makes the
 * site look quiet (guide v6, owner decision 2026-12-12; suggested minimum 500).
 * Pure, so tests and the page share one rule.
 */

/** The minimum from the setting, or null when the count is switched off. */
export function weeklyCountMinimum(setting: string | undefined): number | null {
  const value = (setting ?? "").trim();
  if (!/^\d{1,7}$/.test(value)) return null;
  const minimum = Number(value);
  return minimum >= 1 ? minimum : null;
}

/** The sentence Home shows, or null when it stays hidden. */
export function weeklyCountLine(lessons: number, minimum: number | null): string | null {
  if (minimum === null || !Number.isSafeInteger(lessons) || lessons < minimum) return null;
  return `${lessons.toLocaleString("en-US")} ${lessons === 1 ? "lesson" : "lessons"} completed on PyLabs in the last 7 days.`;
}
