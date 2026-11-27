import { defineCloudflareConfig } from "@opennextjs/cloudflare";

/**
 * OpenNext → Cloudflare Workers adapter configuration.
 *
 * Deliberately minimal. The defaults are the boring, supported path:
 * - no incremental cache override (the app performs no ISR today; see
 *   docs/audit/performance-audit.md PERF-01/PERF-05 before adding one),
 * - no queue or tag cache, which would add infrastructure this app does not
 *   yet need.
 *
 * Any override added here must be justified in docs/decision-log.md.
 */
export default defineCloudflareConfig({});
