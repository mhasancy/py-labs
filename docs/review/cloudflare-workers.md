# Cloudflare Workers review: wrangler config, bindings, secrets, flags, generated Worker, runner

Scope: root `wrangler.jsonc` (production + `env.staging`), `custom-worker.mjs`, `open-next.config.ts`, the generated `.open-next/worker.js`, `runner/wrangler.jsonc` + `runner/src/worker.ts`, and the small `tail-logger/` Worker that the root config binds as a tail consumer. Report only; no source edited.
Date: 2026-10-05. Method: file reads against the installed `wrangler@4.143.1` schema and `@opennextjs/cloudflare@1.20.6`. Nothing was deployed, no hosted Cloudflare account was queried (the Cloudflare MCP is not authorised in this session), so hosted state (which secrets exist, dashboard-only vars, actual logs) is **not verified**.

## Task list (agent rule)

- [x] Read root and runner wrangler configs, tail-logger config
- [x] Read custom entrypoint, OpenNext config, generated worker, deploy/preflight/bundle scripts
- [x] Check secrets handling (config, `.gitignore`, preflight, runtime reads)
- [x] Check compatibility date/flags, observability, env inheritance against the installed schema
- [x] Write this report and the `docs/AGENT_LOG.md` entry
- [ ] Owner: verify hosted secrets/vars and act on the findings below

## Summary

The setup is in good shape: separate staging resources, a preflight that blocks secrets in `vars`, fail-closed bindings, traces on, a runner with no bindings. No hardcoded secrets or critical misconfiguration found. The items worth acting on are medium/low: PBKDF2 cost below the documented target, secrets not declared to Wrangler, the staging tail-consumer sharing the prod log DB, and the runner having observability off.

| # | Sev | Area | Finding |
|---|---|---|---|
| 1 | Medium | Config vs invariant | `PBKDF2_ITERATIONS` is `100000` (prod and staging); AGENTS.md targets 600,000 |
| 2 | Medium | Secrets | Secret names are not declared (`secrets.required`); typed env contains none of them |
| 3 | Medium | Observability | Staging inherits `tail_consumers`, writing staging rows into the single prod-named log DB |
| 4 | Low | Observability | Runner has `observability.enabled: false` |
| 5 | Low | Secrets | `ADMIN_EMAIL` is read at runtime but is in neither `vars` nor the preflight secret list |
| 6 | Low | Entry point | `syncProcessEnv` copies every string binding (secrets included) into `process.env` on every request |
| 7 | Low | Compat | Date `2026-09-02` is current; unreviewed flags noted below |
| 8 | Low | Tail logger | No staging/env split, no observability, schema applied by hand |
| 9 | Info | Generated Worker | Durable Object exports exist with no binding/migration (unused, harmless today) |
| 10 | Info | Entry point | `robots.txt` edge cache only works on routed custom domains |

## Findings

### 1. PBKDF2 iterations below the documented target (Medium)

`wrangler.jsonc:23-24` and `:76-77` set `PBKDF2_ITERATIONS` and `PBKDF2_VALIDATED_ITERATIONS` to `100000`. `script/deploy-preflight.mjs` accepts anything from 100,000 to 600,000 as long as the two vars match, so the gate passes at the floor. AGENTS.md says "Target 600,000 rounds, prove the actual selected cost with workerd and hosted CPU tests". The file comments (custom-worker.mjs:19) mention the free-plan CPU limit, which is a plausible reason for the lower value, but nothing in the config records that decision.
Action: record in `docs/` why 100,000 is selected (CPU limit on the current plan, probe result) or raise it after a hosted CPU test. The preflight cannot tell a deliberate floor from an unreviewed default. Note both values are plain `vars`, so "validated" is an assertion, not an attestation; it is not machine-checked against the probe output.

### 2. Secrets are undeclared to Wrangler (Medium)

Runtime reads these as secrets (grep of `src/`): `CRON_SECRET`, `RATE_LIMIT_SECRET`, `RECOVERY_PEPPER`, `HEALTH_CHECK_TOKEN`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `SMS_API_KEY`, `SMS_API_TOKEN`, `SMS_GATEWAY_URL`, `CLOUDFLARE_CACHE_PURGE_TOKEN`, `CLOUDFLARE_CACHE_ZONE_ID`. None appears in `wrangler.jsonc`, which is correct for values, but the installed schema (`config-schema.json:418`) supports `secrets.required`, which this repo does not use. Consequences:
- `wrangler.types.env` is deliberately empty, so `cloudflare-env.d.ts` carries no secret names. Every read is an untyped `process.env.X` string, and a typo is a silent `undefined`.
- Nothing in preflight or deploy checks that the secrets exist on the target Worker. `deploy.mjs` runs 11 gates but no `wrangler secret list`. `/api/health` checks four names at runtime (health/route.ts:23), which is after deploy.
- `secrets` is not inherited by `env.staging`, so it would have to be repeated there.
Action: add `secrets: { required: [...] }` at the top level and under `env.staging`, then regenerate types with `pnpm cf:types`; consider a `wrangler secret list` check in preflight. The empty `wrangler.types.env` still keeps the generated file machine-independent.

