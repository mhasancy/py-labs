# PyLabs, v2.0.0

PyLabs is a set of three self-paced Python courses with server-scored quizzes and exams, a sign-in Lab for browser-run coding practice, XP seasons with leaderboards, a Python playground, private file storage and an administrator console. The app uses Next.js/OpenNext on Cloudflare Workers with native D1/R2 bindings. Learner Python executes in disposable browser workers on an independent origin.

This source carries the P0/P1 security fixes, the P2 operations and performance work, the v1.9.0 accessibility and multi-device changes, the remediation of the [2026-09-24 audit](docs/audit/production-readiness-audit-2026-09-24.md), and the v2.0.0 courses, Lab, lesson activities and XP ledger with seasons. Migrations extend through **0034_season_badge_indexes.sql**; apply all outstanding migrations before starting the app. Start with the [developer guide](docs/DEVELOPER_GUIDE.md).

[![Coverage gate thresholds: 70 percent statements, lines and functions; 60 percent branches; password 95 percent](docs/coverage-policy.svg)](docs/COVERAGE_POLICY.md)

The badge states the configured thresholds. Actual measured results are in [testing evidence](docs/TESTING_EVIDENCE.md); coverage scope is defined in [COVERAGE_POLICY.md](docs/COVERAGE_POLICY.md). This repository does not establish 10,000 concurrent-learner capacity. Hosted credentials, resources, replication, load, alerts and recovery require deployment evidence.

## What it is

- **Courses.** The course picker (`/courses`) lists Python Foundations, Practical Python and Python in Depth with their prerequisites. Every address starts with its section and names the course, without a version: a course page is `/courses/[course]` (for example `/courses/python-foundations`), a module `/courses/[course]/[module]` and a lesson `/courses/[course]/[module]/[lesson]`. Each course is six modules of lessons with worked examples, lesson quizzes, module exams and its own final exam (`/quizzes/[course]/[module]/[lesson]`, `/quizzes/[course]/[module]/exam`, `/quizzes/[course]/final-exam`). The pre-2026-12-07 singular addresses (`/course`, `/module`, `/lesson`, `/quiz`, `/exam`, `/lab`, `/cheatsheet`, `/certificate`) answer with a 308 to the new ones. The server issues and scores every assessment; client scores are rejected. Curriculum counts are in the [learning engine](docs/CONTENT_AND_LEARNING_ENGINE.md).
- **Certificates.** A verified final exam at 80% or better issues that course's certificate, with a public verification page (`/certificates`, `/certificates/[course]`; verification stays at `/certificate/verify/[id]`).
- **Labs.** Labs live only in the Lab section: the hub (`/labs`, `/labs/[course]`), module Labs with drills and the capstone (`/labs/[course]/[module]`) and lesson Labs (`/labs/[course]/[module]/[lesson]`). They require sign-in and nothing is locked by progress; the old `/practice` addresses redirect there. Every lesson has Read, Lab and Quiz pages linked by one switch. Exercise checks run in the browser, so a pass is saved as self-reported practice and earns no XP ([decision D-19](docs/decision-log.md)).
- **Playground.** `/playground` is open to guests. Programs run in a fresh interpreter per Run, with live `input()` where the browser supports it and a Stop control. Previous output stays visible until new output arrives.
- **Study tools.** Spaced review (`/review`), flashcards, a reference library, cheat sheets, notes, search and a user guide (`/guide`, formerly `/docs`).
- **Progress.** Dashboard, XP history (`/xp`), levels, achievements, season and all-time leaderboards with season badges, notifications, and global or per-page text size saved to the account.
- **Drive.** `/files` keeps private files in R2: 10 files and 25 MiB per upload, 100 MiB per learner, the 56 extensions listed in `src/lib/storage.ts`. Downloads are always attachments. A shared Python file opens read-only, and Save creates the recipient's own copy.
- **Accounts.** Username and password sign-in, optional Google sign-in, SMS recovery (paused, see `src/lib/recovery-channels.ts`), administrator-assisted recovery, per-device session management and self-service account erasure (`/account`).
- **Feedback.** A message with an optional JPEG screenshot, kept for 30 days. The stored fields are listed in the [developer guide](docs/DEVELOPER_GUIDE.md).
- **Administration.** `/admin`, for the exact `ADMIN_EMAIL` account only: learners, feedback, files and file-safety reports, notifications, recovery requests and an activity log.

