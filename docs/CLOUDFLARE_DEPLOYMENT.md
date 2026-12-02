# Cloudflare deployment, v1.7.3 operations

Audit reference: §1, §8, §9 and §11. Use [DEPLOYMENT_CHECKLIST.md](DEPLOYMENT_CHECKLIST.md) as the acceptance record, [TESTING_EVIDENCE.md](TESTING_EVIDENCE.md) for measured local results and [AGENTS.md](../AGENTS.md) for architectural invariants. Older reports are historical evidence, not passing deployment certificates.

## Environments and bindings

| Environment | Application / runner | D1 and R2 |
|---|---|---|
| Production | `pylabs` at `https://mahadi.net`; independent runner at `https://runner.mahadi.net/python-runner.html` | Binding `DB` database `mahadi-labs`; binding `BUCKET` bucket `mahadi-labs`. Confirm IDs in `wrangler.jsonc`. |
| Staging | `pylabs-staging` and `pylabs-python-runner-staging` on operator-provisioned origins | Separate database/bucket `mahadi-labs-staging`; replace all-zero database ID and `YOUR_SUBDOMAIN` placeholders before deployment. |
| Staging-prod | `pylabs-staging-prod` and `pylabs-python-runner-staging-prod` on `mhasancy.workers.dev` (Wrangler environment `staging-prod`) | Separate database/bucket `mahadi-labs-staging-prod`, its own secrets. Deploy with `pnpm runner:deploy:staging-prod`, then `pnpm deploy:cf:staging-prod`. No cron triggers: the Workers Free limit of 5 per account is used by production, staging and the tail logger, so hourly and daily maintenance (season close, summaries, retention) do not run there. |

Keep runner bindings isolated from the app. Do not place both origins on the same authenticated application handler. `NEXT_PUBLIC_*` values are build inputs and must match the selected environment. Keep local database/storage fallback flags out of Workers vars/secrets. D1 Sessions uses the same logical `DB` with native read replication; do not invent a separate `DB_READ` database as a replica. Follow [D1_READ_REPLICAS.md](D1_READ_REPLICAS.md).

## Pre-deployment gates

Install the pinned Node 24+ and pnpm version using the lockfile. Rehearse all outstanding migrations after unchanged 0001–0013 (currently through 0027; see the migration rollback runbook for 0018–0027 recovery notes). Do not reseed an existing administrator. Run the local gates below. CI (`.github/workflows/ci.yml`) runs only part of this list; it does not run the runner, browser, SBOM or release steps.

```bash
pnpm install --frozen-lockfile
pnpm db:migrate:local
pnpm typecheck
pnpm lint --max-warnings=0
pnpm test
pnpm test:security
pnpm test:integration
pnpm test:coverage:check
pnpm docs:validate
pnpm verify
pnpm runner:assets
pnpm runner:build
pnpm exec vitest run tests/runner-frame.test.ts
pnpm test:runner:assets
pnpm test:runner:input
pnpm exec playwright install chromium
pnpm test:a11y
pnpm test:runner
pnpm build:cf
pnpm verify:bundle
pnpm analyze:bundle
pnpm test:worker
pnpm audit:deps
pnpm sbom:generate
pnpm release
pnpm release:check
```

