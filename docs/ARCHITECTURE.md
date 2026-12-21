# Architecture

The production application uses Next.js on OpenNext/Cloudflare Workers, one native D1 `DB` binding, native R2 `BUCKET`, and an independent Python runner Worker. Read [AGENTS.md](../AGENTS.md) for mandatory invariants and [the deployment checklist](DEPLOYMENT_CHECKLIST.md) for measured acceptance gates. P2 extends the v1.6 security design; it does not replace its authorization, scoring, storage or isolation boundaries.

## Deployment shape

Two Workers on two origins share no code, credentials or bindings. The app Worker (`wrangler.jsonc`, entry `custom-worker.mjs`) wraps the OpenNext build and owns `DB`, `BUCKET`, `ASSETS` and the cron triggers. The runner Worker (`runner/wrangler.jsonc`, entry `runner/src/worker.ts`) has only an `ASSETS` binding; it serves the runner frame and the pinned Pyodide files.

```mermaid
flowchart LR
  Browser["Browser on the app origin"] --> MW["src/middleware.ts"]
  subgraph App["App Worker: custom-worker.mjs, OpenNext, Next.js"]
    MW --> Next["Pages, Server Actions, /api/*"]
    Next --> DB[("D1 DB")]
    Next --> R2[("R2 BUCKET")]
  end
  Cron["Cron triggers"] --> Next
  Browser -. "sandboxed iframe + postMessage: bounded code, stdin, output" .-> Frame
  subgraph Runner["Runner Worker: runner/src/worker.ts"]
    Frame["/python-runner.html"] --> PyWorker["Disposable module Worker running Pyodide"]
  end
```

