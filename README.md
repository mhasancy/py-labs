# PyLabs / PyLabs — v1.9.0

Complete source for the P0/P1 security fixes, P2 operations and performance improvements, and v1.9.0 accessibility, feedback telemetry, and multi-device enhancements. The app uses Next.js/OpenNext with native Cloudflare D1/R2. Learner Python executes in disposable browser workers on an independent origin.

Code execution batches Python messages and screen updates across the Playground, lesson examples and practice exercises. Previous output remains visible, Run/Stop controls stay in place, and practice checks become available while progress saves separately. Long snippets render within a bounded editor viewport. Text zoom can be set globally or per-page with cross-device persistence. Feedback submissions preserve high-resolution screenshots and detailed client telemetry for administrator diagnosis. Read the comprehensive [Developer guide](docs/DEVELOPER_GUIDE.md) and [D1 read-quota measurements](docs/D1_READ_QUOTA_STATUS.md). Migrations extend through **0024_first_attempt_quiz_xp.sql** plus **0025_performance_indexes_2.sql**; apply all outstanding migrations before starting the app.

[![Coverage gate thresholds: 70 percent statements, lines and functions; 60 percent branches; password 95 percent](docs/coverage-policy.svg)](docs/COVERAGE_POLICY.md)

The badge states the configured thresholds. Actual measured results are in [testing evidence](docs/TESTING_EVIDENCE.md); coverage scope is defined in [COVERAGE_POLICY.md](docs/COVERAGE_POLICY.md). This repository does not establish 10,000 concurrent-learner capacity. Hosted credentials, resources, replication, load, alerts and recovery require deployment evidence.

## Start here

| Need | Document |
|---|---|
| Complete developer & engineering guide | [Developer guide](docs/DEVELOPER_GUIDE.md) and [architecture](docs/ARCHITECTURE.md) |
| Every finding, implementation and compatibility change | [Security audit summary](docs/SECURITY_AUDIT_SUMMARY.md) |
| Deployment sequence and acceptance record | [Deployment checklist](docs/DEPLOYMENT_CHECKLIST.md) and [Cloudflare runbook](docs/CLOUDFLARE_DEPLOYMENT.md) |
| Measured performance, coverage and test scope | [Performance improvements](docs/PERFORMANCE_IMPROVEMENTS.md), [testing evidence](docs/TESTING_EVIDENCE.md), [accessibility report](docs/ACCESSIBILITY_REPORT.md) |
| Migrations 0001–0025 and safe recovery | [Developer guide](docs/DEVELOPER_GUIDE.md), [migration runbook](docs/MIGRATION_RUNBOOK.md), [rollback procedures](docs/MIGRATION_ROLLBACK.md) |
| D1 sessions, summaries and cache rules | [D1 read replication](docs/D1_READ_REPLICAS.md), [database performance](docs/DATABASE_PERFORMANCE.md), [caching strategy](docs/CACHING_STRATEGY.md) |
| Actual HTTP endpoints and typed actions | [API reference](docs/API_REFERENCE.md), [contracts](docs/API_CONTRACTS.md), [OpenAPI](openapi.yaml) |
| Monitoring, incidents and credentials | [Alert rules](docs/ALERTING_RULES.md), [incident response](docs/INCIDENT_RESPONSE.md), [credential rotation](docs/CREDENTIAL_ROTATION.md) |
| Privacy, erasure and dependencies | [Data retention](docs/DATA_RETENTION.md), [privacy assessment](docs/PRIVACY_IMPACT_ASSESSMENT.md), [dependency management](docs/DEPENDENCY_MANAGEMENT.md) |
| Complete copyable files and developer rules | [Complete changed files](docs/COMPLETE_UPDATED_FILES.md), [AGENTS.md](AGENTS.md) |

## Local setup

Use Node 24 and pnpm 11.19.0. Copy `.env.example` to `.env.local` and fill the required local values; distributed secrets are blank. Keep the app and runner origins distinct even during development.

```bash
pnpm install --frozen-lockfile
pnpm db:migrate:local
pnpm runner:assets
pnpm password:probe
```

Start `pnpm runner:dev` in one terminal and `pnpm dev` in another. The runner command verifies or installs its pinned assets before building. When upgrading, preserve local configuration/data, apply missing migrations through **0024** (plus **0025**), stop and restart **both** servers, and hard-reload open app tabs. v1.9.0 retains `pylabs-python-v3`; existing administrators do not need seeding again. The default app is `http://127.0.0.1:3000`; `NEXT_PUBLIC_PYTHON_RUNNER_URL` must be `http://127.0.0.1:8788/python-runner.html`, including that path. The runner root `/` is not the execution page. `localhost` and `127.0.0.1` are explicitly permitted development hosts; use one app hostname consistently.

