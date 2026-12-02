import "server-only";
import { rawAll, rawBatch, rawGet, rawRun } from "@/db/client";
import { getUserLearningTotals, type UserLearningTotals } from "@/db/summary-queries";
import { logEvent } from "@/lib/observability";

const LEASE_MS = 120_000;
const DAILY_ROW_LIMIT = 100_000;
type JobResult = { status: "complete" | "busy" | "over-limit"; rows: number };

/** SQL triggers increment totals inside the learning transaction. Never accept an XP delta. */
export async function incrementUserTotals(userId: number): Promise<UserLearningTotals> {
  return await getUserLearningTotals(userId);
}

/** Claims a named job lease for `LEASE_MS`; false while another holder's lease is live. Shared with the season close job. */
export async function claimLease(name: string, holder: string, now: number): Promise<boolean> {
  return (await rawGet<{ holder: string }>(`INSERT INTO summary_job_leases(name,holder,expires_at)
    VALUES(?,?,?) ON CONFLICT(name) DO UPDATE SET holder=excluded.holder,expires_at=excluded.expires_at
    WHERE summary_job_leases.expires_at<=? RETURNING holder`, name, holder, now + LEASE_MS, now))?.holder === holder;
}

export async function releaseLease(name: string, holder: string): Promise<void> {
  await rawRun("UPDATE summary_job_leases SET expires_at=0 WHERE name=? AND holder=?", name, holder);
}

/** One UTC day per invocation, up to 100,000 per-user/day rows; no attempt-history scan. */
export async function computeDailyStats(day = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10)): Promise<JobResult> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(Date.parse(`${day}T00:00:00Z`)) || new Date(`${day}T00:00:00Z`).toISOString().slice(0, 10) !== day) {
    throw new TypeError("Expected a valid UTC date (YYYY-MM-DD)");
  }
  const now = Date.now();
  const name = `daily:${day}`;
  const holder = crypto.randomUUID();
  if (!await claimLease(name, holder, now)) return { status: "busy", rows: 0 };
  try {
    // The same limited input is aggregated and admitted in ONE SQL statement.
    // A concurrently inserted row cannot turn a preflight count into a partial snapshot.
    const results = await rawBatch([
      { sql: `WITH bounded AS (SELECT * FROM user_daily_activity WHERE day=? ORDER BY user_id LIMIT ?)
          INSERT INTO daily_activity_stats(date,active_users,new_users,completions,total_xp,files,lessons,quizzes,exercises,updated_at)
          SELECT ?,COALESCE(SUM(lesson_views+lessons+exercises+quizzes>0),0),COALESCE(SUM(new_users),0),
            COALESCE(SUM(lessons+practice_completions+quizzes),0),COALESCE(SUM(xp),0),COALESCE(SUM(files),0),
            COALESCE(SUM(lessons),0),COALESCE(SUM(quizzes),0),COALESCE(SUM(exercises),0),?
          FROM bounded HAVING COUNT(*)<=? AND EXISTS(SELECT 1 FROM summary_job_leases WHERE name=? AND holder=? AND expires_at>?)
          ON CONFLICT(date) DO UPDATE SET active_users=excluded.active_users,new_users=excluded.new_users,
            completions=excluded.completions,total_xp=excluded.total_xp,files=excluded.files,lessons=excluded.lessons,
            quizzes=excluded.quizzes,exercises=excluded.exercises,updated_at=excluded.updated_at`,
        params: [day, DAILY_ROW_LIMIT + 1, day, now, DAILY_ROW_LIMIT, name, holder, Date.now()] },
      { sql: "UPDATE summary_job_leases SET completed_at=? WHERE name=? AND holder=? AND changes()>0", params: [now, name, holder] },
    ]);
    if (results[0].changes === 0) {
      logEvent("summary.daily_deferred", { component: "summary", code: "ROW_LIMIT_OR_LEASE" }, "warn");
      return { status: "over-limit", rows: 0 };
    }
    return { status: "complete", rows: 1 };
  } catch (error) {
    logEvent("summary.daily_failed", { component: "summary", code: "QUERY_FAILED" }, "error");
    throw error;
  } finally {
    await releaseLease(name, holder);
  }
}