`custom-worker.mjs` copies string environment values into `process.env` and runs each request inside `runInDatabaseRequest` (`src/lib/database-request-context.ts`) when `DB` is bound. Its `scheduled` handler is described under [Scheduled maintenance](#scheduled-maintenance).

## Request path

`src/middleware.ts` is Web-API-only Edge middleware; the application routes stay on the Node runtime. It does not authenticate. For every path outside `_next/static`, `_next/image`, `api/files/upload` and the icon files it:

- answers a request on an `ALIAS_HOSTS` host with a 308 to the same path and query on `NEXT_PUBLIC_APP_URL` (`src/lib/canonical-host.ts`). Cookie-authenticated uploads and telemetry require the canonical `Origin`, so the app runs on one host;
- generates a fresh 24-byte nonce and builds the CSP with `contentSecurityPolicy` (`src/lib/security-headers.ts`): nonce plus `'strict-dynamic'` scripts, `frame-src` limited to the runner origin, `worker-src` limited to the offline-reading service worker `/sw.js` (docs/OFFLINE_READING.md), and `frame-ancestors 'self'` extended by `PUBLIC_EMBED_ORIGINS` only on `/playground`, `/reference` and `/cheatsheets`, and `frame-ancestors *` on the public code embed `/p/<id>/embed` alone (plan T11, owner answer Q4), which also gets no session-renewal cookie;
- replaces any caller-supplied `x-nonce` and `x-request-id` request headers, then sets `Content-Security-Policy`, `x-request-id` and `Cache-Control: private, no-store` on the response, plus `X-Robots-Tag: noindex, nofollow` for the prefixes in `NOINDEX_PATH_PREFIXES` (`src/lib/seo.ts`).

`src/app/layout.tsx`, `src/app/docs/page.tsx` and `src/components/crumbs.tsx` read `x-nonce` for their inline scripts. Static headers live in `next.config.ts`: `nosniff`, HSTS, `Cross-Origin-Opener-Policy`, `Referrer-Policy` and `Permissions-Policy` on every path; `private, no-store` everywhere except `/_next/static/`; and immutable caching with `Access-Control-Allow-Origin: *` for `/_next/static/`. Every API route handler is wrapped in `withApiContext` (`src/lib/api-context.ts`); see [Observability](#observability).

## Route map

Each page decides access itself with `currentUser`, `requireUser` or `requireAdmin` from `src/lib/session.ts`. `sitemap.ts` is a metadata route; `robots.txt` is a static file in `public/`, served by ASSETS without invoking the Worker. `src/app/_logs/` is a private folder (leading underscore), so its version-log page is not routed.

| Area | Pages | Access |
| --- | --- | --- |
| Course | `/`, `/courses`, `/courses/[course]`, `/courses/[course]/[module]`, `/courses/[course]/[module]/[lesson]` | Public. Progress and verified attempts only for a signed-in learner. Only released courses have a course page (`dynamicParams = false`); `/course` is a temporary redirect to the live course in `next.config.ts`. `[course]` is the course id without its version (`src/lib/course-url.ts`); the stored ids never change. A module or lesson asked for under the wrong course or by an old or merged lesson id gets a 308 to its canonical path (`src/lib/routes.ts`). |
| Labs, quizzes and exams | `/labs`, `/labs/[course]`, `/labs/[course]/[module]`, `/labs/[course]/[module]/[lesson]`, `/quizzes`, `/quizzes/[course]`, `/quizzes/[course]/[module]`, `/quizzes/[course]/[module]/[lesson]`, `/quizzes/[course]/[module]/exam`, `/quizzes/[course]/final-exam`, `/quizzes/[course]/placement-exam` | Pages are public and nothing is gated by progress; guests see a plain sign-in prompt in place of Lab editors and exams. Labs appear only in the Lab section, never inline on a module page. The placement page is a 404 until the tested course is released and another course requires it. `/practice` and `/practice/[moduleId]` are permanent redirects to the Labs. `exam`, `final-exam` and `placement-exam` are reserved segments no module id or lesson slug may take (`tests/routes.test.ts`). |
| Tools and reference | `/playground`, `/flashcards`, `/cheatsheets`, `/cheatsheets/[course]/[module]`, `/reference`, `/reference/[category]`, `/reference/[category]/[id]`, `/guide`, `/search` | Public. `/docs` is a permanent redirect to `/guide`. |
| Progress displays | `/leaderboard`, `/achievements`, `/xp` | Public pages; the learner's own data only when signed in. |
| Certificate lookup | `/certificate/verify`, `/certificate/verify/[id]` | Public. |
| Account entry | `/signin`, `/signup`, `/forgot` | Public; a signed-in visitor is redirected away. |
| Legal | `/privacy`, `/terms` | Public. |
| Learner | `/dashboard`, `/account`, `/files`, `/notes`, `/review`, `/certificates`, `/certificates/[course]` | Signed in; guests are redirected to `/signin?next=<path>`. `/bookmarks` and `/saved` (bookmarks were removed 2026-11-27) redirect to `/dashboard`; `/exam/final` redirects to `/quizzes`, which lists the course finals. |
| Old addresses | `/lesson/[id]`, `/module/[id]`, `/quiz/[lessonId]`, `/exam/module/[id]`, `/exam/final/[courseId]`, `/exam/placement/[courseId]`, `/lab`, `/lab/[lessonId]`, `/lab/module/[moduleId]`, `/course/[courseId]`, `/cheatsheet/[id]`, `/certificate`, `/certificate/[courseId]` | Each is a small `route.ts` in its old folder that answers GET and HEAD with a 308 to the new path, keeping the query string (`src/lib/legacy-routes.ts`). A handler runs only when an old URL is asked for, unlike a long `next.config.ts` list matched on every request. In production the Worker entry gives the same 308 before OpenNext loads (`legacyPagePath`, `src/lib/edge-paths.ts`), since starting Next for a redirect cost 100 to 300 ms of CPU; `tests/edge-paths.test.ts` checks both answer alike for every id. `tests/legacy-paths.test.ts` fails if app code links to an old path again. |
| Administration | `/admin`, `/admin/activity`, `/admin/feedback`, `/admin/files`, `/admin/learners`, `/admin/recovery`, `/admin/reports`, `/admin/users/[id]` | Every page calls `requireAdmin`: guests go to sign-in and other learners get a refusal card. `admin/layout.tsx` renders the sidebar only for the administrator. |

The ten route handlers under `src/app/api` match the paths in `openapi.yaml`; contracts are in the [API reference](API_REFERENCE.md).

| Area | Handler | Access |
| --- | --- | --- |
| Google OAuth | `POST /api/auth/google` (form), `GET /api/auth/google/callback` | Public sign-in with a state check; `mode=link` requires a signed-in learner with recent authentication. |
| Certificates | `GET /api/certificate/verify/[id]` | Public, minimal fields, `no-store`. |
| Files | `GET /api/files/[id]`, `POST /api/files/upload` | Signed in. Download needs an unquarantined file and ownership or an explicit share; upload needs the exact app `Origin`. |
| Operations | `GET /api/health`, `POST /api/internal/maintenance` | Liveness is public; readiness (`?ready=1`) needs `HEALTH_CHECK_TOKEN` and maintenance needs `CRON_SECRET` as a bearer. |
| Telemetry | `POST /api/telemetry` | Same-origin, rate-limited client error counts. |

Server Actions live in `src/app/actions/` (`admin`, `auth`, `feedback`, `files`, `font-size`, `learn`, `messages`, `playground`, `theme`) and `src/actions/quiz-submit.ts`. Middleware does not protect them; session checks and rate budgets are enforced inside the actions. The preference modules are lighter: `theme` only sets a cookie, and `font-size` sets a cookie and saves the scale for a signed-in learner without a rate budget. `openapi.yaml` lists them under `x-next-server-actions`, not as REST paths.

## Server data domains

Application pages, actions and routes import the smallest relevant module. The complete query implementations live in `src/db/queries/`; they are not wrappers around a hidden monolith.

| Module | Ownership | Consistency and authorization |
| --- | --- | --- |
| `users.ts` | Identity/profile updates, username rules, active state, daily goal, account deletion | Primary. Roles remain limited to `ADMIN_EMAIL`. Deactivation revokes sessions. |
| `auth.ts` | Recovery codes, phone verification, security questions, administrator recovery, explicit OAuth linking | Primary. Conditional writes and existing one-use proof checks remain intact. Re-exports session operations. |
| `sessions.ts` | Hashed bearer lookup, creation, revocation, expiry | Primary-only leaf. No replica may authorize a revoked or inactive account. |
| `learning.ts` | Lesson transitions, activity, notes, bookmarks, review compatibility and achievements (`syncAchievementsFor` after a learning write, full `syncAchievements` on the achievements page) | Primary. Browser exercise results remain practice; retired client score APIs reject calls. |
| `analytics.ts` | Progress DTO (full `progressSnapshot`, page-sized `progressFor`), canonical XP, streak, daily goal, heatmap, rank, season leaderboards (per course and overall) and season rank, a learner's season XP, closed-season final standings, season badges (read from the archives, migration 0034 indexes), recent quiz display | Achievement inputs and leaderboard names/eligibility/rank stay primary. The streak is primary and its first read of a UTC day may write the learner's streak freeze row (WI-23). Owner-scoped display histories may use the request's D1 session; no cached result authorizes an award. |
| `files.ts` | Metadata, explicit share grants, read authorization, quota displays | Primary. Reservation accounting and durable object operations remain in the storage subsystem. |
| `messages.ts` | One-time learner messages: send (insert plus `pending_messages` increment in one batch) and claim (at most 5, marked shown by RETURNING, counter recomputed) | Primary only. Rows cascade with the learner. |
| `classes.ts` | Class codes (migration 0045): create, renew and delete a class, join and leave, remove a member, and the teacher's roster of completed lessons and quiz bests, with the class, member and learner limits in conditional SQL; class shares of files and notes (migration 0046) and the class page's shared list; class assignments with due dates (migration 0047), whose done state is worked out at display time from each learner's own progress (`src/lib/class-assignment-status.ts`); teacher comments on shared files (migration 0048) and the optional class board of season XP (migration 0049) | Primary only: membership decides who sees a learner's progress. Rows cascade with the teacher, the learner and the class. |
| `certificates.ts` | Immutable issuance, prerequisite recheck, public verification | Primary. SQL rechecks eligibility when inserting; random IDs and hashes are unchanged. |
| `admin.ts` | Paginated users, summary overview, visibility override, shared-file views, feedback | Primary. Routes/actions enforce administrator and recent-authentication requirements before calling these functions. |
| `user-record.ts` | Minimal identity lookup shared by users and sessions | Primary-only leaf prevents the users/session import cycle. |
| `shared.ts` | Time constants | No database, network or application state. |
| `index.ts` | Re-exports public domain APIs | Compatibility imports only; internal domains never import the barrel. |

`src/lib/queries.ts` and `src/db/queries.ts` retain the original query API through re-exports. `src/lib/certificates.ts` retains its former certificate API in the same way. These compatibility files contain no alternate SQL or duplicated implementation. Existing callers can migrate incrementally:

```typescript
import { getUserById } from "@/db/queries/users";
import { recentQuizAttempts } from "@/db/queries/analytics";
import { canDownloadFile } from "@/db/queries/files";
```

Keep query methods asynchronous. `toAuthUser` is a synchronous DTO conversion and `invalidateLeaderboardCache` is a retained synchronous no-op because triggers update the canonical shared summary. Neither performs I/O. A type-only UI import must use `import type`; browser components must never import executable data-domain code.

## SQL owned outside the query domains

Some server-only subsystems own their tables and SQL instead of calling a query domain. All of them go through the `src/db/client.ts` primary helpers (`rawGet`, `rawAll`, `rawRun`, `rawBatch`); none uses the read-session helpers.

| File | Owns |
| --- | --- |
| `src/lib/xp/ledger.ts` | The only XP writer since migration 0031: appends to `xp_ledger` with idempotency keys (`lesson:<user>:<lesson>` once per lesson, `attempt:<user>:<attempt>` and its `:perfect` bonus key per assessment attempt), pays fixed awards once and best-score awards as the improvement over credit (frozen `xp_award_baseline` plus earlier ledger rows), each as one conditional INSERT with an optional guard that a caller batches with the write that earns it. Results come back by RETURNING or by key, never by change counts. |
| `src/lib/xp/seasons.ts` | The season calendar (XP_SEASONS_PLAN.md section 4): three UTC seasons a year, ids like `2027-S1`, half-open bounds, labels, previous and next. Client-safe; matches the ledger's generated `season_id` exactly. |
| `src/lib/xp/rules.ts` | The XP table (XP_SEASONS_PLAN.md section 3) and the awards an assessment result asks for; client-safe, so the quiz, lesson and XP pages quote the same numbers. |
| `src/lib/xp/levels.ts` | Levels from lifetime XP (`25 * n * (n + 1)` per level), progress to the next level and level-up detection. Client-safe; a level is never stored. |
| `src/lib/xp/badges.ts` | Season badge tiers (top 3, top 10, top 10%) from a final rank and board size. Client-safe; badges are read from the archives, never stored. |
| `src/lib/leaderboard-view.ts` | Which `/leaderboard` board a query string asks for (live season, closed season's final standings or all time; all courses or one released course), the season picker entries and board links. Pure. |
| `src/lib/xp/service.ts` | Practice records (exercise attempts, hint and solution reveals; practice earns no XP) and XP history reads from `xp_ledger`. One-time, notification, name and worked-example XP were removed in X2; migration 0037 dropped their old tables. |
| `src/lib/assessment.ts` | Issued assessments and question snapshots, one-time finalization into `quiz_attempts`, practice `exercise_attempts` and the `review_items` schedule. Shared contract types are in `src/lib/assessment-contract.ts`. |
| `src/lib/rate-limit.ts` | `rate_limit_buckets`: per-IP and per-account budgets keyed by an HMAC with `RATE_LIMIT_SECRET`, one conditional UPSERT per check, and `pruneRateLimits`. Frequent learner budgets (IP: learning, Playground, messages, preferences, public link opens; account: Playground, messages, preferences) go to the `LEARNER_IP_LIMITER` (120 a minute) and `LEARNER_ACCOUNT_LIMITER` (10 a minute) Workers rate-limit bindings when present, with the same HMAC keys. |
| `src/lib/storage-accounting.ts` | Upload reservation and completion, deletion with reconciliation and monthly operation counters (`storage_reservations`, `storage_objects`, `storage_months`, `orphan_cleanup_queue`). No transaction spans R2. |
| `src/lib/auth-security.ts` | Conditional credential writes: password change, resets by OTP, administrator grant or security questions, phone verification and SMS proof invalidation. |
| `src/lib/account-erasure.ts` | Self-service erasure, rechecking the current bearer in the same statement. |
| `src/lib/session.ts` | The recent-authentication read of the current session's `created_at`. |
| `src/lib/operational-metrics.ts` | Per-minute `operational_metrics` counters and their seven-day pruning. |
| `src/db/summary-queries.ts` | Reads of the summary tables and the `user_learning_totals` view. |
| `src/jobs/*.ts` | Maintenance jobs; see [Scheduled maintenance](#scheduled-maintenance). |

## Database boundary and read sessions

`src/db/client.ts` is the sole adapter for native D1 and explicitly enabled local SQLite. It owns driver normalization, bounded batches, local synchronous transactions and binding resolution. Domains do not open connections or issue schema changes.

`getDb`, `rawGet`, `rawAll`, `rawRun` and atomic helpers remain primary paths. `getReadDb`, `rawReadGet` and `rawReadAll` are explicit display-read paths using the request-scoped D1 Sessions API. They must not be used for passwords, recovery proofs, account/session status, file/share permissions, retained-byte budgets, certificate issuance or public leaderboard names/eligibility. Leaderboard and rank queries use the indexed primary summary so exclusion and erasure are effective immediately. The D1 primary binding owns read replication; a second `DB_READ` database is not a replica. See [D1 read replicas](D1_READ_REPLICAS.md) for bookmarks and post-write consistency.

The canonical lifetime XP authority remains `user_learning_stats.xp`, but since migration 0030 only an `xp_ledger` insert changes it: the ledger's insert trigger adds the amount, and a guard refuses any update whose xp differs from the learner's ledger sum. Since migration 0031 no SQL trigger writes awards: lesson completion and assessment finalization call the ledger writer, and assessment awards commit in the same batch as the verified attempt. Ledger rows are positive, keyed for idempotency, never updated and removed only by account erasure. `learning_quiz_best` keeps best-score statistics through transactional triggers. P2's `user_learning_totals` view composes that authority with practice summaries. `learning_exercise_summary` and `user_daily_activity` replace grouped lifetime attempt scans for progress and calendar displays. Since migration 0032 the ledger insert trigger also maintains two season summaries, `user_season_course_xp` (per learner, season and course) and `user_season_xp` (per learner and season, across courses); guards refuse any other write, so they always equal the ledger. Season boards read them on primary in rank-index order (season XP, lessons that season, earliest to reach it, user id), and `seasonLeaderboardSnapshot` freezes each board's top 20 per 4-hour window like the all-time board, re-reading names and eligibility live. Since migration 0033 the hourly maintenance run closes each season once it has been over for an hour (`src/jobs/season-close.ts`): under a `summary_job_leases` lease, one atomic batch copies every board's final standings (ids, rank and XP only, eligible learners at close time, the live board order) into `season_archive` and `season_course_archive` and sets `seasons.closed_at`, so a season is never published half archived. Guards keep a closed season final and refuse a late award into it; a missed close is caught up on later runs (two seasons per run, oldest first), an over-limit or deferred close fails the run with a named step, and readiness reports degraded while an ended season stays open a day after its end. `closedSeasons`, `seasonArchiveBoard` and `seasonArchiveRankForUser` read the archives on primary with live names and eligibility, without renumbering ranks. Summary jobs maintain reporting snapshots; they cannot independently grant XP or certificate eligibility. See [performance improvements](PERFORMANCE_IMPROVEMENTS.md) for measured query costs and the new migration order.

## Browser and execution boundary

The app sends only bounded code, stdin, live answers and execution parameters to the separate runner. Visits do not initialize Python. After Run, the trusted iframe may quietly prepare one unused interpreter; every independent Run consumes a fresh disposable Worker. v1.7.3 probes actual JSPI/Pyodide suspension and resumes the same execution across input calls without source replay. Explicit input-before-Run mode supports batch stdin. Protocol v3 validates exact origin/source, session/capability, run and current prompt identities.

Outside-thread watchdogs bound active elapsed execution to five seconds, each input wait to 120 seconds and total lifetime to 300 seconds, with waiting responsiveness checks. A brief hidden interval may preserve an existing run within its deadlines; final unmount/pagehide stop it and reset activation. Quiet preparation leaves Finished status intact. The runner has no app credentials and serves unchanged pinned stdlib bytes through an inline extensionless resource. A Playground run sends no request to the app (owner, 2026-12-09); answers submit none. Browser results never prove mastery. See [the runner runbook](IMPLEMENTATION_RUNNER.md) and [v1.7.3 upgrade notes](V1_7_3_UPDATE.md).

The app keeps nonce CSP and private/no-store responses for authenticated state. Public versioned curriculum payloads and immutable assets have separate explicit cache policies. Public caching must not include cookies, personalized HTML, exercise answer keys, file contents or authorization decisions. See [caching strategy](CACHING_STRATEGY.md).

## Storage and erasure

Storage mutations reserve before consuming a stream or making a PUT. Immutable object keys, optimistic version checks, permanent operation counters and an outbox prevent deletion from refunding history or losing failed cleanup work. File authorization occurs before R2, range or conditional handling. Account erasure queues object cleanup while ownership is still available and then relies on migrations' cleanup/cascade rules. See [data retention](DATA_RETENTION.md) and [storage implementation](IMPLEMENTATION_STORAGE.md).

## Scheduled maintenance

`wrangler.jsonc` declares one cron trigger for production and `staging`: `0 * * * *` (hourly). The `scheduled` handler in `custom-worker.mjs` refuses to run without a `CRON_SECRET` of at least 32 characters, then passes a `POST /api/internal/maintenance` request straight to its own `fetch` handler, with no public network hop. It sends the secret as a bearer. The run after 00:00 UTC finalizes the previous day through `catchUpDailyStats`, so there is no separate midnight trigger (removed 2026-12-08). A non-2xx response throws, so the invocation is recorded as failed.

`src/app/api/internal/maintenance/route.ts` compares the bearer with `matchesSecret`, runs its steps in order and names the failing step in the `maintenance.failed` log and the 503 body ("retry is safe").

| Run | Steps, in order |
| --- | --- |
| Daily | `computeDailyStats` for the previous UTC day (`src/jobs/update-summaries.ts`). The `leaderboard_cache` copy it also rebuilt was dropped by migration 0038. |
| Hourly | `cleanupOrphanedObjects` (`src/jobs/orphan-cleanup.ts`: expire stale reservations, reconcile one 100-object R2 listing page if the monthly Class A budget allows, then delete up to 100 due orphans); `purgeExpiredFeedback` (`src/jobs/privacy-retention.ts`, 500 rows); `pruneRateLimits`; `pruneOperationalMetrics`; delete unfinalized assessments that expired over a day ago (5,000 rows) and expired sessions (1,000 rows); `applyDailyNamePenalties` (`src/lib/xp/service.ts`); `computeDailyStats` for today; `catchUpDailyStats` (at most two missing or stale closed days of the last 31); `pruneSummaryJobLeases`. |

A daily aggregation that exceeds its 100,000-row limit, or loses its lease mid-statement, reports `over-limit` and fails the run instead of publishing a partial snapshot. Summary jobs claim a `summary_job_leases` row (`daily:<YYYY-MM-DD>`) with a conditional UPSERT for 120 seconds, return `busy` rather than wait when another holder has it, recheck the lease inside the aggregation SQL and release it in `finally`. Orphan cleanup instead leases each `orphan_cleanup_queue` row for five minutes with its own token.

## Observability

Application logs are written to `console`, mostly as single-line JSON, and collected by Workers Logs. The app's `wrangler.jsonc` keeps logs for a 10% head sample of invocations and traces for 5%; the runner Worker has observability disabled.

- `logEvent` (`src/lib/observability.ts`) keeps only allowlisted fields, truncates strings and adds the request context. It reads that context structurally, without importing `node:async_hooks`, so Edge instrumentation can call it. The same file has `errorCode`, which logs a fixed error class instead of a message, and `matchesSecret` for bearer secrets.
- `createLogger` (`src/lib/logging.ts`) owns the `AsyncLocalStorage` request context (server-generated `requestId`, route template, method) and drops string values that look like URLs, query strings, emails or bearer tokens.
- `withApiContext` (`src/lib/api-context.ts`) wraps every route handler: it starts the log context, writes one `http.request` line with status and duration, and, unless the route is `publicCache`, adds `X-Request-ID`, a default `Cache-Control: private, no-store`, the request-scoped D1 session and an `X-D1-Bookmark` hint on success. `/api/health` opts out of the D1 session with `database: false`.
- `src/instrumentation.ts`: `register` logs `runtime.started`; `onRequestError` logs `request.failed` with the coarse fields from `serverErrorFields` (`src/lib/error-reporting.ts`) and, on the Node runtime only, increments the `server_error` counter in `operational_metrics`.
- `src/instrumentation-client.ts` reports window `error` and `unhandledrejection` events through `reportClientError` (`src/lib/client-error.ts`). `src/app/error.tsx`, `src/app/global-error.tsx` and `src/lib/python.ts` report error boundaries and runner start-up failures the same way. A document sends at most five deduplicated reports, each with only an event, release and optional digest, without credentials or referrer.
- `POST /api/telemetry` accepts those reports only from the app origin as JSON, under the `telemetry` rate budget and a 1 KiB, three-second body bound, then logs `client.infrastructure_error` and increments `operational_metrics`.
- `GET /api/health` is dependency-free liveness. With `?ready=1` and `HEALTH_CHECK_TOKEN` it checks secrets, the PBKDF2 setting, schema probes and R2 binding presence, and reports recent error counts and the storage cleanup backlog; `degraded` returns 503. `pnpm monitor` (`script/monitor.mjs`) probes it and remains an operator-run step.

See the [observability runbook](OBSERVABILITY_RUNBOOK.md) and [observability implementation](IMPLEMENTATION_OBSERVABILITY.md).

## UI kit

`src/components/ui.tsx` is the app's UI vocabulary and the adapter in front of the shadcn/ui primitives copied into `src/components/ui/` (`components.json`). It wraps `Button`, `ButtonLink`, `Card`, `Badge`, `Input`, `Select` and `Label`, translating the app's semantic props (`<Badge tone="good">`, `<Button variant="danger">`) to shadcn variants and token classes in one place, and keeps `Progress`, `Field`, `Stat` and `EmptyState` hand-written. Page heads and the Trace parts (`PageHero`, `SectionHead`, `StatStrip`, `CodeWindow`, `Minimap`, `Pointer`, `PrevNext`, skeletons) are the blocks in `src/components/run-it/`; the kit `PageHeader` was retired in R6. The adapter covers those names only: dialogs, dropdown menus, popovers, tooltips, toasts and skeletons are imported from `src/components/ui/` directly by components and route `loading.tsx` files.

The site shell (R3) lives in `src/components/shell/`: `nav-items.ts` is the one list of destinations (top level, More, profile), rendered by the server `SiteHeader` and `SiteFooter` with small client islands for the current-section marking, the menus, the mobile menu and the footer's "Pause motion" control. `src/app/template.tsx` adds the CSS-only page transition. See [DESIGN_SYSTEM.md, Shell](DESIGN_SYSTEM.md#shell).

Color tokens are CSS custom properties in `src/app/globals.css`, under `:root` for light and `.dark` for dark, exposed to Tailwind through `@theme inline`. The layout system (page grid, display type, the Trace parts, dense tables) is `src/app/trace.css`. Tokens, the kit's props, the effects catalog and the screenshot check for style changes are in [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md).

## Content pipeline

Authored curriculum is JSON under `content/` (see the [content spec](../content/CONTENT_SPEC.md)): module files `m<N>.json`, lesson quiz banks in `content/quizzes/`, practice packs, `coding-practice.json`, `cheatsheets.json` and `content/reference/`. `script/content.mjs` (`pnpm content`) writes what the pure `buildContent()` in `script/content/build.mjs` returns: `src/content/bundle.json` (list-level data that `src/content/index.ts` imports to provide `MODULES`, `LESSONS` and the lookup helpers), one body per lesson under `src/content/lessons/` behind the generated `lesson-loaders.ts`, browser-safe copies under `lessons-public/`, the server-only `lesson-secrets.json`, `search-lessons.json`, `search-labs.json` (Lab task titles and prompts only, for search) and `stats.json`. `script/content/lesson-body.mjs` builds the lesson renderer data and `script/content/html.mjs` is the only sanitizer. `tests/content-pipeline.test.ts` fails when committed output differs from the build by one byte. Types live in `src/content/types.ts` and are re-exported from `@/content`. `predev` and `prebuild` run `script/auto-version.mjs`, which syncs `package.json#version` from the newest `src/content/changelog.json` entry, and then `script/content.mjs`, so both can rewrite tracked files. Re-run `pnpm content` after editing `content/` and commit the regenerated bundle. See [content and learning engine](CONTENT_AND_LEARNING_ENGINE.md).

## Change and regression gates

Every new data method belongs in a domain and uses the single driver boundary. Avoid domain cycles and barrel imports inside the query directory. Authorization belongs at the action/route boundary and must also be present in relevant conditional SQL when a race could invalidate an earlier check. React request caching is a rendering optimization, never an authorization store or cross-request cache.

`tests/db/queries/` exercises real migrations and SQLite behavior, original export compatibility, dependency cycles, primary-only authority paths, role assignment, recovery replay, explicit sharing, summary semantics and notification ordering. Existing assessment, native D1, storage and security tests remain mandatory. Structural readiness checks count actual async implementations across domain files instead of expecting the old monolith. A split by itself is a maintainability change; neither line-count reduction nor local tests prove 10,000 concurrent users.

## Known debt

These are internal inconsistencies that new code should not copy. They are scheduled for Phases 1–3.

- **Raw SQL at the action and route boundary.** Phase 1 moved the action statements into their domains: `setForceNameChange` (users), `insertFileReport`, `moderateReportedFile` and `liftFileQuarantine` (files), and `isLessonCompleted` (learning, primary read). Three places still issue SQL directly: `src/app/actions/feedback.ts` (a Drizzle insert whose security test mocks `getDb`), `src/app/api/health/route.ts` (readiness probes that check each table exists) and `src/app/api/internal/maintenance/route.ts` (assessment and session expiry deletes, see the session-pruning item below).
- **Two quarantine paths.** `adminLiftQuarantine` (`liftFileQuarantine`), used by the administrator's quarantine list, clears the flag on any file. `setFileQuarantine` (`moderateReportedFile`), used by the report control, sets or clears it only on a reported file and resolves its reports. Both now live in `src/db/queries/files.ts`.
- **Two session-pruning paths.** `pruneExpiredSessions` in `src/db/queries/sessions.ts` deletes expired and idle (`SESSION_IDLE_DAYS`) sessions but is called only from tests. Hourly maintenance runs its own `DELETE` of expired sessions without the idle cutoff; idle sessions are still refused at lookup.
- **Several logging styles.** `logEvent` and `createLogger` keep separate copies of the field allowlist with different string checks. Some actions, jobs and `src/lib/rate-limit.ts` call `console.*` directly with ad hoc JSON or bare strings, which carry no request context.
