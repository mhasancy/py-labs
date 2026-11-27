import "server-only";
import { rawAll, rawGet, rawRun } from "@/db/client";
import type { ClientErrorEvent } from "./error-reporting";
export type OperationalEvent = "server_error" | ClientErrorEvent;
/** Counts reports, not the denominator of all HTTP requests; use native Workers analytics for 5xx rate. */
export async function recordOperationalEvent(event: OperationalEvent, now = Date.now()): Promise<void> {
  await rawRun(`INSERT INTO operational_metrics (bucket_start, event, count) VALUES (?, ?, 1)
    ON CONFLICT(bucket_start, event) DO UPDATE SET count = count + 1`, Math.floor(now / 60_000) * 60_000, event);
}
export async function getOperationalMetrics(now = Date.now()): Promise<{
  reportsLast15Minutes: Array<{ event: OperationalEvent; count: number }>;
  expiredRateLimitBuckets: number;
}> {
  const reportsLast15Minutes = await rawAll<{ event: OperationalEvent; count: number }>(
    "SELECT event, SUM(count) AS count FROM operational_metrics WHERE bucket_start >= ? GROUP BY event", now - 15 * 60_000);
  // Bounded health count; 1000 means at least 1000, so no full-table scan on backlog.
  const stale = await rawGet<{ count: number }>("SELECT COUNT(*) AS count FROM (SELECT key FROM rate_limit_buckets WHERE reset_at < ? LIMIT 1000)", now - 86_400_000);
  return { reportsLast15Minutes, expiredRateLimitBuckets: stale?.count ?? 0 };
}
export async function pruneOperationalMetrics(now = Date.now()): Promise<number> {
  return await rawRun("DELETE FROM operational_metrics WHERE bucket_start < ?", now - 7 * 86_400_000);
}