/** Indexed top 1,000 copy and publication are a single native D1/SQLite batch. */
export async function rebuildLeaderboardCache(): Promise<JobResult> {
  const now = Date.now();
  const name = "leaderboard";
  const holder = crypto.randomUUID();
  if (!await claimLease(name, holder, now)) return { status: "busy", rows: 0 };
  try {
    const results = await rawBatch([
      { sql: "DELETE FROM leaderboard_cache WHERE EXISTS(SELECT 1 FROM summary_job_leases WHERE name=? AND holder=? AND expires_at>?)", params: [name, holder, now] },
      { sql: `INSERT INTO leaderboard_cache(rank,user_id,total_xp,updated_at)
        SELECT ROW_NUMBER() OVER(ORDER BY xp DESC,lessons_completed DESC,name COLLATE NOCASE,user_id),user_id,xp,?
        FROM (SELECT user_id,name,xp,lessons_completed FROM user_learning_stats
          WHERE eligible=1 AND xp>0 ORDER BY xp DESC,lessons_completed DESC,name COLLATE NOCASE,user_id LIMIT 1000)
        WHERE EXISTS(SELECT 1 FROM summary_job_leases WHERE name=? AND holder=? AND expires_at>?)`, params: [now, name, holder, now] },
      { sql: "UPDATE summary_job_leases SET completed_at=? WHERE name=? AND holder=?", params: [now, name, holder] },
    ]);
    return { status: "complete", rows: results[1].changes };
  } catch (error) {
    logEvent("summary.leaderboard_failed", { component: "summary", code: "QUERY_FAILED" }, "error");
    throw error;
  } finally {
    await releaseLease(name, holder);
  }
}

export type DailyCatchUpResult = {
  days: Array<{ day: string } & JobResult>;
  /** Remaining missing/stale dates among the last 31 closed UTC days. */
  remaining: number;
  overLimit: boolean;
};

/** Recover missed midnight jobs without an unbounded history rebuild. */
export async function catchUpDailyStats(nowMs = Date.now()): Promise<DailyCatchUpResult> {
  if (!Number.isFinite(nowMs) || Number.isNaN(new Date(nowMs).getTime())) throw new TypeError("Expected a valid timestamp");
  const today = new Date(nowMs).toISOString().slice(0, 10);
  const dayStart = Date.parse(`${today}T00:00:00Z`);
  const dates = Array.from({ length: 31 }, (_, index) => new Date(dayStart - (index + 1) * 86_400_000).toISOString().slice(0, 10));
  const pending = async (): Promise<string[]> => {
    const rows = await rawAll<{ date: string; updated_at: number }>(
      "SELECT date,updated_at FROM daily_activity_stats WHERE date>=? AND date<=? ORDER BY date DESC LIMIT 31", dates[30], dates[0]);
    const published = new Map(rows.map(row => [row.date, row.updated_at]));
    return dates.filter(date => (published.get(date) ?? 0) < Date.parse(`${date}T00:00:00Z`) + 86_400_000);
  };
  const days: DailyCatchUpResult["days"] = [];
  // Newest first; at most two independently leased, bounded daily aggregations.
  for (const day of (await pending()).slice(0, 2)) days.push({ day, ...await computeDailyStats(day) });
  const remaining = (await pending()).length;
  const overLimit = days.some(result => result.status === "over-limit");
  if (overLimit) logEvent("summary.catchup_deferred", { component: "summary", count: remaining, code: "ROW_LIMIT" }, "warn");
  return { days, remaining, overLimit };
}

/** Only operational leases expire; account-owned summary rows follow account erasure. */
export async function pruneSummaryJobLeases(): Promise<number> {
  return await rawRun(`DELETE FROM summary_job_leases WHERE name IN
    (SELECT name FROM summary_job_leases WHERE name LIKE 'daily:%' AND name<? AND expires_at<? ORDER BY name LIMIT 1000)`,
  `daily:${new Date(Date.now() - 31 * 86_400_000).toISOString().slice(0, 10)}`, Date.now());
}
