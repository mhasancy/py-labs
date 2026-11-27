/**
 * Spaced repetition for missed quiz questions.
 *
 * Design: a Leitner box ladder, not SM-2. The intervals below are fixed per box,
 * so a question's whole schedule is recoverable from one small integer. SM-2's
 * per-item ease factor needs a grade scale (again / hard / good / easy) to be
 * meaningful, and a multiple-choice question only yields right or wrong — the
 * extra state would be noise. Correct promotes one box, wrong drops straight
 * back to box 0, which is the behaviour a learner can predict.
 *
 * The evidence for spacing itself is strong: distributing practice over time
 * outperforms massing it for durable retention, and retrieval practice beats
 * re-reading. See Latimier et al. (2021) on spacing schedules
 * (https://pmc.ncbi.nlm.nih.gov/articles/PMC6760123/) and Pastötter & Bäuml
 * (2014) on testing effects (https://pmc.ncbi.nlm.nih.gov/articles/PMC3983480/).
 */

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** Box index → wait before the question is due again. */
export const INTERVALS = [
  10 * 60_000, // box 0: ten minutes, same session
  4 * HOUR, // box 1: later today
  DAY, // box 2: tomorrow
  3 * DAY,
  7 * DAY,
  16 * DAY,
  35 * DAY, // box 6: retired for practical purposes
] as const;

export const MASTERED_BOX = INTERVALS.length - 1;

export function intervalLabel(box: number): string {
  const ms = INTERVALS[Math.min(box, MASTERED_BOX)];
  if (ms < HOUR) return `${Math.round(ms / 60_000)} min`;
  if (ms < DAY) {
    const hours = Math.round(ms / HOUR);
    return `${hours} ${hours === 1 ? "hour" : "hours"}`;
  }
  const days = Math.round(ms / DAY);
  return `${days} ${days === 1 ? "day" : "days"}`;
}

/**
 * Next scheduling state after a review.
 *
 * `at` is passed in rather than read from the clock so the caller can schedule a
 * whole batch against one timestamp, and so this stays testable.
 */
export function schedule(
  current: { box: number; lapses: number; reviews: number },
  correct: boolean,
  at: number = Date.now(),
): {
  box: number;
  dueAt: number;
  lapses: number;
  reviews: number;
  lastResult: number;
} {
  const box = correct ? Math.min(current.box + 1, MASTERED_BOX) : 0;
  return {
    box,
    dueAt: at + INTERVALS[box],
    lapses: current.lapses + (correct ? 0 : 1),
    reviews: current.reviews + 1,
    lastResult: correct ? 1 : 0,
  };
}

/** A question is treated as learned once it has survived the long intervals. */
export const isMastered = (box: number) => box >= MASTERED_BOX;
