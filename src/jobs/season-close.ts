import "server-only";
import { rawAll, rawBatch, rawGet, rawRun } from "@/db/client";
import { claimLease, releaseLease } from "@/jobs/update-summaries";
import { errorCode, logEvent } from "@/lib/observability";
import { currentSeason, parseSeasonId, type Season } from "@/lib/xp/seasons";

/**
 * Season close (XP_SEASONS_PLAN.md section 4, phase X4).
 *
 * After a season ends, its final standings are copied once from the season
 * summaries (migration 0032) into `season_archive` (overall board) and
 * `season_course_archive` (every course board), and `seasons.closed_at` is
 * set, all in ONE atomic batch: a season is closed only with every board
 * archived, and a partial archive is never published. Migration 0033 refuses
 * any later change to a closed season, including a late ledger award.
 *
 * The archive ranks eligible learners at close time in the live board order;
 * display reads names and eligibility again, so renames, exclusion and
 * erasure apply to past seasons at once, and ranks are not renumbered.
 */

/** Awards carry their request time; waiting this long after the end keeps in-flight awards in the open season. */
export const SEASON_CLOSE_GRACE_MS = 3_600_000;
/** An ended season still open this long after its end makes readiness report degraded. */
export const SEASON_CLOSE_OVERDUE_MS = 86_400_000;
/** Summary rows of one season (overall plus course rows) one close may archive; more defers for an operator. */
export const SEASON_ARCHIVE_ROW_LIMIT = 100_000;
/** Seasons closed per maintenance run, oldest first; the rest wait for the next run. */
export const SEASONS_CLOSED_PER_RUN = 2;

export type SeasonCloseStatus =
  /** Archived and closed by this call. */
  | "closed"
  /** Closed before; nothing changed. */
  | "already-closed"
  /** The season (plus the grace period) has not ended. */
  | "not-ended"
  /** Another run holds this season's lease. */
  | "busy"
  /** Too many summary rows for one close; needs an operator. */
  | "over-limit"
  /** The batch ran but did not close the season (lease lost or rows grew); retried next run. */
  | "deferred";

export type SeasonCloseResult = { seasonId: string; status: SeasonCloseStatus; rows: number };

export type SeasonCatchUpResult = {
  seasons: SeasonCloseResult[];
  /** Ended seasons (past the grace period) still open after this run. */
  remaining: number;
  /** True when a close needs an operator: over the row limit or deferred. */
  attention: boolean;
};

const LEASE_HELD = "EXISTS(SELECT 1 FROM summary_job_leases WHERE name=? AND holder=? AND expires_at>?)";
const ROWS_WITHIN = "(SELECT COUNT(*) FROM user_season_xp WHERE season_id=?) + (SELECT COUNT(*) FROM user_season_course_xp WHERE season_id=?) <= ?";
// The live season board order (seasonLeaderboard in src/db/queries/analytics.ts).
const BOARD_ORDER = "ORDER BY s.xp DESC, s.lessons_completed DESC, s.reached_at, s.user_id";

function checkedNow(now: number): number {
  if (!Number.isSafeInteger(now) || now <= 0) throw new TypeError("Expected a valid timestamp");
  return now;
}

const isDue = (season: Season, now: number): boolean => now >= season.endsAt + SEASON_CLOSE_GRACE_MS;

/**
 * Archives one ended season and marks it closed. Idempotent: a closed season
 * is never rewritten. `now` decides only whether the season (plus grace) has
 * ended; the lease and `closed_at` use the real clock, and migration 0033
 * checks the database clock too. `rowLimit` exists for tests; runs use the default.
 */
