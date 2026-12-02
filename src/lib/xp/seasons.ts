/**
 * Leaderboard season calendar (XP_SEASONS_PLAN.md section 4, phase X3).
 * Client-safe: no server imports.
 *
 * Three seasons a year, fixed in UTC:
 *   Season 1: 1 January to 30 April
 *   Season 2: 1 May to 31 August
 *   Season 3: 1 September to 31 December
 *
 * A season id is `<year>-S<n>`, for example `2027-S1`. It must match the
 * `season_id` column that migration 0030 generates on every `xp_ledger` row
 * from `created_at` (strftime in UTC, `(month + 3) / 4`), so every page and
 * every summary agree on which season an award belongs to. Bounds are
 * half-open: a season starts at its first millisecond and ends at the first
 * millisecond of the next one.
 */

export const SEASONS_PER_YEAR = 3;
export const SEASON_MONTHS = 4;

/** Years the calendar accepts; strftime('%Y') is four digits over this range. */
const MIN_YEAR = 1970;
const MAX_YEAR = 9999;

const SEASON_ID = /^(\d{4})-S([1-3])$/;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

export type SeasonId = `${number}-S${1 | 2 | 3}`;
export type Season = {
  id: SeasonId;
  year: number;
  /** 1, 2 or 3. */
  index: 1 | 2 | 3;
  /** First millisecond of the season, UTC. */
  startsAt: number;
  /** First millisecond of the next season, UTC (exclusive end). */
  endsAt: number;
};

function makeId(year: number, index: number): SeasonId {
  return `${String(year).padStart(4, "0")}-S${index}` as SeasonId;
}

function build(year: number, index: 1 | 2 | 3): Season {
  const firstMonth = (index - 1) * SEASON_MONTHS;
  return {
    id: makeId(year, index),
    year,
    index,
    startsAt: Date.UTC(year, firstMonth, 1),
    endsAt: Date.UTC(year, firstMonth + SEASON_MONTHS, 1),
  };
}

/** The season of a time in epoch milliseconds, as the ledger stamps it. */
export function seasonAt(ms: number): Season {
  if (!Number.isFinite(ms)) throw new RangeError("Invalid season time");
  const date = new Date(ms);
  const year = date.getUTCFullYear();
  if (year < MIN_YEAR || year > MAX_YEAR) throw new RangeError("Season time out of range");
  return build(year, (Math.floor(date.getUTCMonth() / SEASON_MONTHS) + 1) as 1 | 2 | 3);
}

export const seasonIdAt = (ms: number): SeasonId => seasonAt(ms).id;
export const currentSeason = (now = Date.now()): Season => seasonAt(now);

/** Parses a strict season id; anything else (including surrounding text) is null. */
export function parseSeasonId(value: unknown): Season | null {
  if (typeof value !== "string") return null;
  const match = SEASON_ID.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  if (year < MIN_YEAR || year > MAX_YEAR) return null;
  return build(year, Number(match[2]) as 1 | 2 | 3);
}

export const isSeasonId = (value: unknown): value is SeasonId => parseSeasonId(value) !== null;

function shift(season: Season, by: number): Season | null {
  const ordinal = season.year * SEASONS_PER_YEAR + (season.index - 1) + by;
  const year = Math.floor(ordinal / SEASONS_PER_YEAR);
  if (year < MIN_YEAR || year > MAX_YEAR) return null;
  return build(year, ((ordinal % SEASONS_PER_YEAR) + 1) as 1 | 2 | 3);
}

export const previousSeason = (season: Season): Season | null => shift(season, -1);
export const nextSeason = (season: Season): Season | null => shift(season, 1);

/** True once the season's last millisecond has passed; X4's close job waits for this. */
export const seasonHasEnded = (season: Season, now = Date.now()): boolean => now >= season.endsAt;

/** "2027 Season 1 (Jan to Apr)". The UI says Season, since four months is not a quarter. */
export function seasonLabel(season: Season): string {
  const first = (season.index - 1) * SEASON_MONTHS;
  return `${season.year} Season ${season.index} (${MONTHS[first]} to ${MONTHS[first + SEASON_MONTHS - 1]})`;
}

/**
 * The current season and up to `count - 1` before it, newest first, never
 * earlier than `earliest` (for example the first season with ledger awards).
 * Bounded for a season picker.
 */
export function recentSeasons(now = Date.now(), count = 6, earliest?: Season): Season[] {
  const limit = Math.max(1, Math.min(30, Math.trunc(count)));
  const seasons: Season[] = [];
  let season: Season | null = seasonAt(now);
  while (season && seasons.length < limit) {
    if (earliest && season.startsAt < earliest.startsAt) break;
    seasons.push(season);
    season = previousSeason(season);
  }
  return seasons;
}