## Stack

- Next.js App Router with React Compiler, React and TypeScript; Tailwind CSS with Radix-based shadcn primitives; Zod validation. Drizzle and raw SQL both go through the single driver boundary `src/db/client.ts`.
- `@opennextjs/cloudflare` builds one Worker with native `DB` (D1), `BUCKET` (R2) and `ASSETS` bindings and one hourly Cron trigger (`wrangler.jsonc`).
- The app serves a pinned CodeMirror editor. The runner in `runner/` is a separate Worker that serves pinned, hash-verified Pyodide assets and has no app bindings or credentials.
- Vitest with V8 coverage, Playwright with axe, and a native workerd smoke test.

Exact versions are in [package.json](package.json) and `pnpm-lock.yaml`. Node follows `engines`, and pnpm follows `packageManager`, in `package.json`.

## Start here

| Need | Document |
|---|---|
| Complete developer & engineering guide | [Developer guide](docs/DEVELOPER_GUIDE.md) and [architecture](docs/ARCHITECTURE.md) |
| Current audit status and owner decisions | [2026-09-24 audit tracker](docs/audit/production-readiness-audit-2026-09-24.md), [decision log](docs/decision-log.md) (D-14 onward are current) |
| Every finding, implementation and compatibility change | [Security audit summary](docs/SECURITY_AUDIT_SUMMARY.md), [changelog](CHANGELOG.md) |
| Contributing, reporting a vulnerability, agent work record | [Contributing](.github/CONTRIBUTING.md), [security policy](.github/SECURITY.md), [agent log](docs/AGENT_LOG.md) |
| Deployment sequence and acceptance record | [Deployment checklist](docs/DEPLOYMENT_CHECKLIST.md) and [Cloudflare runbook](docs/CLOUDFLARE_DEPLOYMENT.md) |
| Measured performance, coverage and test scope | [Performance improvements](docs/PERFORMANCE_IMPROVEMENTS.md), [testing evidence](docs/TESTING_EVIDENCE.md), [accessibility report](docs/ACCESSIBILITY_REPORT.md) |
| Migrations 0001–0027 and safe recovery | [Developer guide](docs/DEVELOPER_GUIDE.md), [migration runbook](docs/MIGRATION_RUNBOOK.md), [rollback procedures](docs/MIGRATION_ROLLBACK.md) |
| D1 sessions, summaries and cache rules | [D1 read replication](docs/D1_READ_REPLICAS.md), [database performance](docs/DATABASE_PERFORMANCE.md), [caching strategy](docs/CACHING_STRATEGY.md) |
| Actual HTTP endpoints and typed actions | [API reference](docs/API_REFERENCE.md), [contracts](docs/API_CONTRACTS.md), [OpenAPI](openapi.yaml) |
| Monitoring, incidents and credentials | [Alert rules](docs/ALERTING_RULES.md), [incident response](docs/INCIDENT_RESPONSE.md), [credential rotation](docs/CREDENTIAL_ROTATION.md) |
| Privacy, erasure and dependencies | [Data retention](docs/DATA_RETENTION.md), [privacy assessment](docs/PRIVACY_IMPACT_ASSESSMENT.md), [dependency management](docs/DEPENDENCY_MANAGEMENT.md) |
| Complete copyable files and developer rules | [Complete changed files](docs/COMPLETE_UPDATED_FILES.md), [AGENTS.md](AGENTS.md) |

## Local setup

Use Node 24 and the pnpm version pinned in `package.json#packageManager`. Copy `.env.example` to `.env.local` and fill the required local values; distributed secrets are blank. Keep the app and runner origins distinct even during development.

```bash
pnpm install --frozen-lockfile
pnpm db:migrate:local
pnpm runner:assets
pnpm password:probe
```

