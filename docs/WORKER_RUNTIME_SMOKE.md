# Built Worker runtime verification — v1.7

Run after installing locked dependencies:

```sh
pnpm build:cf
pnpm test:worker
```

The second command performs the Wrangler dry run and executes `script/smoke-worker.mjs`. It uses the actual compiled OpenNext/entrypoint bundle in the locked Miniflare/workerd runtime with native local D1, R2 and ASSETS. A separate in-memory fixture Worker applies the real migrations and creates synthetic data; no fixture route enters the production app. Random test credentials stay in memory. The test does not deploy or access production resources.

The current suite defines **15 checks**:

1. The compiled Worker starts and public liveness returns its minimal response.
2. A cold public curriculum request works before database migrations, with projected metadata matching its content hash.
3. Public curriculum ignores identity/request-ID/bookmark headers and retains immutable ETag/304 behavior.
4. Missing versions and forbidden query parameters return private/no-store errors.
5. Readiness rejects missing authorization.
6. Protected readiness fails closed before migrations.
7. Every migration applies through Wrangler's SQL splitter on native D1.
8. Protected readiness validates the migrated schema, configured password policy/environment and native R2 binding presence.
9. Overlapping requests receive fresh private request IDs and appropriate bookmarks without leaking authenticated context to another request or public liveness.
10. Next hydration scripts carry the fresh response CSP nonce and HSTS is present.
11. Native ASSETS serves fingerprinted Next chunks with immutable caching and the intended public CORS header.
12. Maintenance rejects missing credentials.
13. Authorized maintenance publishes real bounded leaderboard and current-day summaries from synthetic learner events.
14. The custom Worker's hourly Cron rebuilds real leaderboard/current-day summaries.
15. Its midnight Cron publishes the preceding UTC day's aggregate and releases the job lease.

A successful execution emits 15 `PASS` lines, JSON evidence with 15 `status: "pass"` records and exit code 0. That describes the suite's expected result, not a claim that it was run for every source revision. The observed current-release result and artifact identity belong in [TESTING_EVIDENCE.md](TESTING_EVIDENCE.md). Any failed assertion or recorded failure exits nonzero.

The scheduled tests use Miniflare's local `/cdn-cgi/local/scheduled` interface; it is not a public production endpoint. The readonly/public catalog checks run before schema initialization to catch accidental authentication/DB dependencies. Private context checks use overlapping authorized and unauthorized requests to catch isolate-global state leakage across separately bundled entrypoint/application modules.

The earlier v1.6 suite had 10 checks and exposed two defects that Node tests missed: a readiness query referenced the wrong summary table, and Next route headers did not reach static assets served directly by ASSETS. The retained fixes use `learning_quiz_best` and `public/_headers`. P2 extends the native runtime boundary checks; it does not replace browser isolation or hosted acceptance.

Startup/first-request timing includes local runtime initialization and is not hosted startup CPU. This suite does not prove regional D1 replication, real Google/SMS delivery, external alert delivery, a hosted rollback/restore drill, mobile browser memory behavior or 10,000-user capacity. Test those separately through [DEPLOYMENT_CHECKLIST.md](DEPLOYMENT_CHECKLIST.md).
