# Post-launch validation procedure

How to prove the release works on hosted resources. Every gate needs an owner,
dated evidence in `docs/TESTING_EVIDENCE.md`, and an explicit accept/rollback
decision. Run gates in order; stop the rollout at the first red gate.

Preconditions: staging Worker + D1 + R2 + runner provisioned with IDs distinct
from production (`wrangler.jsonc` env staging); all secrets set via
`wrangler secret put NAME --env staging` (never in `vars` or chat logs);
migrations 0001–0025 applied to staging (`wrangler d1 migrations apply DB --remote --env staging`);
`NEXT_PUBLIC_*` values matching staging origins.

## Gate A — staging deploy + smoke

1. `pnpm deploy:cf:staging`, then `pnpm test:worker` (dry-run + smoke) against staging.
2. Protected readiness: `GET /api/health?ready=1` with `HEALTH_CHECK_TOKEN` → `ok` (degraded/error is red).
3. Exercise auth, one quiz finalize, one file upload/download/delete, one certificate verify on staging.
4. Accept: all green + smoke output saved. See `CLOUDFLARE_DEPLOYMENT.md`, `DEPLOYMENT_CHECKLIST.md`.

## Gate B — password cost on Workers

1. Run `pnpm password:probe` against staging; confirm PBKDF2 600,000 iterations complete within the hosted CPU budget and `PBKDF2_VALIDATED_ITERATIONS` matches.
2. Accept: probe output saved; `wrangler.jsonc` 100k floor raised only with fresh probe evidence. Never lower the work factor to fix latency.

## Gate C — storage baseline, then unpause

1. Record real R2 inventory + billing baseline for the app bucket; reconcile against `storage_accounts`/`storage_usage_ledger`.
2. Only then flip `STORAGE_PAUSED` to `false` (it ships `true`); keep in-flight semantics per `IMPLEMENTATION_STORAGE.md`.
3. Accept: baseline numbers + reconciliation note saved.

## Gate D — backup, restore, and rollback rehearsal (staging)

1. D1 export + R2 inventory snapshot (see `MIGRATION_ROLLBACK.md` rehearsal steps, `DATA_RETENTION.md`).
2. Practice restore on an isolated copy; confirm revoked sessions/OTPs are NOT resurrected and forged quiz authority cannot re-enter.
3. `wrangler rollback` drill on staging; confirm forward-only migration policy (never downgrade schema).
4. Accept: rehearsal log with durations, RTO/RPO observations, and owner sign-off.

## Gate E — load ramp with error budgets

1. `pnpm test:load` / `pnpm test:load:journeys` against staging origins only (guarded; never production).
2. Watch D1 Row Metrics (rows read/written, not queries), Worker error rate/latency, R2 Class A/B ops vs the 900k/9M budgets.
3. Accept: ramp log + metrics snapshot. Never claim a user count beyond what was measured.

## Gate F — monitoring and alerts

1. `pnpm monitor`; confirm alert rules fire to a watched channel (`ALERTING_RULES.md`, `OBSERVABILITY_RUNBOOK.md`).
2. Review logs for 5xx, rate-limit events, job-lease contention, auth failures. Logs must never contain tokens, OTPs, code, or PII.
3. Accept: alert-delivery proof + log review note.

## Gate G — credential rotation drill

1. Rotate one non-critical secret on staging per `CREDENTIAL_ROTATION.md`; confirm zero-downtime pickup and old-bearer rejection.
2. Accept: rotation log. Production rotation follows the same steps with separate credentials.

## Gate H — assistive tech, mobile, bfcache

1. Repeat the automated axe suite on staging (`pnpm test:a11y` against staging base URL); manual screen-reader + keyboard pass on signin → lesson → quiz → certificate flows.
2. Note: bfcache stays unavailable by design (`private, no-store` on authenticated HTML); do not "fix" it by weakening caching.
3. Accept: scan results + manual pass notes.

## Environment caveat (Windows)

`script/e2e-server.mjs` spawns `pnpm` subtasks; if `pnpm` is not on `PATH` for child processes, it exits 1 silently. Either ensure `pnpm` resolves for spawned processes or replicate its steps manually (migrate → seed → `runner:build` → `build` with E2E env, then `test-runner.mjs` + `next start`, then run Playwright with `E2E_BASE_URL`).

## Sign-off

| Gate | Owner | Evidence | Date | Decision |
|---|---|---|---|---|
| A staging smoke | | | | |
| B password cost | | | | |
| C storage baseline | | | | |
| D backup/rollback drill | | | | |
| E load ramp | | | | |
| F monitoring | | | | |
| G rotation drill | | | | |
| H AT/mobile | | | | |