Start `pnpm runner:dev` in one terminal and `pnpm dev` in another. The runner command verifies or installs its pinned assets before building. `pnpm dev` and `pnpm build` first run `script/auto-version.mjs`, which can rewrite the `package.json` version from `src/content/changelog.json`, and then `pnpm content`. When upgrading, preserve local configuration/data, apply missing migrations through **0027**, stop and restart **both** servers, and hard-reload open app tabs. v1.9.0 retains `pylabs-python-v3`; existing administrators do not need seeding again. The default app is `http://127.0.0.1:3000`; `NEXT_PUBLIC_PYTHON_RUNNER_URL` must be `http://127.0.0.1:8788/python-runner.html`, including that path. The runner root `/` is not the execution page. `localhost` and `127.0.0.1` are explicitly permitted development hosts; use one app hostname consistently.

Live input uses an actual suspend/resume capability probe; the Playground always runs programs interactively and never restarts source with old answers. Browsers without live-input support cannot run Playground programs that read `input()` (no batch mode exists). Stop also works while waiting. Active execution has a five-second elapsed budget, each input wait allows 120 seconds, and the entire run has a 300-second lifetime; browser support and real device behavior require separate verification.

Explicit local flags enable SQLite/filesystem fallback and must never be configured on Cloudflare Workers. `ADMIN_PASSWORD` is needed only for deliberate operator provisioning with the seed command; it must meet the 8–64-character policy and never enter source or a release archive.

## Environment variables

Local values go in `.env.local` (from `.env.example`). On Workers, non-secret values are Wrangler `vars` in `wrangler.jsonc` and secrets use `pnpm exec wrangler secret put NAME [--env staging]`. Never commit real values.

| Variable | Required | Purpose |
|---|---|---|
| `NEXT_PUBLIC_APP_URL` | Yes | Canonical app origin. A build input: the deploy preflight refuses a build value that differs from the target's Wrangler `vars`. |
| `NEXT_PUBLIC_PYTHON_RUNNER_URL` | Yes | Full runner page URL, including `/python-runner.html`, on a separate origin. Also a build input. |
| `ADMIN_EMAIL` | Yes, for an operator | The one administrator address. A reserved placeholder address never qualifies. |
| `RECOVERY_PEPPER`, `RATE_LIMIT_SECRET`, `CRON_SECRET`, `HEALTH_CHECK_TOKEN` | Yes in production (secrets) | Independent random values of at least 32 characters; readiness returns `error` if any is shorter. `CRON_SECRET` authorizes scheduled maintenance and `HEALTH_CHECK_TOKEN` authorizes `/api/health?ready=1`. |
| `PBKDF2_ITERATIONS`, `PBKDF2_VALIDATED_ITERATIONS` | Yes in production | Password work factor, 100,000–600,000 (default target 600,000). Production refuses to hash unless both match; set them from `pnpm password:probe`. |
| `STORAGE_PAUSED` | Optional | `true` pauses uploads (`PAUSE_STORAGE` and `STORAGE_LOCKED` are accepted aliases). |
| `ALIAS_HOSTS` | Optional | Comma-separated extra hostnames that redirect to the canonical origin. Every non-canonical route must be listed. |
| `HOME_WEEKLY_COUNT_MIN` | Optional | Weekly lesson count on Home (WI-9c). Empty (the default) keeps it off and reads nothing; a whole number, such as 500, shows "N lessons completed on PyLabs in the last 7 days" once the count reaches it. The owner chose 500 (2026-12-12), set in `wrangler.jsonc` for staging and production. |
| `PUBLIC_EMBED_ORIGINS` | Optional | Exact HTTPS parent origins allowed to embed `/playground`, `/reference` and `/cheatsheets`; empty means same origin only. |
| `PRIVACY_CONTACT_EMAIL` | Optional | Privacy contact shown beside the existing support channel; an empty or invalid value is omitted. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (secret), `GOOGLE_REDIRECT_URI` | Optional | Google sign-in, enabled only when the ID and secret are both set. The redirect defaults to `<origin>/api/auth/google/callback`. |
| `SMS_GATEWAY_URL`, `SMS_API_KEY` (secret) | Optional | HTTPS JSON SMS gateway; SMS is disabled without it. `SMS_API_URL`/`SMS_API_TOKEN` are accepted aliases. |
| `DB_LOG_SAMPLE_RATE` | Optional | Fraction of D1 operations logged with timing and row counts (default `0.05`); operations of 250 ms or more are always logged. |
| `RUNNER_ALLOWED_ORIGINS` | Yes (runner) | Runner Worker `vars` in `runner/wrangler.jsonc`: the exact app origins allowed to use the runner. |
| `ALLOW_LOCAL_DATABASE`, `ALLOW_LOCAL_STORAGE`, `PYLABS_DB`, `STORAGE_DIR` | Local only | SQLite/filesystem fallback for standalone Node. The preflight refuses the flags in Workers configuration. |
| `ADMIN_USERNAME`, `ADMIN_NAME`, `ADMIN_PASSWORD`, `SEED_UPDATE_EXISTING_ADMIN`, `CLOUDFLARE_D1_DATABASE_NAME` | Seed only | Operator provisioning with `pnpm seed` / `pnpm seed:d1`. Clear `ADMIN_PASSWORD` afterwards. |
| `SEED_ALLOW_SYNTHETIC`, `SEED_LEARNER_PASSWORD` | Seed only | Disposable local sample learners ([synthetic seeding](docs/SYNTHETIC_SEEDING.md)); refused in production. |
| `CLOUDFLARE_CACHE_ZONE_ID`, `CLOUDFLARE_CACHE_PURGE_TOKEN` | Operator only | `pnpm cache:purge:curriculum`; not read by the app. |
| `MONITOR_URL` (with `HEALTH_CHECK_TOKEN`) | Operator only | `pnpm monitor`, a manual readiness probe of a deployed HTTPS origin. |

