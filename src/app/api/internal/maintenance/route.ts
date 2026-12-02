import { pruneOperationalMetrics } from "@/lib/operational-metrics";
import { cleanupOrphanedObjects } from "@/jobs/orphan-cleanup";
import { purgeExpiredFeedback } from "@/jobs/privacy-retention";
import { pruneRateLimits } from "@/lib/rate-limit";
import { rawRun } from "@/db/client";
import { errorCode, logEvent, matchesSecret } from "@/lib/observability";
import { withApiContext } from "@/lib/api-context";
import { catchUpDailyStats, computeDailyStats, rebuildLeaderboardCache, pruneSummaryJobLeases } from "@/jobs/update-summaries";
import { closeEndedSeasons } from "@/jobs/season-close";

export const dynamic = "force-dynamic";

export const POST = withApiContext("/api/internal/maintenance", async function POST(request: Request): Promise<Response> {
  const headers = { "Cache-Control": "no-store" };
  if (!await matchesSecret(request.headers.get("authorization")?.replace(/^Bearer /, "") ?? null, process.env.CRON_SECRET)) {
    return Response.json({ error: "Unauthorized" }, { status: 401, headers });
  }
  const started = Date.now();
  // The step in progress when a failure happens, so an operator can tell a D1
  // outage from an R2 sweep or a lease problem without reading raw errors.
  let step = "start";
  const run = async <T>(name: string, work: () => Promise<T>): Promise<T> => { step = name; return await work(); };
  try {
    if (request.headers.get("x-maintenance-schedule") === "daily") {
      const daily = await run("daily_stats", () => computeDailyStats());
      // The leaderboard_cache copy is optional reporting that no page reads; a
      // daily refresh writes about 2,000 rows a day instead of up to 48,000.
      const leaderboard = await run("leaderboard_rebuild", () => rebuildLeaderboardCache());
      if (daily.status === "over-limit") { step = "daily_stats_over_limit"; throw new Error("Daily aggregation requires operator attention"); }
      logEvent("maintenance.daily_completed", { durationMs: Date.now() - started, count: daily.rows });
      return Response.json({ daily, leaderboard }, { headers });
    }
    const storage = await run("storage_sweep", () => cleanupOrphanedObjects());
    const feedback = await run("feedback_retention", () => purgeExpiredFeedback());
    const rateLimits = await run("rate_limit_prune", () => pruneRateLimits());
    const metrics = await run("metrics_prune", () => pruneOperationalMetrics());
    const abandonedAssessments = await run("assessment_expiry", () => rawRun("DELETE FROM issued_assessment_attempts WHERE id IN (SELECT id FROM issued_assessment_attempts WHERE finalized_at IS NULL AND expires_at < ? LIMIT 5000)", Date.now() - 86_400_000));
    const sessions = await run("session_expiry", () => rawRun("DELETE FROM sessions WHERE token IN (SELECT token FROM sessions WHERE expires_at <= ? LIMIT 1000)", Date.now()));
    const daily = await run("daily_stats", () => computeDailyStats(new Date().toISOString().slice(0, 10)));
    const catchUp = await run("daily_catch_up", () => catchUpDailyStats());
    const summaryLeases = await run("summary_lease_prune", () => pruneSummaryJobLeases());
    // Closes each ended season once (plus catch-up for a missed close); after the
    // other steps, so a stuck close never starves storage or session cleanup.
    const seasons = await run("season_close", () => closeEndedSeasons());
    if (daily.status === "over-limit" || catchUp.overLimit) { step = "daily_stats_over_limit"; throw new Error("Daily aggregation requires operator attention"); }
    if (seasons.attention) { step = "season_close_deferred"; throw new Error("Season close requires operator attention"); }
    logEvent("maintenance.completed", { durationMs: Date.now() - started, cleaned: storage.cleaned, failed: storage.failed });
    return Response.json({ storage, feedback, rateLimits, sessions, metrics, abandonedAssessments, daily, catchUp, summaryLeases, seasons }, { headers });
  } catch (error) {
    logEvent("maintenance.failed", { durationMs: Date.now() - started, component: step, code: errorCode(error) }, "error");
    return Response.json({ error: "Maintenance failed; retry is safe", step }, { status: 503, headers });
  }
});
