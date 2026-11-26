/**
 * Season badges (XP_SEASONS_PLAN.md section 4, rewards; phase X5).
 * Client-safe: no server imports.
 *
 * A badge is a view of a closed season's final standings, not a stored award:
 * the X4 archives hold each learner's final rank per course, and the tier is
 * read from that rank when a page is shown. No XP is attached. A learner gets
 * at most one badge per course board per season, the best tier that applies:
 *
 *   top 3    final rank 1 to 3
 *   top 10   final rank 4 to 10
 *   top 10%  final rank within the first tenth of the board (rounded up)
 *
 * The board size is its highest final rank, which is the number of learners
 * ranked at close. Archive ranks are never renumbered; if the learners at the
 * very bottom are later erased the size can only shrink, so the 10% line only
 * gets stricter, never looser.
 */

export const SEASON_BADGE_TIERS = ["top3", "top10", "top10pct"] as const;
export type SeasonBadgeTier = (typeof SEASON_BADGE_TIERS)[number];

export const SEASON_BADGE_LABELS: Record<SeasonBadgeTier, string> = {
  top3: "Top 3",
  top10: "Top 10",
  top10pct: "Top 10%",
};

/** The best tier for a final rank on a board of `entrants` learners, or null. */
export function seasonBadgeTier(rank: number, entrants: number): SeasonBadgeTier | null {
  if (!Number.isSafeInteger(rank) || rank < 1) return null;
  if (rank <= 3) return "top3";
  if (rank <= 10) return "top10";
  const size = Number.isSafeInteger(entrants) ? Math.max(entrants, rank) : rank;
  return rank <= Math.ceil(size / 10) ? "top10pct" : null;
}
