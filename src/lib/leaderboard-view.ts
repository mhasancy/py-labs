/**
 * Which board `/leaderboard` shows (XP_SEASONS_PLAN.md section 4, phase X5).
 * Pure: the page passes the closed seasons and released courses it read, so
 * the choice can be tested without a database.
 *
 * Boards:
 *   live     the current season, or an ended season the close job has not
 *            closed yet, read from the X3 season summaries
 *   final    a closed season's final standings, read from the X4 archives
 *   all-time lifetime XP, one board across every course
 *
 * Query string: `season` is a season id or `all-time`; `course` is a released
 * course id. Anything else falls back to the default, the current season
 * across all courses, so a stale or hand-edited link still shows a board.
 */
import { currentSeason, parseSeasonId, previousSeason, seasonLabel, type Season, type SeasonId } from "@/lib/xp/seasons";

export const LEADERBOARD_PATH = "/leaderboard";
export const ALL_TIME = "all-time";
/** How long an ended, unclosed season stays in the picker as "final standings pending". */
export const CLOSING_WINDOW_MS = 7 * 86_400_000;

export type BoardKind = "live" | "final" | "all-time";
export type BoardCourse = { id: string; name: string };

export type SeasonOption = {
  /** Season id, or `all-time`. */
  value: SeasonId | typeof ALL_TIME;
  label: string;
  kind: BoardKind;
};

export type LeaderboardView = {
  kind: BoardKind;
  /** Null for the all-time board. */
  season: Season | null;
  /** Null for every course together (always null on the all-time board). */
  courseId: string | null;
  options: SeasonOption[];
  courses: BoardCourse[];
};

type Params = { season?: string | string[]; course?: string | string[] };
const single = (value: string | string[] | undefined) => (typeof value === "string" ? value : undefined);

/** Picker entries, newest first: the current season, a season still closing, closed seasons, then all time. */
export function seasonOptions(now: number, closedIds: readonly string[]): SeasonOption[] {
  const current = currentSeason(now);
  const closed = new Set(closedIds);
  const options: SeasonOption[] = [{ value: current.id, label: `${seasonLabel(current)}, live`, kind: "live" }];
  const previous = previousSeason(current);
  if (previous && !closed.has(previous.id) && now - previous.endsAt < CLOSING_WINDOW_MS) {
    options.push({ value: previous.id, label: `${seasonLabel(previous)}, final standings pending`, kind: "live" });
  }
  for (const id of closedIds) {
    const season = parseSeasonId(id);
    if (season && season.id !== current.id) {
      options.push({ value: season.id, label: `${seasonLabel(season)}, final standings`, kind: "final" });
    }
  }
  options.push({ value: ALL_TIME, label: "All time", kind: "all-time" });
  return options;
}

export function leaderboardView(
  params: Params,
  { now, closedSeasonIds, courses }: { now: number; closedSeasonIds: readonly string[]; courses: readonly BoardCourse[] },
): LeaderboardView {
  const options = seasonOptions(now, closedSeasonIds);
  const picked = options.find((option) => option.value === single(params.season)) ?? options[0];
  const courseParam = single(params.course);
  const course = picked.kind === "all-time" ? undefined : courses.find((entry) => entry.id === courseParam);
  return {
    kind: picked.kind,
    season: picked.kind === "all-time" ? null : parseSeasonId(picked.value),
    courseId: course?.id ?? null,
    options,
    courses: [...courses],
  };
}

/** Link to a board; the default board (current season, all courses) is the bare path. */
export function leaderboardHref({ season, courseId }: { season: SeasonId | typeof ALL_TIME | null; courseId: string | null }, now = Date.now()) {
  const query = new URLSearchParams();
  if (season && season !== currentSeason(now).id) query.set("season", season);
  if (courseId && season !== ALL_TIME) query.set("course", courseId);
  const text = query.toString();
  return text ? `${LEADERBOARD_PATH}?${text}` : LEADERBOARD_PATH;
}

/** A course name without the word Python, so four tabs fit one line on a phone: "Practical Python" reads "Practical". */
export function shortBoardName(name: string) {
  const short = name.replace(/\bPython\b/i, "").replace(/\s+/g, " ").trim();
  return short ? short.charAt(0).toUpperCase() + short.slice(1) : name;
}
