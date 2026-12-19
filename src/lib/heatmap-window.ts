const DAY_MS = 86_400_000;

/** Midnight UTC of the day that holds `stamp`. */
const utcDayStart = (stamp: number) => {
  const day = new Date(stamp);
  return Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate());
};

/**
 * The first day of the activity heatmap (a UTC day start). A new learner's
 * squares start on the day they joined, so their first `days` days fill in
 * from the left. Once the account is older than that, the window moves on and
 * ends today, so the latest activity always shows.
 */
export function heatmapWindowStart(createdAt: number, days: number, now = Date.now()): number {
  const joined = utcDayStart(createdAt);
  const latest = utcDayStart(now) - (days - 1) * DAY_MS;
  return Math.max(joined, latest);
}