### 3. Staging inherits the tail consumer (Medium)

`tail_consumers: [{ service: "pylabs-tail-logger" }]` is declared once at the top level. Per the installed schema it is not listed as non-inheritable, so `env.staging` (`pylabs-staging`) inherits it; the tail Worker has a single `LOGDB` (`pylabs-logs`) and the `req_log` table has no environment column. Staging and production rows mix and cannot be told apart; staging load tests will inflate production metrics and eat into the 3-day retention.
Action: add an `env` (or the worker name) column, or set `tail_consumers: []` under `env.staging`. Confirm the actual inheritance with `wrangler deploy --dry-run --env staging` output; I read the schema, not the resolved config.

### 4. Runner observability disabled (Low)

`runner/wrangler.jsonc:10` sets `"observability": { "enabled": false }`. The runner is a stateless asset-serving Worker with no bindings, so the privacy argument (no user data passes through it, only static files and headers) is reasonable and may be intentional. The cost is that a misconfigured allowlist (503 "Runner origin allowlist is not configured", worker.ts:16) or a missing asset (503, :37) produces no log or trace. If you want signal, enable logs with a low `head_sampling_rate`; the runner never logs request bodies.

### 5. `ADMIN_EMAIL` not covered by the secret guard (Low)

`src/lib/roles.ts:19` reads `process.env.ADMIN_EMAIL`; it is not in `vars` and not in the preflight's forbidden-in-vars list (`ADMIN_PASSWORD, GOOGLE_CLIENT_SECRET, RECOVERY_PEPPER, RATE_LIMIT_SECRET, CRON_SECRET, HEALTH_CHECK_TOKEN`). An email is not a credential, but it is the sole admin identity. If it exists only as a dashboard var, `wrangler deploy` with `vars` declared in config does not remove dashboard-only vars automatically unless `keep_vars` is unset, which makes it hard to tell where it lives. Decide whether it is a secret or a var, put it in one place, and include it in `secrets.required` or `vars` and in the preflight.

### 6. `syncProcessEnv` on every request (Low)

