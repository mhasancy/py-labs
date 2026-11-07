/**
 * Leaderboard seasons (XP_SEASONS_PLAN section 4), fixed in UTC everywhere so
 * a learner near midnight lands in the same season on every page.
 *
 * - Season 0 is the launch season: from release to 31 December 2026.
 * - From 2027 there are three seasons a year: Season 1 is January to April,
 *   Season 2 is May to August, Season 3 is September to December.
 *
 * Lifetime XP never resets; only season boards start again at zero.
 */

export type Season = {
  /** Stored on every ledger award, for example "2027-S1". */
  id: string;
  label: string;
  /** First millisecond of the next season. */
  endsAt: number;
};

/** The board that sums season XP across every course. */
export const ALL_COURSES = "*";

const FIRST_YEAR = 2027;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function seasonAt(ms: number): Season {
  const date = new Date(ms);
  const year = date.getUTCFullYear();
  if (year < FIRST_YEAR) {
    return { id: `${FIRST_YEAR - 1}-S0`, label: "Season 0 (launch, to Dec 2026)", endsAt: Date.UTC(FIRST_YEAR, 0, 1) };
  }
  const index = Math.floor(date.getUTCMonth() / 4);
  return {
    id: `${year}-S${index + 1}`,
    label: `${year} Season ${index + 1} (${MONTHS[index * 4]} to ${MONTHS[index * 4 + 3]})`,
    endsAt: Date.UTC(year, (index + 1) * 4, 1),
  };
}
