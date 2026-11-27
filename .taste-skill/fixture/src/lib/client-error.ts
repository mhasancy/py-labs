import { APP_VERSION } from "./version";
import { safeDigest, safeRelease, type ClientErrorEvent } from "./error-reporting";
// Bound each browser document locally as well as distributed endpoint quotas.
const sent = new Set<string>();
let reports = 0;
/** Only app/runner infrastructure metadata. Never pass learner source or Python exceptions. */
export function reportClientError(event: ClientErrorEvent, digest?: unknown): void {
  if (typeof window === "undefined" || reports >= 5) return;
  const safe = safeDigest(digest);
  const key = `${event}:${safe ?? "none"}`;
  if (sent.has(key)) return;
  sent.add(key);
  reports += 1;
  const body = JSON.stringify({ event, release: safeRelease(APP_VERSION), ...(safe ? { digest: safe } : {}) });
  // Explicit no-referrer prevents private route/query leakage into request metadata.
  void fetch("/api/telemetry", {
    method: "POST", body, headers: { "content-type": "application/json" },
    credentials: "omit", referrerPolicy: "no-referrer", keepalive: true,
    signal: AbortSignal.timeout(5000),
  }).catch(() => undefined); // Reporting failures must never become new reports.
}