`custom-worker.mjs:7-14` copies every string env value, including all secrets, into `process.env` on each fetch and scheduled call. This is what lets `process.env.X` work under `nodejs_compat`, and the values are isolate-constant, so there is no cross-request leak. Two caveats: it is O(bindings) per request, and anything that serialises or logs `process.env` would expose secrets (the repo's log allowlist rules cover this, but there is no test that asserts it). Low risk; leave as is, or copy once per isolate.

### 7. Compatibility date and flags (Low)

- `compatibility_date` `2026-09-02` on all four Workers (app, runner, tail-logger; consistent). Today is 2026-10-05, about a month old: current. Advancing is routine maintenance, not a defect.
- `nodejs_compat` present on the app, which needs it. Absent on the runner and tail-logger, which use only Web APIs. Correct.
- `global_fetch_strictly_public` on the app: fetches to other Workers on the same zone must use bindings. The app uses no service bindings, so no breakage; consistent with the documented "SMS is HTTPS, bounded and fail-closed". Worth a comment in the config saying why it is set; there is none (JSONC allows comments).
- No `limits.cpu_ms`, `placement`, or `smart placement` configured. Not a defect; relevant to finding 1 (CPU headroom).

### 8. Tail-logger Worker (Low)

`tail-logger/wrangler.jsonc`: no environments, no observability, `schema.sql` applied manually (no `migrations_dir`), cron `15 * * * *` deletes rows older than 3 days. It stores method, pathname (no query string, honouring the logging rules), status, CPU and wall time and a 200-char exception message. Exception messages can contain user-influenced text; they are truncated but not allowlisted. Low risk given 3-day retention.

### 9. Generated Worker (Info)

`.open-next/worker.js` (2.2 KB, OpenNext 1.20.6) handles skew protection, image routes, the middleware handler, then the server handler. It re-exports `DOQueueHandler`, `DOShardedTagCache` and `BucketCachePurge`; `custom-worker.mjs:5` re-exports them too. `wrangler.jsonc` declares no `durable_objects` and no migrations, and `open-next.config.ts` configures no queue or tag cache, so these classes are never instantiated. Harmless now; if an incremental cache or queue override is ever added, the binding and migration entries become mandatory (the config comment already points to `docs/decision-log.md`).
- Assets: `ASSETS` binding with directory `.open-next/assets` and no `run_worker_first`, so static files bypass the Worker (cheapest path). `_headers` is present in the assets directory.
- `patches/@opennextjs__cloudflare@1.20.6.patch` rewrites pnpm symlinks into junctions on win32 only. It is a patch on a build tool and breaks if the pinned version changes; `verify:bundle` would still catch a bad bundle. Keep the pin exact (it is: `1.20.6`).
- `script/verify-worker-bundle.mjs` checks for native files, `@aws-sdk/client-s3` and `R2_ACCESS_KEY_ID` only. It does not check Worker size against the plan limit (that is `analyze:bundle`) or for `better-sqlite3` strings inside the bundled handler text, only filenames matching `better-sqlite3|\.node$`. A statically bundled copy under a different name would pass. Consider also grepping the handler text.

### 10. Entry point behaviour (Info)

- `/robots.txt` edge cache uses `caches.default`, which is a no-op on `workers.dev` hostnames (staging) and only effective on routed custom domains. Fine in production; staging will always render.
- Scanner paths return 404 before Next. `!env.DB` falls through to the handler so health/catalog work and data paths fail closed in the driver, as documented.
- `scheduled` throws if `CRON_SECRET` is missing or under 32 chars. The route compares with `matchesSecret` (a helper, not a raw `===`). The scheduled call builds its URL from `NEXT_PUBLIC_APP_URL`, which would throw on an unset value; it is set in both environments.
- Both cron schedules (`0 * * * *`, `0 0 * * *`) are declared in staging as well, so staging runs maintenance against the staging D1. Intended.
- No `ctx.passThroughOnException()`, no destructured `ctx`, one `ctx.waitUntil` correctly used. `Math.random()` appears only in UI animation, shuffles, log sampling (`src/db/client.ts:65`) and a username suffix (`src/db/queries/users.ts:77,81`); none are tokens or IDs of security value. The username suffix is a collision risk only, not a security one.

## Bindings

| Binding | Type | Production | Staging | Notes |
|---|---|---|---|---|
| `DB` | D1 | `mahadi-labs` | `mahadi-labs-staging` | separate IDs; `migrations_dir: migrations`; preflight blocks sharing |
| `BUCKET` | R2 | `mahadi-labs` | `mahadi-labs-staging` | native binding, no S3 path |
| `ASSETS` | assets | `.open-next/assets` | inherited | no `run_worker_first` |
| `LOGDB` | D1 | tail-logger only | none | see finding 3 |
| runner `ASSETS` | assets | `./public`, `run_worker_first: true` | inherited | Worker applies CSP/headers to every asset |

`vars`, `d1_databases`, `r2_buckets` and `triggers` are correctly repeated under `env.staging` (not inherited). Every binding read in code (`DB`, `BUCKET`) matches a declared binding name. D1 database IDs are committed in config; they are identifiers, not credentials. `database_id` values are not secrets but do make the account resources discoverable if the repo leaks.

## Secrets handling

- No secret values in `wrangler.jsonc`, `runner/`, `tail-logger/` or source. `.env.local` is git-ignored (`.gitignore:44 .env.*`); I read only its key names, not values. It holds local `GOOGLE_CLIENT_SECRET` and an admin password, which are on the developer's disk only.
- `.env.example`, `wrangler.types.env` and `cloudflare-env.d.ts` are tracked (the last is generated; do not hand-edit).
- Preflight rejects six named secrets appearing in `vars` and rejects `ALLOW_LOCAL_DATABASE/STORAGE`. It does not check hosted secret existence (finding 2) or reject unknown secret-looking names such as `SMS_API_TOKEN`.
- `CF_WEB_ANALYTICS_TOKEN` is an intentionally public beacon token (empty in both environments); not a secret.

## Runner Worker

- Own name, no D1/R2, only `ASSETS` and one var. Separate origin (`runner.mahadi.net`), `workers_dev: false` in production (enforced by preflight), `workers_dev: true` only in staging.
- Origin allowlist validated per request: must be exact origins, not equal to the runner origin, https (or loopback http). Invalid config returns 503 (fail closed).
- Headers: CSP with `frame-ancestors` from the allowlist, `connect-src 'none'` except the pinned Pyodide path on `/runtime.mjs`, HSTS, nosniff, `Origin-Agent-Cluster`, CORP same-origin. Only GET/HEAD with no query string.
- Production `RUNNER_ALLOWED_ORIGINS` is only `https://pylabs.mahadi.net`. The app is also routed on `mahadi.net` but `ALIAS_HOSTS` makes middleware redirect it, and preflight enforces that, so the framed origin is always the canonical one.
- No `compatibility_flags` needed. Observability off (finding 4). The Pyodide version `v314.0.5` is hardcoded in two regexes and a path in `worker.ts`; a version bump must change all of them together (covered by `test:runner:assets`).

## Re-check 2026-10-05 (second request)

Re-read `wrangler.jsonc`, `runner/wrangler.jsonc`, `tail-logger/wrangler.jsonc`, `custom-worker.mjs`, `open-next.config.ts` and the preflight lines cited above; findings 1–10 still match. One addition: `.open-next/worker.js` on disk is dated 2026-09-01, older than the `2026-09-02` compatibility date, so it is a stale local build. Run `pnpm build:cf` before trusting `verify:bundle` or `analyze:bundle` output.

## Not verified

- Hosted secrets, dashboard-only vars and actual D1/R2 resources: no Cloudflare access.
- Resolved per-environment config: `wrangler deploy --dry-run --env staging` was not run; inheritance claims come from the installed schema.
- Generated Worker size against the plan limit: see `docs/review/performance.md` and `pnpm analyze:bundle`.
- Compatibility-date change impact: not tested.