Browser tests use configured disposable test accounts/resources. Do not launch uncontrolled load generators against production. The bundle analyzer reports static/build artifacts separately and enforces the actual 64 MiB uncompressed deployable Worker limit against Wrangler dry-run output. Browser gzip totals are a separate diagnostic, not the Worker upload limit. See the [current Cloudflare Worker-size documentation](https://developers.cloudflare.com/workers/platform/limits/#worker-size). Capacity depends on the actual account plan and measured runtime. Review [PERFORMANCE_IMPROVEMENTS.md](PERFORMANCE_IMPROVEMENTS.md).

## Secrets and policy settings

Native asset/input tests exercise workerd ASSETS and real Pyodide in Node; they do not replace browser CSP, interaction or accessibility checks. The input test's experimental Node JSPI flag is a test setting, not a learner configuration. Record unavailable browser checks as incomplete and consult [TESTING_EVIDENCE.md](TESTING_EVIDENCE.md).

Create independent strong values for `RECOVERY_PEPPER`, `RATE_LIMIT_SECRET`, `CRON_SECRET` and `HEALTH_CHECK_TOKEN`. Configure the exact `ADMIN_EMAIL` identity. Optional Google requires its client ID/secret and exact callback; optional SMS requires an HTTPS gateway and API key. Add `PRIVACY_CONTACT_EMAIL` only for an operator-monitored address. `ADMIN_PASSWORD` is a provisioning input and must not be embedded in the Worker config or release. The current opaque-session design does not consume `SESSION_SECRET`.

For example, set one secret interactively in staging, then repeat for the required independent secrets:

```bash
pnpm exec wrangler secret put RECOVERY_PEPPER --env staging
pnpm exec wrangler secret put RATE_LIMIT_SECRET --env staging
pnpm exec wrangler secret put CRON_SECRET --env staging
pnpm exec wrangler secret put HEALTH_CHECK_TOKEN --env staging
```

Use separate production secrets and provider callback configurations. Never paste secret values into commands/history, docs, CI logs or screenshots. Validate the 600,000-round password target with `pnpm password:probe` and a hosted CPU rehearsal before setting the matching `PBKDF2_VALIDATED_ITERATIONS`. Review [CREDENTIAL_ROTATION.md](CREDENTIAL_ROTATION.md) for emergency rotation and session revocation.

### Bot protection: Turnstile and edge rules (operator steps)

Turnstile on sign-in and sign-up is opt-in. With `TURNSTILE_SITE_KEY` empty, the gate is off and the pages are unchanged.

1. In the Cloudflare dashboard (Turnstile), create one widget per environment for the exact hostnames. Use the "Managed" mode.
2. Put the public site key in the `TURNSTILE_SITE_KEY` var of that environment in `wrangler.jsonc`. Store the secret with `pnpm exec wrangler secret put TURNSTILE_SECRET_KEY [--env staging]`.
3. Once a site key is set, a missing secret, a missing token, a network error or a four-second timeout all refuse the attempt (fail closed). The check runs after the per-account rate limit and before any password hashing. The CSP opens `https://challenges.cloudflare.com` (frame, connect, script host) on every page while a site key is set, because client-side navigation keeps the policy of the page the visit started on; with no site key the policy is unchanged.
4. Verify in staging: the widget renders, the submit button stays disabled until it passes, and a replayed or empty token is refused.

Edge rules cost the Worker nothing because they run before it. Create them yourself in the dashboard (Security, WAF, Custom rules); a code change cannot and should not toggle account security settings. Suggested block expression for paths no route serves:

```
(http.request.uri.path in {"/console" "/account/login" "/admin/login" "/v1/graphql"}) or (http.request.uri.path contains "/.env") or (http.request.uri.path contains "/.git/") or (http.request.uri.path contains "wp-login") or (http.request.uri.path contains ".php")
```

Optionally turn on Bot Fight Mode (Security, Bots). It can challenge legitimate automation such as monitors and the E2E suite, so exempt those first. Record what was enabled in [TESTING_EVIDENCE.md](TESTING_EVIDENCE.md) only after observing it.

## Staging deployment and acceptance

Take/rehearse consistent database and R2 recovery records. `pnpm deploy:cf` / `pnpm deploy:cf:staging` apply pending remote migrations themselves; do not run `pnpm db:migrate:d1` by hand before a deploy. `script/deploy-migrations.mjs` orders them: expand migrations are applied after the gates and before the Worker deploy; contract migrations listed in `CONTRACT_MIGRATIONS` (currently `0029_drop_study_timers.sql`) are applied only after the new Worker is live, because the previous code may still read what they drop. Before a contract migration the script exports its dropped tables to gitignored `backups/` and aborts the migration if that export fails; before any apply it prints the Time Travel bookmark. A deploy whose pending set mixes contract and expand migrations is refused before the gates. `script/deploy.mjs` also refuses to deploy when tracked files are uncommitted. Every app route other than `NEXT_PUBLIC_APP_URL` must be listed in `ALIAS_HOSTS`; middleware sends those hosts to the canonical origin with a 308, because uploads and telemetry accept only that origin (production: `mahadi.net` → `pylabs.mahadi.net`). The production runner serves only `runner.mahadi.net` (`workers_dev: false`) and allows only `https://pylabs.mahadi.net`; the preflight rejects a configuration that breaks either rule. For a legacy database reconcile real bucket inventory and billing before unpausing storage. Deploy the independent runner, then the matching application (`pnpm runner:deploy:staging`, `pnpm deploy:cf:staging`). These commands change hosted resources and require the operator's provisioned account/environment.

Both components must use **pylabs-python-v3**. Deploy in one change window, runner first, then hard-refresh clients; v2/v3 pairings cannot exchange continuing-input messages. Keep a matching hardened rollback pair. For local upgrades preserve environment/database/uploads, restart both `pnpm runner:dev` and `pnpm dev`, and hard-refresh. Migration 0016 remains required. See [V1_7_3_UPDATE.md](V1_7_3_UPDATE.md).

Runner acceptance must include no download before Run, live multi-prompt continuation, explicit batch fallback, Stop while waiting, active/wait/absolute deadlines, fresh independent runs, pagehide cleanup and inline extensionless stdlib delivery. Verify one activity submission per started Run, with none per answer. Current native passes do not prove the reported Windows/IDM browser combination.

Verify signup/sign-in/reset, server-scored quiz replay and certificate lookup, raw streaming upload/version conflict/share/revoke, private file 304/range authorization, self-erasure and queued physical cleanup. Test the actual asset response CSP/CORS/HSTS, not only source configuration. Exercise Run/input/Stop/timeout on the real independent runner origin. Scan the real hydrated pages and complete the manual keyboard/screen-reader checklist in [ACCESSIBILITY_REPORT.md](ACCESSIBILITY_REPORT.md).

Confirm public curriculum payloads exclude assessment keys and carry stable ETag/cache headers without cookies/bookmarks. Confirm authenticated pages and files remain private/no-store. Verify replica-eligible summaries and primary authorization/read-after-write behavior with native D1 sessions.

Run a measured authorized load rehearsal with separate synthetic learner sessions. Record concurrency, geographic distribution, think time, journey mix, p95/p99, failure rate, Worker CPU/memory, D1 reads/writes/latency, R2 operations and device-side runner initialization. A public read-only 1,000-client result is not a 10,000-learner authenticated launch test.

## Production and first 24 hours

Deploy only the reviewed compatible release after migration/secret/rollback acceptance. Keep the last known good hardened Worker and matching runner version recorded. Observe errors and latency for at least 15 minutes before increasing traffic; validate protected readiness and a complete synthetic journey after each traffic step.

- Confirm native invocation logs/traces, request correlation, redaction and actual provider retention. Verify alarm delivery with an intentional safe staging failure; a committed query is not an installed alarm.
- Confirm the hourly cleanup/leaderboard/current-day job and midnight-UTC daily aggregation trigger. Inspect skipped/busy/failed jobs and dead letters, not only HTTP status. Hourly catch-up handles at most two missing/stale closed UTC days from the prior 31 days; record `catchUp.remaining` and investigate over-limit 503 responses.
- Track errors, p95/p99, D1 cost and queueing, storage retained bytes/operation budgets, OAuth/SMS failures, rate denials and client initialization reports against the pre-rollout baseline.
- Check after a real learner session that completion/XP are correct, shared access revocation is immediate and no deleted/excluded identity remains in cached leaderboard output.
- Inspect feedback expiry and object cleanup age. Record the log/backup retention and deletion replay owners required by [DATA_RETENTION.md](DATA_RETENTION.md).
- Maintain on-call coverage and a rollback decision owner. Use [INCIDENT_RESPONSE.md](INCIDENT_RESPONSE.md) and [MIGRATION_ROLLBACK.md](MIGRATION_ROLLBACK.md); never restore the pre-containment insecure app.

Operational dashboards, hosted load measurements, legal/institutional review, provider credentials and disaster-recovery rehearsal require real deployment evidence. A successful local build does not establish them.
