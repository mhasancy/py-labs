/**
 * Streak freezes (WI-23, approved 2026-12-12). Pure: no database, no clock.
 *
 * A learner earns one freeze each time their run reaches 7, 14, 21 ... days,
 * holding at most 2. A freeze is used by itself to cover one missed day inside
 * a run, and a covered day counts toward the streak and its badges. Two missed
 * days in a row still end the run; a freeze spent on the first of them is given
 * back. Freezes are never bought and pay no XP.
 *
 * Days are UTC calendar days ("YYYY-MM-DD"), the boundary the streak has always
 * used. Only complete days (before today) are replayed; today can only add one.
 */

export const FREEZE_EVERY_DAYS = 7;
export const MAX_FREEZES = 2;
/** Covered dates kept for display and for giving a freeze back. */
const KEEP_USED = 10;
/** Longest stretch replayed in one read; a longer absence restarts from history. */
export const REPLAY_WINDOW_DAYS = 62;

export type FreezeState = {
  available: number;
  /** Covered days, oldest first. */
  usedDates: string[];
  /** Last complete day already replayed, or null before the first replay. */
  checkedDay: string | null;
  /** Run length through checkedDay, covered days included. */
  runDays: number;
};

export type StreakResult = {
  streak: number;
  state: FreezeState;
  /** True when the state differs from the input and should be saved. */
  changed: boolean;
};

const DAY_MS = 86_400_000;
export function shiftDay(day: string, by: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + by * DAY_MS).toISOString().slice(0, 10);
}

/**
 * Replay the complete days after state.checkedDay up to yesterday, then add today.
 * `active` must hold every active day in (checkedDay, today]; days outside it are ignored.
 */
export function replayStreak(input: FreezeState, active: ReadonlySet<string>, today: string): StreakResult {
  const yesterday = shiftDay(today, -1);
  let available = Math.min(MAX_FREEZES, Math.max(0, Math.trunc(input.available)));
  let runDays = Math.max(0, Math.trunc(input.runDays));
  const used = input.usedDates.filter((day) => /^\d{4}-\d{2}-\d{2}$/.test(day));
  let day = input.checkedDay ? shiftDay(input.checkedDay, 1) : yesterday;
  if (!input.checkedDay) runDays = 0;

  while (day <= yesterday) {
    if (active.has(day) || used.includes(day)) {
      runDays += 1;
      if (runDays % FREEZE_EVERY_DAYS === 0 && available < MAX_FREEZES) available += 1;
    } else {
      const previous = shiftDay(day, -1);
      const coveredAt = used.indexOf(previous);
      if (coveredAt !== -1) {
        // The day before was covered and this one is missed too: two missed days
        // end the run, and the freeze that could not save it is given back.
        used.splice(coveredAt, 1);
        available = Math.min(MAX_FREEZES, available + 1);
        runDays = 0;
      } else {
        const next = shiftDay(day, 1);
        const nextMissed = next <= yesterday && !active.has(next);
        if (available > 0 && runDays > 0 && !nextMissed) {
          used.push(day);
          available -= 1;
          runDays += 1;
          if (runDays % FREEZE_EVERY_DAYS === 0 && available < MAX_FREEZES) available += 1;
        } else {
          runDays = 0;
        }
      }
    }
    day = shiftDay(day, 1);
  }

  const usedDates = used.slice(-KEEP_USED);
  const checkedDay = input.checkedDay && input.checkedDay > yesterday ? input.checkedDay : yesterday;
  const state: FreezeState = { available, usedDates, checkedDay, runDays };
  const changed = state.available !== input.available
    || state.runDays !== input.runDays
    || state.checkedDay !== input.checkedDay
    || state.usedDates.join() !== input.usedDates.join();
  return { streak: runDays + (active.has(today) ? 1 : 0), state, changed };
}

/** The covered day to tell the learner about: in the current streak and the last week, or null. */
export function recentCoveredDay(state: Pick<FreezeState, "usedDates">, today: string, streak: number): string | null {
  const last = state.usedDates.at(-1);
  if (!last || last >= today || streak <= 0) return null;
  return last >= shiftDay(today, -6) && last >= shiftDay(today, -streak) ? last : null;
}

/** "Tuesday" for a UTC calendar day. */
export function weekdayName(day: string): string {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });
}

export function freezeReadyText(available: number): string | null {
  if (available <= 0) return null;
  return available === 1 ? "1 streak freeze ready" : `${available} streak freezes ready`;
}