Live input uses an actual suspend/resume capability probe; the Playground always runs programs interactively and never restarts source with old answers. Browsers without live-input support cannot run Playground programs that read `input()` (no batch mode exists). Stop also works while waiting. Active execution has a five-second elapsed budget, each input wait allows 120 seconds, and the entire run has a 300-second lifetime; browser support and real device behavior require separate verification.

Explicit local flags enable SQLite/filesystem fallback and must never be configured on Cloudflare Workers. `ADMIN_PASSWORD` is needed only for deliberate operator provisioning with the seed command; it must meet the 8–64-character policy and never enter source or a release archive.

## P2 behavior

- Database queries have domain owners. Incremental practice/daily summaries and indexed reads replace additional history scans. Current verified XP keeps one authoritative source; historical daily XP is not invented.
- Request-scoped D1 Sessions permit eligible display reads on native replicas. Authentication, revocation, file grants, quotas and finalization remain primary. Bookmarks and primary barriers establish consistency; a five-second timer cannot prove a replica caught up.
- React Compiler is enabled using the installed framework's supported configuration. Dashboard server sections stream independently. The bundle report measures actual Wrangler upload output separately from assets and all emitted browser chunks.
- Public curriculum metadata uses content-addressed URLs and ETags. Personalized HTML, assessments, private files and errors remain private/no-store. The public metadata endpoint contains no answer keys.
- Hourly jobs clean storage/retention, refresh the leaderboard and aggregate today. Bounded catch-up repairs at most two missing or stale closed UTC dates from the previous 31 days. A midnight job aggregates yesterday; over-limit jobs fail without accepting truncated totals.
- API request correlation, alert configuration, dependency/history secret scans, production/build SBOMs, OpenAPI validation, coverage gates and axe/keyboard tests are part of the maintained workflow.
- Learners can erase their own account after a fresh login and explicit confirmation. Sessions, linked feedback, shares, progress, certificates and per-account summaries are removed; durable cleanup tracks physical R2 deletion. Operator-account transfer and provider/backup retention are separate responsibilities.

P2 schema files are **0014** and **0015**; v1.7.1 adds **0016_read_budget.sql** for an atomic playground counter and partial history indexes. v1.7.4 adds **0017_quiz_xp_awards.sql** to record each newly finalized attempt's actual incremental award; historical awards remain unknown rather than fabricated. Migration **0024_first_attempt_quiz_xp.sql** redirects quiz XP to first-attempt receipts (+2 correct / −2 incorrect floored at zero, +10 first perfect; retakes earn nothing), and **0025** adds covering indexes for the admin directory, leaderboard rank and file listings. Existing migrations remain unchanged; apply them in order and budget the one-time backfills. Historical client-scored quiz results still require a verified final retake at 80% for certification, browser coding results remain practice, legacy storage must be reconciled and existing quarantine flags remain enforced. The upload-format update accepts all 56 requested extensions for new uploads; see [installation and policy details](docs/UPLOAD_FORMATS_UPDATE.md).

## Contributing and verification

Run the production behavior and contract gates:

```bash
pnpm typecheck
pnpm lint --max-warnings=0
pnpm test
pnpm test:security
pnpm test:integration
pnpm test:coverage:check
pnpm docs:validate
pnpm verify
```

The V8 gate measures `src/lib`, database behavior, actions, API routes and jobs, including unimported files in those globs. Minimums are 70% lines/functions/statements and 60% branches; `password.ts` requires 95% for every metric. Do not lower thresholds, exclude untested business functions or use generated percentages as evidence without running the tests. React rendering, generated assets and tools have separate verification scopes. Inspect the JSON/HTML coverage report and add assertions for missing behavior rather than tests that merely import a module.

Then exercise browser and Worker boundaries. Build/test commands sharing `.next` or `.open-next` must run sequentially:

```bash
pnpm exec playwright install chromium
pnpm test:a11y
pnpm test:runner
pnpm build:cf
pnpm verify:bundle
pnpm analyze:bundle
pnpm test:worker
pnpm benchmark:database
pnpm benchmark:d1:reads
pnpm benchmark:execution
```

For dependency and source-release verification:

```bash
pnpm audit:deps
pnpm sbom:generate
python3 script/install-security-tools.py
pnpm scan:secrets
pnpm release
pnpm release:check
```

The CI secret workflow additionally scans full available Git history. A source ZIP has no Git history to attest. The package includes pinned hash-verified Pyodide/CodeMirror assets, licenses, complete source, migrations and runbooks. Dependencies are installed from the lockfile; databases, uploads, local environment files, raw logs, node_modules and private source maps are excluded.

Production defaults retain the original `mahadi.net` / `mahadi-labs` configuration; confirm ownership before use. Staging placeholders intentionally fail deployment preflight. Provision separate app/runner/D1/R2 resources, set real secrets, apply migrations explicitly and complete the [deployment checklist](docs/DEPLOYMENT_CHECKLIST.md) before running `pnpm deploy:cf:staging` or `pnpm deploy:cf`.
