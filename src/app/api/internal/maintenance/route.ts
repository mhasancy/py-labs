import { pruneOperationalMetrics } from "@/lib/operational-metrics";
import { cleanupOrphanedObjects } from "@/jobs/orphan-cleanup";
import { purgeExpiredFeedback } from "@/jobs/privacy-retention";
import { pruneRateLimits } from "@/lib/rate-limit";
import { rawRun } from "@/db/client";
import { applyDailyNamePenalties } from "@/lib/xp/service";
import { logEvent, matchesSecret } from "@/lib/observability";
import { withApiContext } from "@/lib/api-context";
import { catchUpDailyStats, computeDailyStats, rebuildLeaderboardCache, pruneSummaryJobLeases } from "@/jobs/update-summaries";

export const dynamic = "force-dynamic";

export const POST = withApiContext("/api/internal/maintenance", async function POST(request: Request): Promise<Response> {
  const headers = { "Cache-Control": "no-store" };
  if (!await matchesSecret(request.headers.get("authorization")?.replace(/^Bearer /, "") ?? null, process.env.CRON_SECRET)) {
    return Response.json({ error: "Unauthorized" }, { status: 401, headers });
  }
  const started = Date.now();
  try {
    if (request.headers.get("x-maintenance-schedule") === "daily") {
      const daily = await computeDailyStats();
      if (daily.status === "over-limit") throw new Error("Daily aggregation requires operator attention");
      logEvent("maintenance.daily_completed", { durationMs: Date.now() - started, count: daily.rows });
      return Response.json({ daily }, { headers });
    }
    const storage = await cleanupOrphanedObjects();
    const feedback = await purgeExpiredFeedback();
    const rateLimits = await pruneRateLimits();
    const metrics = await pruneOperationalMetrics();
    const abandonedAssessments = await rawRun("DELETE FROM issued_assessment_attempts WHERE id IN (SELECT id FROM issued_assessment_attempts WHERE finalized_at IS NULL AND expires_at < ? LIMIT 5000)", Date.now() - 86_400_000);
    const sessions = await rawRun("DELETE FROM sessions WHERE token IN (SELECT token FROM sessions WHERE expires_at <= ? LIMIT 1000)", Date.now());
    const namePenalties = await applyDailyNamePenalties();
    const leaderboard = await rebuildLeaderboardCache();
    const daily = await computeDailyStats(new Date().toISOString().slice(0, 10));
    const catchUp = await catchUpDailyStats();
    const summaryLeases = await pruneSummaryJobLeases();
    if (daily.status === "over-limit" || catchUp.overLimit) throw new Error("Daily aggregation requires operator attention");
    logEvent("maintenance.completed", { durationMs: Date.now() - started, cleaned: storage.cleaned, failed: storage.failed });
    return Response.json({ storage, feedback, rateLimits, sessions, metrics, abandonedAssessments, namePenalties, leaderboard, daily, catchUp, summaryLeases }, { headers });
  } catch {
    logEvent("maintenance.failed", { durationMs: Date.now() - started }, "error");
    return Response.json({ error: "Maintenance failed; retry is safe" }, { status: 503, headers });
  }
});