## P2 behavior

- Database queries have domain owners. Incremental practice/daily summaries and indexed reads replace additional history scans. Current verified XP keeps one authoritative source; historical daily XP is not invented.
- Request-scoped D1 Sessions permit eligible display reads on native replicas. Authentication, revocation, file grants, quotas and finalization remain primary. Bookmarks and primary barriers establish consistency; a five-second timer cannot prove a replica caught up.
- React Compiler is enabled using the installed framework's supported configuration. Dashboard server sections stream independently. The bundle report measures actual Wrangler upload output separately from assets and all emitted browser chunks.
- Public curriculum metadata uses content-addressed URLs and ETags. Personalized HTML, assessments, private files and errors remain private/no-store. The public metadata endpoint contains no answer keys.
- Hourly jobs clean storage/retention, refresh the leaderboard and aggregate today. Bounded catch-up repairs at most two missing or stale closed UTC dates from the previous 31 days. The first run after midnight UTC finalizes yesterday through that catch-up; over-limit jobs fail without accepting truncated totals.
- API request correlation, alert configuration, dependency/history secret scans, production/build SBOMs, OpenAPI validation, coverage gates and axe/keyboard tests are part of the maintained workflow.
- Learners can erase their own account after a fresh login and explicit confirmation. Sessions, linked feedback, shares, progress, certificates and per-account summaries are removed; durable cleanup tracks physical R2 deletion. Operator-account transfer and provider/backup retention are separate responsibilities.

P2 schema files are **0014** and **0015**; v1.7.1 adds **0016_read_budget.sql** for an atomic playground counter and partial history indexes. v1.7.4 adds **0017_quiz_xp_awards.sql** to record each newly finalized attempt's actual incremental award; historical awards remain unknown rather than fabricated. Migration **0024_first_attempt_quiz_xp.sql** redirects quiz XP to first-attempt receipts (+2 correct / −2 incorrect floored at zero, +10 first perfect; retakes earn nothing), and **0025** adds covering indexes for the admin directory, leaderboard rank and file listings. **0026_drop_progress_backups.sql** irreversibly drops the `backup_*` tables that 0022 created and account erasure never reached (audit F007); export them first only if an archive is wanted. **0027_xp_ledger_completeness.sql** records ledger events for quiz receipts and lesson completion from then on and adds a backfilled `other_xp` counter for the leaderboard (audit F016). Existing migrations remain unchanged; apply them in order and budget the one-time backfills. Historical client-scored quiz results still require a verified final retake at 80% for certification, browser coding results remain practice, legacy storage must be reconciled and existing quarantine flags remain enforced. The upload-format update accepts all 56 requested extensions for new uploads; see [installation and policy details](docs/UPLOAD_FORMATS_UPDATE.md).

## Deploy