export async function closeSeason(seasonId: string, now = Date.now(), rowLimit = SEASON_ARCHIVE_ROW_LIMIT): Promise<SeasonCloseResult> {
  if (!Number.isSafeInteger(rowLimit) || rowLimit < 0 || rowLimit > SEASON_ARCHIVE_ROW_LIMIT) throw new RangeError("Invalid archive row limit");
  const season = parseSeasonId(seasonId);
  if (!season) throw new TypeError("Expected a season id (YYYY-Sn)");
  const id = season.id;
  if (!isDue(season, checkedNow(now))) return { seasonId: id, status: "not-ended", rows: 0 };

  await rawRun("INSERT INTO seasons(season_id,starts_at,ends_at) VALUES(?,?,?) ON CONFLICT(season_id) DO NOTHING",
    id, season.startsAt, season.endsAt);
  const known = await rawGet<{ closedAt: number | null; archivedRows: number }>(
    "SELECT closed_at AS closedAt, archived_rows AS archivedRows FROM seasons WHERE season_id=?", id);
  if (known?.closedAt != null) return { seasonId: id, status: "already-closed", rows: known.archivedRows };

  const size = await rawGet<{ rows: number }>(
    "SELECT (SELECT COUNT(*) FROM user_season_xp WHERE season_id=?) + (SELECT COUNT(*) FROM user_season_course_xp WHERE season_id=?) AS rows", id, id);
  if ((size?.rows ?? 0) > rowLimit) {
    logEvent("season.close_deferred", { component: "season", season: id, count: size?.rows ?? 0, code: "ROW_LIMIT" }, "warn");
    return { seasonId: id, status: "over-limit", rows: 0 };
  }

  const name = `season-close:${id}`;
  const holder = crypto.randomUUID();
  if (!await claimLease(name, holder, Date.now())) return { seasonId: id, status: "busy", rows: 0 };
  try {
    const stamp = Date.now();
    const lease = [name, holder, stamp];
    const within = [id, id, rowLimit];
    // One transaction: both archives and closed_at land together or not at all.
    // Every statement re-checks the lease and the row bound itself.
    await rawBatch([
      { sql: `DELETE FROM season_archive WHERE season_id=? AND ${LEASE_HELD}`, params: [id, ...lease] },
      { sql: `DELETE FROM season_course_archive WHERE season_id=? AND ${LEASE_HELD}`, params: [id, ...lease] },
      { sql: `INSERT INTO season_archive(season_id,user_id,rank,xp)
          SELECT s.season_id, s.user_id, ROW_NUMBER() OVER (${BOARD_ORDER}), s.xp
          FROM user_season_xp s JOIN user_learning_stats u ON u.user_id = s.user_id
          WHERE s.season_id=? AND s.xp > 0 AND u.eligible = 1 AND ${LEASE_HELD} AND ${ROWS_WITHIN}`,
        params: [id, ...lease, ...within] },
      { sql: `INSERT INTO season_course_archive(season_id,course_id,user_id,rank,xp)
          SELECT s.season_id, s.course_id, s.user_id, ROW_NUMBER() OVER (PARTITION BY s.course_id ${BOARD_ORDER}), s.xp
          FROM user_season_course_xp s JOIN user_learning_stats u ON u.user_id = s.user_id
          WHERE s.season_id=? AND s.xp > 0 AND u.eligible = 1 AND ${LEASE_HELD} AND ${ROWS_WITHIN}`,
        params: [id, ...lease, ...within] },
      { sql: `UPDATE seasons SET closed_at=?,
            archived_rows=(SELECT COUNT(*) FROM season_archive WHERE season_id=?) + (SELECT COUNT(*) FROM season_course_archive WHERE season_id=?)
          WHERE season_id=? AND closed_at IS NULL AND ${LEASE_HELD} AND ${ROWS_WITHIN}`,
        params: [stamp, id, id, id, ...lease, ...within] },
      { sql: "UPDATE summary_job_leases SET completed_at=? WHERE name=? AND holder=?", params: [stamp, name, holder] },
    ]);
    // Read the outcome by key, never from D1 change counts.
    const after = await rawGet<{ closedAt: number | null; archivedRows: number }>(
      "SELECT closed_at AS closedAt, archived_rows AS archivedRows FROM seasons WHERE season_id=?", id);
    if (after?.closedAt === stamp) {
      logEvent("season.closed", { component: "season", season: id, count: after.archivedRows });
      return { seasonId: id, status: "closed", rows: after.archivedRows };
    }
    if (after?.closedAt != null) return { seasonId: id, status: "already-closed", rows: after.archivedRows };
    logEvent("season.close_deferred", { component: "season", season: id, code: "LEASE_OR_ROW_LIMIT" }, "warn");
    return { seasonId: id, status: "deferred", rows: 0 };
  } catch (error) {
    logEvent("season.close_failed", { component: "season", season: id, code: errorCode(error) }, "error");
    throw error;
  } finally {
    await releaseLease(name, holder);
  }
}

/**
 * Seasons before the current one that hold awards (or a calendar row) and are
 * not closed, oldest first. Walks the distinct season ids of `user_season_xp`
 * by index seeks (one per season), not by reading its rows.
 */
export async function pendingSeasonCloses(now = Date.now()): Promise<Season[]> {
  const current = currentSeason(checkedNow(now)).id;
  const rows = await rawAll<{ seasonId: string }>(`WITH RECURSIVE ids(season_id) AS (
      SELECT MIN(season_id) FROM user_season_xp
      UNION ALL
      SELECT (SELECT MIN(season_id) FROM user_season_xp WHERE season_id > ids.season_id) FROM ids WHERE ids.season_id < ?
    )
    SELECT season_id AS seasonId FROM ids WHERE season_id < ?
    UNION SELECT season_id FROM seasons WHERE closed_at IS NULL AND season_id < ?
    EXCEPT SELECT season_id FROM seasons WHERE closed_at IS NOT NULL
    ORDER BY seasonId LIMIT 60`, current, current, current);
  return rows.map((row) => parseSeasonId(row.seasonId)).filter((season): season is Season => season !== null);
}

/** Closes due seasons oldest first, at most `SEASONS_CLOSED_PER_RUN` per run; a missed close is caught up here. */
export async function closeEndedSeasons(now = Date.now()): Promise<SeasonCatchUpResult> {
  checkedNow(now);
  const due = (await pendingSeasonCloses(now)).filter((season) => isDue(season, now));
  const seasons: SeasonCloseResult[] = [];
  for (const season of due.slice(0, SEASONS_CLOSED_PER_RUN)) seasons.push(await closeSeason(season.id, now));
  const remaining = (await pendingSeasonCloses(now)).filter((season) => isDue(season, now)).length;
  const attention = seasons.some((result) => result.status === "over-limit" || result.status === "deferred");
  if (remaining > 0) logEvent("season.close_backlog", { component: "season", count: remaining }, attention ? "warn" : "info");
  return { seasons, remaining, attention };
}

/** Ended seasons still open a day after their end; readiness reports degraded while any exist. */
export async function overdueSeasonCloses(now = Date.now()): Promise<number> {
  return (await pendingSeasonCloses(now)).filter((season) => now >= season.endsAt + SEASON_CLOSE_OVERDUE_MS).length;
}
