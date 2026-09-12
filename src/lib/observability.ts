/** Explicit allowlist prevents accidental request bodies, credentials and PII in logs. */
type MetricValue = string | number | boolean | null;
const SAFE_FIELDS = new Set(["requestId", "status", "durationMs", "count", "cleaned", "failed", "pending", "expired", "event", "component", "code", "release", "digest", "route", "routeType", "method", "rowsRead", "rowsWritten", "servedByPrimary", "servedByRegion"]);
export function logEvent(event: string, fields: Record<string, MetricValue> = {}, level: "info" | "warn" | "error" = "info"): void {
  const safe: Record<string, MetricValue> = { event: event.replace(/[^a-zA-Z0-9_.-]/g, "_").slice(0, 80) };
  for (const [key, value] of Object.entries(fields)) {
    if (SAFE_FIELDS.has(key)) safe[key] = typeof value === "string" ? value.replace(/[\r\n]/g, "_").slice(0, 128) : value;
  }
  // The Node logger registers its request-scoped ALS container. Keeping this
  // lookup structural avoids importing node:async_hooks into Edge instrumentation.
  const key = Symbol.for("pylabs.logging-context.v1");
  const store = (globalThis as typeof globalThis & { [key]?: { getStore(): { requestId: string; route: string; method: string } | undefined } })[key]?.getStore();
  console[level](JSON.stringify({ ...safe, ...store }));
}

export async function matchesSecret(supplied: string | null, expected: string | undefined): Promise<boolean> {
  if (!expected || expected.length < 32 || !supplied || supplied.length > 256) return false;
  const encoder = new TextEncoder();
  const [a, b] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(supplied)),
    crypto.subtle.digest("SHA-256", encoder.encode(expected)),
  ]);
  const left = new Uint8Array(a), right = new Uint8Array(b);
  let difference = 0;
  for (let i = 0; i < left.length; i++) difference |= left[i] ^ right[i];
  return difference === 0;
}