Production and staging are separate Workers, runners, D1 databases and R2 buckets, configured in `wrangler.jsonc` and `runner/wrangler.jsonc`. Production defaults retain the original `mahadi.net` / `mahadi-labs` configuration; confirm ownership of both environments' resources before use. Follow the [Cloudflare deployment runbook](docs/CLOUDFLARE_DEPLOYMENT.md) and complete the [deployment checklist](docs/DEPLOYMENT_CHECKLIST.md). Set real secrets. Deploy the runner (`pnpm runner:deploy:staging` / `pnpm runner:deploy`), then the app (`pnpm deploy:cf:staging` / `pnpm deploy:cf`), in the same change window. The app deploy runs the preflight, refuses a dirty tree, runs the type, lint, coverage, audit, build and Worker gates, and applies pending D1 migrations itself: expand migrations before the Worker deploy, contract migrations (such as `0029_drop_study_timers.sql`) after it, archiving their dropped tables to gitignored `backups/` first. Do not pre-apply migrations with `pnpm db:migrate:d1` while a contract migration is pending.

## Known limitations

- **No hosted evidence.** No hosted load, capacity, D1 Row Metrics, read-replication, alert-delivery, backup-restore or rollback result is recorded. The operator gates in the [deployment checklist](docs/DEPLOYMENT_CHECKLIST.md) remain open, including the PBKDF2 hosted probe for the accepted 100,000-round work factor (D-15), GitHub's purge of cached pull-request refs after the F001 history rewrite, and the F003 certificate review.
- **Contrast and focus visibility.** In the light theme, `--primary` (`#0891b2`) on the page background measures 3.52:1 and `--warn` (`#d97706`) 2.91–3.04:1 on light surfaces, below the 4.5:1 minimum for normal text. The `ring-ring/50` focus ring on the shadcn primitives measures roughly 1.2–1.3:1. These are planned for Phase 4 and are not fixed in this source. Automated axe results do not establish WCAG conformance or assistive-technology usability.
- **Interpreter limits.** Browser JavaScript cannot enforce a memory limit per interpreter. The five-second, 120-second and 300-second watchdogs bound elapsed time and responsiveness, not CPU or memory.
- **Practice trust.** Expected exercise output reaches the browser for local checks, so a learner who knows it can mark an exercise complete. Practice earns no XP, so this grants no credit (D-19).
- **Uploads.** Executable-prefix rejection is not a malware scan; no antivirus runs on uploads.
- **Browser coverage in CI.** On pull requests CI runs `test:e2e:critical` (job `e2e`) and the R7 browser checks, `test:a11y` then `test:verification` (job `browser-checks`, reports uploaded as the `browser-checks` artifact). `test:runner`, the full `test:e2e` (Python specs) and `test:visual` (machine-bound baselines) stay local.

## Contributing and verification

See [CONTRIBUTING](.github/CONTRIBUTING.md). Run the production behavior and contract gates:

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
pnpm test:verification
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

CI is one workflow, `.github/workflows/ci.yml`. It runs on pull requests, on pushes to `main`, weekly on Mondays at 03:17 UTC, and on manual dispatch. The `verify` job runs a frozen install, `cf:types:check`, `typecheck`, `lint --max-warnings=0`, `test:coverage:check` (the full Vitest suite plus the coverage minimums), `test:security`, `test:integration`, `verify`, `docs:validate`, `audit:deps`, `build:cf`, `verify:bundle` and `test:worker`. The `secrets` job checks out full history, installs the pinned scanners with `python3 script/install-security-tools.py`, and runs the current-tree scan and the full-history scan (`--history`). The current-tree scan fails the job; the history scan reports its findings without failing it, because old revisions hold 49 recorded findings that are deliberately not suppressed until the operator triages them ([testing evidence](docs/TESTING_EVIDENCE.md)). Both jobs run on every trigger, so the weekly run repeats the dependency audit and the history scan. CI uploads no artifacts and does not run SBOM generation, benchmarks, the browser suites or `pnpm monitor`.

A source ZIP has no Git history to attest. The package includes pinned hash-verified Pyodide/CodeMirror assets, licenses, complete source, migrations and runbooks. Dependencies are installed from the lockfile; databases, uploads, local environment files, raw logs, node_modules and private source maps are excluded.
