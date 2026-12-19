import { withApiContext } from "@/lib/api-context";
import { passwordIterations } from "@/lib/password";
import { resolveR2 } from "@/lib/storage";
import { getOperationalMetrics } from "@/lib/operational-metrics";
import { rawGet } from "@/db/client";
import { logEvent, matchesSecret } from "@/lib/observability";
import { overdueSeasonCloses } from "@/jobs/season-close";

// ponytail: fixed threshold over the 15-minute window the metrics table keeps;
// make it a var if real traffic makes 25 either noisy or too quiet.
const SERVER_ERROR_ALERT = 25;

export const dynamic = "force-dynamic";

const handleGET = async function GET(request: Request): Promise<Response> {
  const headers = { "Cache-Control": "no-store" };
  if (new URL(request.url).searchParams.get("ready") !== "1") {
    return Response.json({ status: "ok" }, { headers });
  }
  if (!await matchesSecret(request.headers.get("authorization")?.replace(/^Bearer /, "") ?? null, process.env.HEALTH_CHECK_TOKEN)) {
    return Response.json({ status: "error" }, { status: 401, headers });
  }
  // The check in progress when one fails, so a failed readiness log says which
  // part broke (a secret, the schema, R2 or the live metrics), never SQL or values.
  let step = "secrets";
  try {
    for (const name of ["RECOVERY_PEPPER", "RATE_LIMIT_SECRET", "CRON_SECRET", "HEALTH_CHECK_TOKEN"]) {
      if ((process.env[name]?.length ?? 0) < 32) throw new Error("Required secret missing");
    }
    step = "password_config";
    passwordIterations();
    step = "schema";
    const result = await rawGet<{ ok: number }>("SELECT 1 AS ok FROM certificate_issuance LIMIT 1");
    // Empty tables are healthy; querying the final schema verifies migrations.
    void result;
    await rawGet("SELECT 1 FROM storage_reservations LIMIT 1");
    await rawGet("SELECT 1 FROM rate_limit_buckets LIMIT 1");
    await rawGet("SELECT playground_runs FROM user_learning_stats LIMIT 1");
    await rawGet("SELECT xp_in_ledger FROM quiz_attempts LIMIT 1");
    await rawGet("SELECT 1 FROM learning_quiz_best LIMIT 1");
    await rawGet("SELECT season_id FROM xp_ledger LIMIT 1");
    await rawGet("SELECT 1 FROM user_season_course_xp LIMIT 1");
    await rawGet("SELECT closed_at FROM seasons LIMIT 1");
    await rawGet("SELECT 1 FROM season_course_archive LIMIT 1");
    await rawGet("SELECT 1 FROM user_learning_totals LIMIT 1");
    await rawGet("SELECT 1 FROM daily_activity_stats LIMIT 1");
    step = "r2_binding";
    if (process.env.NODE_ENV === "production" && process.env.ALLOW_LOCAL_STORAGE !== "true" && !await resolveR2()) throw new Error("Missing R2");
    step = "metrics";
    const [metrics, storage, cleanup, overdueSeasons] = await Promise.all([
      getOperationalMetrics(),
      rawGet<{ retainedBytes: number }>("SELECT retained_bytes AS retainedBytes FROM storage_accounts WHERE scope='global'"),
      rawGet<{ pending: number; failed: number; oldestDue: number | null }>("SELECT COUNT(*) AS pending, COALESCE(SUM(failed),0) AS failed, MIN(next_retry_at) AS oldestDue FROM (SELECT failed,next_retry_at FROM orphan_cleanup_queue WHERE reconciled=0 ORDER BY next_retry_at LIMIT 1000)"),
      overdueSeasonCloses(),
    ]);
    const serverErrors = metrics.reportsLast15Minutes.find((row) => row.event === "server_error")?.count ?? 0;
    // A burst of failed requests makes the scheduled monitor alert, not just storage trouble.
    const degraded = serverErrors >= SERVER_ERROR_ALERT || (cleanup?.failed ?? 0) > 0 || ((cleanup?.oldestDue ?? Date.now()) < Date.now() - 86_400_000) || (storage?.retainedBytes ?? 0) >= 9_310_000_000
      // An ended season still open a day after its end: the hourly close is failing.
      || overdueSeasons > 0;
    return Response.json({ status: degraded ? "degraded" : "ok", ready: !degraded, checks: { d1: "ok", r2: "binding-present", environment: "ok" }, metrics, storage, cleanup, seasons: { overdue: overdueSeasons } }, { status: degraded ? 503 : 200, headers });
  } catch {
    logEvent("health.readiness_failed", { component: step }, "error");
    return Response.json({ status: "error" }, { status: 503, headers });
  }
};

export const GET = withApiContext("/api/health", handleGET, { database: false });
