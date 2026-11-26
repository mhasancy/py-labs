# Alert rules and deployment setup

Addresses original audit §8 and P2-5. The repository provides logging, counters, health responses and a monitor configuration. An operator must provision dashboards, select approved recipients and verify delivery in the chosen account. No external alert has been installed or sent during implementation.

Use native Workers HTTP request metrics for traffic/error denominators. Logs are sampled at 10% and traces at 5%; neither provides an exact request denominator. D1 operational counters measure reported failures, not every failed request. Keep the runner's no-learner-content logging boundary intact.

| Severity | Signal and starting threshold | Action |
| --- | --- | --- |
| Critical | Three consecutive failed 60-second liveness checks | Page the assigned operator and check private readiness, current release and provider status. |
| Critical | HTTP 5xx >1% for 5 minutes, at least 100 requests; any repeated Worker 1102 | Stop rollout; inspect CPU, D1 and the last compatible Worker release. |
| Critical | D1 quota/overload errors for >1 minute, or >90% approved daily write/read budget | Limit traffic at the edge, identify expensive queries and reconcile purchased capacity. |
| Critical | Retained R2 bytes or monthly operation consumption >90% application ceiling | Reconcile real inventory/billing and reservations; consider the controlled storage pause. |
| Critical | Any cleanup dead letter or cleanup record overdue by >24 hours | Repair permissions/network/configuration, retry and retain capacity charges until deletion is confirmed. |
| Critical | OAuth callback failures >10% for 5 minutes with at least 20 attempts | Check callback URL, credentials and Google availability; distinguish user cancellation from exchange failures. |
| Warning | p95 dynamic-route latency >500ms for 10 minutes | Compare region and route baseline; inspect query count, row cost and compiler/network effects. |
| Warning | Rate-limit responses exceed 5× the same-hour baseline for 5 minutes | Distinguish abuse from a school's shared IP; adjust edge protection without removing application limits. |
| Warning | Upload failures >2% for 5 minutes, at least 50 upload attempts | Check admission conflicts, quota/baseline gates, bucket errors and client connectivity separately. |
| Warning | No completed maintenance event for >2 hours | Inspect Cron configuration, secret validity and job lease/backlog state. |
| Warning | `maintenance.failed` with `component` `season_close_deferred`, any `season.close_failed`, or readiness `seasons.overdue` >0 (an ended season still open a day after its end) | Read `season.close_deferred` (`code` `ROW_LIMIT` or `LEASE_OR_ROW_LIMIT`) and the `seasons` row. Never edit archive or `seasons` rows by hand; a closed season is final. Raise the bounded close procedure with the owner if a season is over its row limit. |

These are initial thresholds, to be calibrated from hosted staging and institutional SLOs. A warning does not authorize destructive cleanup or automatic account bans.

## Cloudflare dashboard setup

In Workers Logs, select Worker `pylabs` (or `pylabs-staging`). Filter the structured JSON `event` field to `http.request`, group by the fixed `route` template, inspect `status` and aggregate `durationMs` p95. Investigate `http.request_failed`, `database.query_failed`, `auth.oauth_failed` and `maintenance.failed` as separate event filters. OAuth log `code` contains a fixed failure reason; exclude `google-cancelled` from provider-failure alerts. Never paste callback query strings into a dashboard query.

Build the 5xx percentage from unsampled native invocation analytics. Inspect D1 rows read/written, query duration and quota errors in the database analytics page; compare against the actual account plan. The sampled `database.query` event includes regional/primary flags when Cloudflare supplies them. Build R2 panels using both application readiness inventory and provider billing; independent external bucket writes are not automatically represented by application counters.

## Datadog examples when explicitly configured

Optional log filters use the same structured fields:

```text
service:pylabs env:production @event:http.request @status:[500 TO 599]
service:pylabs env:production @event:database.query_failed
service:pylabs env:production @event:auth.oauth_failed -@code:google-cancelled
```

For a metric ratio monitor, first map a complete native request export into the custom `pylabs.http.requests` counter with `env` and `status_class` tags. Then the query can be:

```text
sum(last_5m):sum:pylabs.http.requests{env:production,status_class:5xx}.as_count() / sum:pylabs.http.requests{env:production}.as_count() > 0.01
```

Add the minimum-volume condition as a composite monitor using total requests >100. That metric does not appear automatically by installing this repository, and sampled application logs must not feed its denominator. Keep Datadog optional; the native dashboard path requires no third-party log processor.

## External availability monitor

`docs/monitoring/pingdom-check.json` supplies the HTTP check parameters: HTTPS `mahadi.net`, `/api/health`, 1-minute resolution, and notification after three consecutive failed checks. Use the [Pingdom API documentation](https://docs.pingdom.com/api/) or the account's check editor to create it and bind approved user/team notification targets. Confirm that the account plan supports 60-second checks and that any integration destination respects the failure threshold; integration delivery may have separate semantics. Replace the empty `userids` value with the comma-separated, verified account user IDs before applying the check. Do not treat an empty recipient selection as successful alert setup.

The public endpoint is liveness only. Add a separate lower-frequency secret-protected readiness check at `/api/health?ready=1` with `Authorization: Bearer HEALTH_CHECK_TOKEN`, stored in the monitoring provider's secret facility. Readiness returns `ok`, `degraded` or `error`; degraded/error use HTTP503. It verifies D1 schema, application configuration and R2 binding availability, not a live provider SMS/OAuth exchange or an R2 write.

Acceptance requires three controlled failed staging probes, a delivered alert, a recovery notification, documented operator ownership, and a link to the monitor/dashboard records. Record UTC timing without credentials. No GitHub workflow monitors the deployment; `pnpm monitor` is a manual readiness probe (see [OBSERVABILITY_RUNBOOK.md](OBSERVABILITY_RUNBOOK.md)).
