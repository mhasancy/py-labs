# Complete updated files — v1.9.0

Complete final file contents for cumulative changes since v1.6.0, including P2 improvements and subsequent release fixes. Copy only the content inside the fence below its exact path. Use the ZIP to preserve unchanged source, pinned interpreter assets and file permissions. `[NEW FILE]` and `[UPDATED]` headings correspond to `CHANGED_FILES.md`.

`P2_IMPLEMENTATION.md` explains each fix, audit section, impact and configuration/migration changes. This companion omits only its own recursive contents. Binary files are provided in full at their paths in the ZIP and identified here by size and SHA-256. No text file content is abbreviated.

## [UPDATED] `.env.example`

``````text
# Local development only. Copy to .env.local; never include it in a release.
# Runtime secrets: pnpm exec wrangler secret put NAME [--env staging].
PYLABS_DB=pylabs.db
STORAGE_DIR=./storage/uploads
# Explicit standalone Node fallback; NEVER set this in Cloudflare vars/secrets.
ALLOW_LOCAL_DATABASE=true
ALLOW_LOCAL_STORAGE=true
NEXT_PUBLIC_APP_URL=http://127.0.0.1:3000
NEXT_PUBLIC_PYTHON_RUNNER_URL=http://127.0.0.1:8788/python-runner.html
# Comma-separated exact HTTPS parent origins permitted to embed; empty = same origin only.
PUBLIC_EMBED_ORIGINS=
ADMIN_EMAIL=operator@example.com
ADMIN_USERNAME=operator
ADMIN_NAME=PyLabs Admin
# Only needed for a seed command; clear after seeding.
ADMIN_PASSWORD=
# Generate independent >=32-character random secrets. No defaults in production.
RECOVERY_PEPPER=
RATE_LIMIT_SECRET=
CRON_SECRET=
HEALTH_CHECK_TOKEN=
# Target 600k. Set both to a runtime-proven supported value using password:probe.
PBKDF2_ITERATIONS=600000
PBKDF2_VALIDATED_ITERATIONS=
# Optional Google OAuth. Leave blank to disable. No automatic email linking.
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=http://127.0.0.1:3000/api/auth/google/callback
# Optional HTTPS JSON SMS gateway. Missing configuration securely disables SMS.
SMS_GATEWAY_URL=
SMS_API_KEY=
# Initial deployment paused until quota reconciliation completes.
STORAGE_PAUSED=true
CLOUDFLARE_D1_DATABASE_NAME=mahadi-labs

# Optional disposable local sample learners; never enable in production.
# See docs/SYNTHETIC_SEEDING.md. Supply the password interactively, not in source.
SEED_ALLOW_SYNTHETIC=false
SEED_LEARNER_PASSWORD=
# Existing administrator credential refresh requires deliberate opt-in.
SEED_UPDATE_EXISTING_ADMIN=false

# Optional published contact for privacy requests; set to your monitored mailbox.
PRIVACY_CONTACT_EMAIL=

# Operator-only exact-zone selective curriculum purge (not required by the app).
CLOUDFLARE_CACHE_ZONE_ID=
CLOUDFLARE_CACHE_PURGE_TOKEN=
``````

## [UPDATED] `.github/workflows/ci.yml`

``````yaml
name: CI

on:
  pull_request:
  push:
    branches: [main]

permissions:
  contents: read

jobs:
  verify:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - uses: pnpm/action-setup@v4
        with:
          version: 12.4.1
      - uses: actions/setup-node@v5
        with:
          node-version: 24
          cache: pnpm
      - run: pnpm install --frozen-lockfile
      - run: pnpm typecheck
      - run: pnpm lint --max-warnings=0
      - run: pnpm test
      - run: pnpm build:cf
      - run: pnpm verify:bundle
``````

## [NEW FILE] `.gitleaks.toml`

``````text
title = "PyLabs release and source secret scanning"
[extend]
useDefault = true

[[rules]]
id = "pylabs-runtime-credential-fallback"
description = "Runtime credentials must have no literal fallback"
regex = '''process\.env\.(?:ADMIN_PASSWORD|GOOGLE_CLIENT_SECRET|SESSION_SECRET|SMS_API_KEY|RECOVERY_PEPPER|RATE_LIMIT_SECRET|CRON_SECRET|HEALTH_CHECK_TOKEN)\s*(?:\?\?|\|\|)\s*["']([^"'\r\n]+)["']'''
secretGroup = 1

[[allowlists]]
description = "Generated duplicate codebook, SBOM and verified third-party runtime code are scanned through source/manifests instead"
paths = [
  '''^docs/COMPLETE_UPDATED_FILES\.md$''',
  '''^docs/evidence/.*sbom.*\.json$''',
  '''^runner/public/pyodide/''',
  '''^public/codemirror/''',
  '''^node_modules/''',
  '''^\.next/''',
  '''^\.open-next/''',
  '''^\.wrangler/''',
  '''^artifacts/''',
  '''^coverage/''',
  '''^test-results/'''
]

[[allowlists]]
description = "Only explicit synthetic fixture values, restricted to test/fixture files"
condition = "AND"
paths = ['''^(tests/|script/e2e-server\.mjs$)''']
regexTarget = "secret"
regexes = ['''^(?:Synthetic-Only-9!Example|Admin-8!Qx-Secure|synthetic-only-value|synthetic-value)$''']
``````

## [UPDATED] `AGENTS.md`

``````markdown
<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# PyLabs — v1.9 security and operations invariants

This is the operating manual for the hardened source release. The implementation record is docs/SECURITY_AUDIT_SUMMARY.md; deployment acceptance is docs/DEPLOYMENT_CHECKLIST.md. The original 42/100 audit remains a historical baseline, not a passing launch certificate.

## Runtime and deployment

- Production is OpenNext on Cloudflare Workers with native DB (D1), BUCKET (R2), and ASSETS bindings. Keep the application on the Next Node runtime. The small Web-API-only src/middleware.ts deliberately retains Edge middleware while this pinned OpenNext adapter treats Node Proxy as experimental; do not add a competing src/proxy.ts.
- Read the installed Next documentation before framework changes. Pin dependencies, use the lockfile, and validate the actual generated Worker.
- Never statically import better-sqlite3 in app code or add it to serverExternalPackages. The local native driver must remain opaque/lazy. Never add an S3 SDK or R2 access-key path.
- Missing production bindings fail closed. ALLOW_LOCAL_DATABASE/ALLOW_LOCAL_STORAGE permit explicitly selected standalone Node tests only and must never be deployed to Workers.
- Generated native environment types are in cloudflare-env.d.ts and checked through tsconfig.worker.json. Keep them isolated from browser DOM globals. Regenerate with pnpm cf:types and check CI drift.
- Production and staging have separate Workers, D1, R2, OAuth callbacks and secrets. NEXT_PUBLIC_* variables are build inputs and must match the selected environment.
- D1 cost means native rows scanned/written, not queries, returned rows or active users. Use `pnpm benchmark:d1:reads` for local native evidence and hosted Row Metrics for actual usage. Migration 0016 owns playground counters and partial history indexes; exact unread/rank/history-dependent costs remain documented.
- No code-only change proves 10,000-learner capacity. Record hosted runtime, load, backup/rollback, monitoring, mobile and accessibility gates separately.

## Database consistency

- No runtime DDL. migrations/*.sql own schema; existing applied migrations are immutable. New migrations use unique numeric sequence names.
- All exported query functions remain async and callers await them. One driver boundary, src/db/client.ts, normalizes affected rows and inserted IDs.
- D1 has no interactive transaction callback. Use conditional SQL/UPSERT, affected-row checks, or bounded rawBatch/runAtomic builders. Never hold a database transaction across R2/network work.
- The local SQLite multi-statement transaction executes synchronously, with no await allowing unrelated work to enter it. Do not reintroduce manual BEGIN/await sequences on a shared connection.
- Respect D1's 100-bound-parameter statement budget. Review row-read/write cost and query plans, not only output size.
- Ordinary lesson views cannot undo completion. Activity timestamps are milliseconds; touchUser conditionally throttles at 300,000ms.
- Ranking/admin pages use indexed incremental summaries, not global attempt-history scans. Rank lookup covers all eligible learners. Native primary consistency takes precedence over stale authorization caches.
- Version notifications use conflict-safe insertion and bounded process memoization. Unread counts are independent of feed pagination; receipt mutations require current visibility.
- Do not restore archived sessions, OTPs or forged quiz authority during import/recovery. Current full backups use D1-native tools and matching R2 recovery, not the legacy import script.

## P2 database, caching and module ownership

- Preserve applied migrations 0001–0013. P2 additions are 0014_performance_indexes.sql and 0015_summary_tables.sql; never recycle existing 0010/0011 numbers. No startup DDL or competing writable XP total.
- Canonical user_learning_stats remains the verified XP authority. user_learning_totals is a derived view, and coding completion remains practice. Daily XP begins at the migration; historical award dates must not be invented. Per-user summary/cache rows cascade on erasure.
- Summary jobs claim bounded database leases. Hourly work aggregates today and catches up at most two missing/stale closed UTC days from the preceding 31 days. Inspect catchUp.remaining, busy leases and over-limit errors. Never publish a truncated aggregate as complete.
- Native read replication uses the existing logical DB binding and D1 Sessions. Never create an unrelated DB_READ database or claim a timer proves replica freshness. Request-scoped sessions/bookmarks are isolated with AsyncLocalStorage; no session object or bookmark is global across learners.
- Authentication, revocation, file grants, quotas, certificate validity and mutation decisions stay on primary. Display-only read helpers may use the request-owned session; a completed primary write invalidates the read cursor and forces the next display read through first-primary. A retained prepared builder must not bypass that barrier.
- Domain implementations live in src/db/queries/users, auth, sessions, learning, files, notifications, certificates, analytics, admin and feedback. Import the owning module for new callers. Compatibility re-exports preserve old consumers; avoid a new central implementation file or circular domain dependencies.
- Public caching is restricted to fingerprinted static assets and explicitly projected curriculum metadata. The content-addressed curriculum contains no questions, keys, exercises, solutions or learner data. Public responses carry no cookies, request IDs or D1 bookmarks. Errors and all personalized HTML/files/mutations remain private/no-store.
- Cache purge is an operator action with an optional narrowly scoped credential. Versioned URLs prevent mixing payload revisions; purging edge caches does not delete copies already held by browsers. Do not apply stale-while-revalidate to authenticated dashboard HTML containing CSP nonces.
- Read installed framework docs when tuning React Compiler or Tailwind. Keep actual server dashboard sections streamed with Suspense instead of inventing heavy client charts. Measure emitted browser chunks and the actual deployable Worker separately; a compiler flag is not a latency result.

## Authentication and assessment trust

- Only the exact ADMIN_EMAIL identity is an administrator. Stale admin roles are demoted. Destructive/admin and recovery-enrollment operations require recent authentication.
- Sessions use host-only Secure/HttpOnly/SameSite=Lax cookies in production; the database stores only token digests. Password/channel changes and reset proof consumption revoke competing bearers atomically.
- New PBKDF2 hashes are versioned. Target 600,000 rounds, prove the actual selected cost with workerd and hosted CPU tests, and require production attestation. Legacy hashes verify and upgrade with credential CAS. Never silently weaken a work factor on failure.
- Authentication, SMS, feedback, telemetry and learning writes enforce distributed budgets before expensive work. Do not trust client-forwarded IP headers; production CF-Connecting-IP is edge-supplied. Edge bot/WAF protection is additionally required for high-cardinality abuse.
- SMS is HTTPS, bounded and fail-closed. Never log OTPs, phone numbers or SMS bodies. The explicit loopback test gateway cannot operate in workerd.
- Absent learner emails use reserved .invalid addresses. Google does not silently link to a password account by matching email; explicit logged-in account linking is required.
- Only choices belonging to a server-issued, unexpired, owned assessment can be finalized. Score, correctness, target, question revision and awards are server-owned. Atomic one-time finalization and bounded XP are mandatory.
- Migration 0017 snapshots the actual incremental quiz XP inside atomic finalization before summary triggers run. Return that immutable xp_earned on replay; historical NULL means unknown, never reconstruct an award from final score. Selected answers need visible and semantic state; signed-in answer keys stay hidden until finalization.
- Browser code/output never proves mastery. Exercise completion is self-reported practice, with no verified exercise XP. Coding practice (lesson exercises, module labs and the practice hub) requires sign-in: guests see prompts behind a sign-in lock, while lessons, worked examples, the playground and guest lesson-quiz checks stay open and earn nothing. A module's labs also stay locked until every lesson in it is complete and every lesson quiz has a verified attempt; submitExercise enforces that on primary, not only the pages. Certificates use the shared80% verified final policy and immutable random issuance/name/date/hash records; public lookup returns minimal fields.
- Review choices require stable question identities, revision, due time and a conditional schedule update. Replays cannot advance a card.

## Python and browser boundaries

- Visiting/mounting an editor must not create a runner iframe or fetch Python assets before an explicit valid Run. Replenishment is allowed after activation only while visible editor leases exist; final unmount and pagehide reset activation, including BFCache returns. The standard library uses the pinned extensionless stdlib resource with inline disposition; never redirect it to a ZIP download URL.
- Learner Python executes only in a disposable module Worker hosted by an independent runner origin inside a sandboxed iframe. It must never run in the authenticated application origin, its DOM, or its Worker context.
- Validate exact parent/runner origins, message source, runID and random capability token; allow no arbitrary URL/query. Send only bounded code, stdin and execution results, never app cookies/tokens/user records.
- Parent and runner-frame watchdogs terminate runaway execution. Each complete program run consumes an unused interpreter and retains it through all input prompts; one clean interpreter may be prewarmed behind a persistent trusted iframe coordinator. Never reuse an interpreter for a separate program after it has executed learner code. Input responses resume the same execution and must never replay source. Stop disposes execution resources. Python tracing is not a security timeout. Stream only bounded, rate-bounded text with current source/origin/session/run/capability checks.
- Live input uses feature-tested JSPI with a real suspension probe; unsupported browsers use explicit batch stdin, with no automatic rerun. User-visible Starting/Running/Waiting/Finished state is separate from background preparation. One bounded prompt at a time is matched by origin/source/session/capability/run/prompt identifiers; answers and source must never enter logs. Accounting fires once per started logical Run, never per answer.
- The normal active elapsed budget is five seconds, an input wait is bounded to 120 seconds, and an independent absolute program lifetime is bounded to 300 seconds. Input transitions never extend that absolute deadline. Both parent and runner frame enforce timeouts; the frame checks suspended-worker responsiveness. These are elapsed/response watchdogs, not a rigorous CPU quota. Stop and pagehide/final editor unmount terminate running or waiting programs. A brief hidden-tab interval retains existing resources under their timers; focus alone must not revive an expired coordinator.
- Playground Run/input/Stop must keep the editor and terminal mounted. Retain prior output until current output/input/result arrives, label it clearly, and keep control dimensions stable. Focus and scroll input within the terminal without moving the page. Autosave returns updated file metadata directly; do not revalidate paths from it and refresh the active program. Serialize/coalesce saves, read draft and committed version at dispatch, and reject stale UI responses after document switches or unmount. Do not pretend this cancels a committed PUT. A same-tab dirty revision may refresh only an active Drive page, including cached Back/Forward returns; never refresh the running Playground. Drive reads current authorized data when opened.
- Runner has no app bindings, auth routes or credentials. Self-hosted pinned Pyodide assets have verified hashes and licenses. Do not broaden egress to allow user-selected package URLs.
- All code surfaces share bounded output publication at animation-frame cadence, with a timer fallback when frames are unavailable. Flush before input and Stop; flush or replace with the complete returned transcript at finalization. Dispose pending publications on cancellation/unmount, and never use UI scheduling to change runner watchdogs. Prepared Runs may show Running directly; background preparation must not flash Starting or create additional activity records.
- Exercise grading and progress persistence have separate lifetimes. Release Run/Stop ownership once local grading finishes; a slow save must not hold execution busy or erase its verdict. Cancelled grading is not a failed practice attempt and must not invoke persistence. Successful practice saves return their snapshot/zero XP without path revalidation. Mark same-tab learning views dirty, then refresh only upon actual navigation or BFCache restoration, never when a delayed save settles in a current editor. Bound route metadata; do not add polling, cross-tab claims or automatic save retries. Reject stale parent save-status responses and apply refreshed progress without discarding drafts. Explicit lesson-completion controls still update their server-rendered badges.
- Keep the shared CodeMirror loader deduplicated, timeout-bounded and retryable after failed assets. Long snippets use a finite viewport; clear an error by its retained line handle rather than scanning every line on each Run. Preserve native editor labels, Escape navigation, shortcuts and the named textarea fallback.
- Interpreter memory limits cannot be guaranteed per process by browserJavaScript. Test memory-pressure behavior on target browsers; do not advertise a hard memory quota that does not exist.
- CSP nonces are unique per response, with server-rendered nonce propagation. Do not allow production unsafe-eval/unsafe-inline scripts. Keep styles needed by bounded React style attributes and verify editor/hydration.
- Static Next chunks retain Access-Control-Allow-Origin:*; user data/files never inherit public CORS. Explicit external embedding is restricted to public tool routes.
- Vendored CodeMirror/Pyodide code is integrity-checked and excluded from applicationlint; changing a manifest requires reviewing the pinned upstream release.

## Storage, privacy and accessibility

- Reserve capacity atomically before consuming an upload stream/performing a PUT. Per-file 10 MiB, per-user 100 MiB and global 9,800,000,000-byte retained caps include reservations, old overwrite versions and objects awaiting deletion.
- Never erase historical PUT consumption on file/account deletion. MonthlyClassA900,000 and ClassB9,000,000 budgets and30PUTs/user/hour cover overwrite/retry paths. DELETE is free; retained storage is not monthly upload turnover.
- Every object has an immutable key, inventory record and durable cleanup path. Overwrites require expectedVersion at admission and finalization. Failed deletes remain unreconciled/dead-lettered; no catch that reports success.
- Existing databases require verified real R2 inventory/billing baseline before storage access is unlocked. The sweeper only owns this application's dedicatedbucket. STORAGE_PAUSED is a rolled-out flag, not cancellation of in-flight work.
- Downloads authenticate/authorize before R2, range or 304. Always attachment, nosniff and private,no-store. Shared Python opens read-only with Save a copy; never auto-execute a shared file.
- The operator-approved upload allowlist contains all 56 extensions in src/lib/storage.ts, including documents, macros, images, web files and archives. The picker and both upload paths must use this single policy. Stream binary bytes without text/NUL rejection, preserve exact length checks and recognizable executable-prefix rejection, and never render or extract uploads in the app origin. This policy does not provide malware scanning. Existing quarantine flags remain authoritative; do not bulk-release flags without reliable provenance. Reporting does not grant administrators blanket private-file access.
- Account erasure queues objects before deleting metadata and erases identifying feedback. Retention jobs are bounded/idempotent; backup retention and deletion replay are operational obligations.
- Self-service erasure requires a recent authenticated learner, exact typed intent, rate limiting and a same-statement current-bearer check. Clear the cookie only after commit. Sole operator deletion needs a controlled transfer. Never replace linked feedback erasure with NULL-only pseudonymization of identifying free text.
- Logs/telemetry must use field allowlists. Never record tokens, OTPs, request bodies, learner code, arbitrary error stacks or full URLs/querystrings. Provider log redaction/access must be verified separately.
- API request IDs are generated by the server. Treat input D1 bookmarks as bounded opaque consistency hints, never identity. Public liveness performs no dependency I/O; protected readiness reports ok/degraded/error and checks R2 binding presence, not a live provider write.
- Use semantic controls, associated labels, bounded aria-live status, focus-visible styles and keyboard exit. Preserve drafts on Escape. Test browser and assistive-technology behavior without claiming unmeasured compliance.
- Privacy/terms must match implemented retention and supported learner ages. Do not invent a verified guardian-consent flow, an institutional agreement, a mailbox or regulatory compliance. Preserve a published support channel that remains usable after account deletion.

## Release and verification

Run pnpm typecheck, pnpm lint --max-warnings=0, pnpm test, pnpm test:security, pnpm test:integration, pnpm test:coverage:check, pnpm docs:validate and pnpm verify. Run pnpm test:runner:assets for native ASSETS/Node-loader verification and pnpm test:runner:input for the actual emitted runtime in Node worker threads with JSPI. Node execution is not a browser integration result. Run pnpm test:a11y and pnpm test:runner against their configured browser fixtures, then pnpm build:cf, pnpm verify:bundle, pnpm analyze:bundle and pnpm test:worker. Use pnpm benchmark:database for reproducible local SQL measurements. Inspect actual headers and keep tests/builds that share outputs sequential.

V8 coverage covers production behavior in lib, db, actions, API handlers and jobs, with schema declarations excluded. Minimums are 70% lines/functions/statements, 60% branches and 95% for all password-module metrics. Do not exclude uncovered behavior or auto-update thresholds to pass. UI/a11y/browser, hosted replication/load and native Worker execution are separate evidence; see docs/COVERAGE_POLICY.md.

Run pnpm audit:deps, pnpm sbom:generate and pnpm scan:secrets with the pinned tools. CI also scans full available Git history. Preserve production/build dependency inventories and vendored asset license/hash manifests. Missing registries, validators or scanners fail closed; do not claim a clean current scan from an old report. OpenAPI paths must match real handlers; Next Server Actions belong in the vendor-extension catalog, not fabricated REST URLs.

Record only executed results in docs/TESTING_EVIDENCE.md and docs/PERFORMANCE_IMPROVEMENTS.md. Hosted mixed-load acceptance, alert delivery, regional read routing, backup/rollback rehearsal, provider rotation, mobile memory and assistive-technology checks remain operator gates until measured. Never claim 10,000-learner readiness from unit coverage or a local benchmark.

Create source packages only with pnpm release, then inspect the actual ZIP. Never package databases/WALs, localenv, uploads, logs, node_modules, private source maps or build state. Keep complete changed files and migration/API documentation in the source release. Record the ZIP SHA-256, dependency inventory, exact test evidence and complete-file manifest. Use Wrangler secret storage; no production secrets in examples/config.
``````

## [UPDATED] `CHANGELOG.md`

``````markdown
# Changelog

All notable changes to the **PyLabs** platform are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [1.9.0] - 2026-09-14

- Scroll-safe viewport centering for sparse pages without clipping on short displays or high zoom; high-fidelity loading skeletons matching real screens.
- Study timers gated strictly to authenticated learners; floating controls clear mobile gesture bars with 44px touch targets.
- Server D1 and CPU optimization: memoized font preferences, throttled activity updates, client-side Python execution preserved.

See [V1_9_0_UPDATE.md](docs/V1_9_0_UPDATE.md). No migration, dependency, secret, runner-protocol or data-contract change. Executed checks are recorded in [TESTING_EVIDENCE.md](docs/TESTING_EVIDENCE.md).

## [1.8.0] - 2026-09-13

- Persistent multi-device sessions with active session management and sign-out controls.
- Admin name moderation with urgent learner alerts and direct name assignment.
- Balanced study times, calibrated quiz timers, full feedback screenshots and consistent timestamps.

No migration, dependency, secret, runner-protocol or data-contract change. Executed checks are recorded in [TESTING_EVIDENCE.md](docs/TESTING_EVIDENCE.md).

## [1.7.6] - 2026-09-12

- Extend the design kit so every button resolves to a named variant and size: `primary`, `secondary`, `outline`, `ghost`, `warn`, `danger` and `danger-outline`, plus `xs` through `lg` and `icon`/`icon-sm`/`icon-lg`. Icon-only controls gain a 44px minimum hit area on coarse pointers.
- Own the dark input, dialog and terminal surfaces through `--input-bg`, `--panel-bg` and `--terminal-bg` tokens instead of repeated `#080812`/`#0d0d18`/`#07070f` literals, and replace one-off emerald/amber/rose/red utilities with the shared `good`/`warn`/`bad` tokens across admin, account, privacy, terms, docs, notifications and playground surfaces.
- Make dialogs fit short viewports: `DialogContent` now caps its height and scrolls internally, keeps a full-size labelled close control, and the feedback image preview opens at its intended `sm:max-w-4xl`.
- Guard both confirmation modals against dismissal while an action is pending, and replace the last native `confirm()` in admin notification deletion with the shared modal.
- Responsive fixes for phones and tablets: the admin mobile drawer locks body scroll and keeps its nav scrollable, the course module meta wraps instead of colliding, the primary nav collapses to icon-only at tablet width, search is reachable from the mobile drawer, text inputs use a 16px mobile size (no iOS focus zoom), long notification/feedback text wraps, and admin learner pagination wraps.
- Route hand-rolled notifications CTAs through `ButtonLink`, add missing `aria-label`s, and tokenize the leaderboard visibility toggle.

See [V1_7_6_UPDATE.md](docs/V1_7_6_UPDATE.md). This is a UI/theming patch: no migration, dependency, secret, runner-protocol or data-contract change. Executed checks are recorded in [TESTING_EVIDENCE.md](docs/TESTING_EVIDENCE.md); unmeasured browser/assistive-technology acceptance remains an operator gate.

## [1.7.5] - 2026-09-08

- Batch Python stdout/stderr transport with bounded UTF-8 messages; flush before prompts and final results so print-heavy programs do not exhaust the streaming message budget prematurely.
- Pace screen output updates across Playground, lesson and exercise editors; flush on input, Stop and completion, and discard stale scheduled updates when a run is replaced or an editor unmounts.
- Retain previous output and stable controls in shared code cards. Release exercise Run after execution while progress saves separately; cancelled checks never become practice submissions.
- Stop practice saves from revalidating the active page. Refresh dirty progress on subsequent navigation or Back/Forward, with bounded same-tab metadata and stale-response guards.
- Bound CodeMirror rendering for long snippets and clear error highlights by line identity rather than walking the document.

See [V1_7_5_UPDATE.md](docs/V1_7_5_UPDATE.md). Rebuild/restart or deploy both runner and app; the emitted runner now includes `output-buffer.mjs`. No new migration, dependency, secret, or Python engine change. Preserve outstanding migration 0017 and earlier security fixes. Node output-message measurements and unexecuted browser acceptance are distinguished in [TESTING_EVIDENCE.md](docs/TESTING_EVIDENCE.md).

## [1.7.4] - 2026-09-08

- Restore distinct cyan answer selection, green/red finalized review, chosen/correct-answer labels and play/retry icons. Server-issued questions and server-only scoring remain authoritative.
- Show the actual XP added by each committed attempt. Migration 0017 records the best-score improvement and first-perfect bonus atomically; safe retries return the original receipt, repeat/lower results add no duplicate XP, and historical unrecorded awards remain unavailable.
- Keep previous terminal output visible while a Run starts, prevent prompt focus from scrolling the page, and retain output/help layout through input transitions. Editor autosave no longer requests active-page revalidation; run accounting retains its existing non-refreshing behavior. Toolbar controls wrap and terminal streaming respects a learner who scrolls up.
- Serialize/coalesce editor saves, protect a switched document from delayed responses, and refresh dirty same-tab Drive data only when Drive is active, including a cached Back/Forward return.
- Move the administrator collapse/expand control below its header, inside the sidebar and clear of the site navigation; improve keyboard state and mobile drawer focus behavior.

See [V1_7_4_UPDATE.md](docs/V1_7_4_UPDATE.md). Apply **0017_quiz_xp_awards.sql before the app**, preserve configuration/database/uploads, restart both components and hard-refresh clients. No administrator reseeding is required. Protocol v3, the pinned Python/WebAssembly engine and existing execution/storage/security limits are retained. Browser visual execution remains an operator verification gate; current executed evidence is in [TESTING_EVIDENCE.md](docs/TESTING_EVIDENCE.md).

## [1.7.3] - 2026-09-08

- Continue the same Python execution across live input prompts after an actual suspend/resume capability probe. Freeze source for that Run; do not replay previous statements or answers.
- Provide an explicit **Supply input before running** mode for batch stdin. Unsupported live input does not automatically restart the program.
- Keep Finished/Waiting status stable while preparing a fresh interpreter quietly for the next independent Run. Stop remains available while awaiting input.
- Enforce five seconds of active elapsed execution, 120 seconds per input wait and a 300-second absolute run lifetime using outside-thread watchdogs and waiting responsiveness checks.
- Preserve an already running/waiting program across a brief hidden-tab interval within its deadlines; do not initialize Python on a hidden page. Final unmount/pagehide still stop execution and reset activation.
- Record an authenticated playground run once on actual execution start, with no extra activity writes for input answers. Preserve all 56 upload types, no Python downloads before first Run and the pinned extensionless standard-library resource.

See [V1_7_3_UPDATE.md](docs/V1_7_3_UPDATE.md). Deploy/restart both components with protocol `pylabs-python-v3` and hard-refresh clients. No new migration, dependency version or environment variable is required; migration 0016 remains necessary. Existing admin accounts do not need reseeding. Actual checks belong in [TESTING_EVIDENCE.md](docs/TESTING_EVIDENCE.md); no unmeasured browser compatibility or numerical speedup is claimed.

## [1.7.2] - 2026-09-08

- Wait for an explicit valid Run before creating the runner or fetching Python assets. Reset activation after the final editor unmount and on pagehide, including back/forward-cache returns.
- Keep clean interpreter preparation after Run for subsequent executions; preserve fresh-worker isolation, bounded streamed output and independent watchdogs.
- Serve the unchanged pinned standard library through `/pyodide/v314.0.5/stdlib`, mapped internally with inline disposition and no redirect or download filename. This reduces the obvious ZIP-download trigger but does not guarantee every download manager's behavior.
- Check or install pinned assets before `runner:dev` starts, and provide actionable startup-error guidance.
- Preserve all 56 upload formats and v1.7.1 D1 improvements. No new migration, secret, dependency version or protocol version; migration 0016 remains required.

See [V1_7_2_UPDATE.md](docs/V1_7_2_UPDATE.md). Restart/deploy both app and runner, with the runner first, and hard-reload old tabs. Current executed checks and blocked browser validation are recorded separately from historical evidence in [TESTING_EVIDENCE.md](docs/TESTING_EVIDENCE.md).

## [1.7.1] - 2026-09-08

- Prepare one fresh isolated Python interpreter before Run; consume it once, stream bounded output and dispose it after execution. Stop, hidden pages and editor unmount release resources.
- Keep the trusted runner coordinator available across runs, with versioned session/capability/run checks. Deploy app and runner protocol v2 together; refresh old clients.
- Add migration 0016 for an atomic playground run counter and partial indexes on verified results and unfinished assessment expiry.
- Bound notification preview candidate merging and receipt queries while retaining the exact unread count.
- Preserve all 56 requested upload extensions and loopback development support.
- Include reproducible native local D1 row-read measurements and browser startup samples. These do not establish hosted daily quota usage or 10,000-user capacity.

See [V1_7_1_UPDATE.md](docs/V1_7_1_UPDATE.md), [D1_READ_QUOTA_STATUS.md](docs/D1_READ_QUOTA_STATUS.md) and [TESTING_EVIDENCE.md](docs/TESTING_EVIDENCE.md). Apply migration 0016 after the existing migrations; no existing migration is edited.

## [1.7.0] - 2026-09-07

### Added

- P2 performance indexes and summary migrations 0014/0015, domain-owned queries, bounded daily aggregation/leaderboard jobs and catch-up for missed closed UTC days.
- Request-scoped native D1 Sessions for eligible display reads, primary write/authorization barriers and safe request correlation.
- Public content-addressed curriculum metadata, ETag handling and narrowly scoped operator cache purge.
- Coverage gates, real HTTP/OpenAPI and Server Action catalogs, accessibility/keyboard scans, production/build SBOM validation and pinned source/history secret detection.
- Learner self-service erasure with recent authentication, explicit confirmation and atomic current-session revalidation, plus an optional configured privacy contact.
- Incident, rollback, retention, dependency, accessibility and operational runbooks.

### Changed

- Enable the supported React Compiler configuration, stream actual server dashboard sections and restrict Tailwind scanning to application source.
- Keep authenticated HTML, files, mutations and errors private/no-store; only public projected metadata/static assets receive public caching.
- Preserve all P0/P1 scoring, isolation, revocation and durable storage invariants. Per-account summaries and cached identities disappear with account erasure.
- Update the user guide to the actual XP, certificate, sharing, storage and practice contracts.

### Verification and deployment

- Recorded results and their scope are in [TESTING_EVIDENCE.md](docs/TESTING_EVIDENCE.md); measured comparisons are in [PERFORMANCE_IMPROVEMENTS.md](docs/PERFORMANCE_IMPROVEMENTS.md). A command or test definition is not evidence that a hosted gate ran.
- Apply 0014 then 0015 after unchanged 0001–0013. Existing migration numbers are not recycled. Read [DEPLOYMENT_CHECKLIST.md](docs/DEPLOYMENT_CHECKLIST.md) before deployment.
- Current-source packaging excludes runtime state and Git history. The inspected existing history contains three historical credential-fallback findings; they are not suppressed or proof of current live credential validity. Rotate any affected credentials and resolve retained history before importing it into a protected deployment repository.
- No claim of 10,000-learner capacity, WCAG certification, legal compliance, provider rotation or installed external alerts follows from this release.

---

## [1.6.0] - 2026-09-07

### Added

- Server-owned quiz attempts and scoring, immutable certificate issuance/verification, and self-reported coding practice without assessment XP.
- Independent runner origin with disposable Pyodide workers, validated messages, Stop and external execution deadlines.
- Distributed authentication/recovery/SMS budgets, versioned runtime-validated password hashing, atomic proof consumption and session revocation.
- Durable storage reservations, immutable operation ledger, overwrite versions, physical-deletion reconciliation and quarantine.
- CSP/security headers, bounded diagnostics/retention, privacy erasure, native Worker/CI gates and clean source packaging.

### Compatibility

Historical client-scored results cannot qualify for verified XP/certificates; old sessions/proofs are revoked by the security migration. Storage baseline reconciliation and live credential/provider configuration remain operator responsibilities. This entry describes the prior implementation, not a rerun of its tests in v1.7.

---

> Entries below describe historical pre-hardening behavior. Their statements about browser-earned XP, privacy telemetry, public credentials, availability or compliance do not describe the current implementation. Current contracts are in [API_REFERENCE.md](docs/API_REFERENCE.md), the privacy/terms pages and the v1.9 release records.

## [1.5.0] - 2026-09-07

### Added
- **Instant Quiz Completion XP Feedback**: Quizzes and exams display total XP earned on the completion celebration card (e.g. `+25 XP`, `+50 XP`) alongside score and accuracy metrics.
- **Exam Answer Key Defense Gate**: Unauthenticated users attempting to view solutions or explanations on exams are safely blocked with an authentication defense modal.
- **Anonymous Feedback Telemetry**: Client IP (via Cloudflare headers), browser user agent, screen resolution, and OS metadata are captured on feedback submissions to accelerate issue diagnosis.

### Changed
- **Sticky Top Navigation (`Nav`)**: Pinned header with blurred translucent backdrop (`sticky top-0 z-40 backdrop-blur-md`) for persistent navigation across long pages.
- **Unified Profile Navigation Menu**: Harmonized all 6 menu item icons and text styling (`Dashboard`, `Certificates`, `Achievements`, `Account Settings`, `Administration`, `Sign out`) with uniform muted icons (`text-muted-fg shrink-0`) and unified contrast hierarchy maintenance.
- **Elevated Dark Mode Contrast**: Increased contrast on header search input wells, borders, and placeholders so inputs are crisp and readable without eye strain.
- **Refined Light Mode Aesthetics**: Preserved vivid cyan identity (`#0891b2`) with sharp text contrast ratios satisfying WCAG AA requirements.
- **Non-Intrusive Floating Feedback Trigger**: Automatically fades after 3 seconds of user interaction, with immediate hover restoration.

### Fixed
- Fixed Python set operation syntax in course content from assignment `colors = {'green'}` to in-place union `colors |= {'green'}`.
- Fixed interactive coding exercise test runner where correct solutions were failing string equality checks due to trailing whitespace.
- Fixed whitespace visibility in code editor and diff viewer by tuning background tone contrasts.
- Fixed color discrepancy in user dropdown menu where Dashboard and Certificate links had mismatched icon hues.

---

## [1.4.0] - 2026-09-06

### Added
- **Universal Course Certificate System (`/certificate`)**: Official verified certificate issuance featuring unique credential IDs, completion metrics, print/PDF export, and dedicated platform discovery links.
- **Interactive Drive File Sharing (`/files`)**: Modal dialog supporting instant learner sharing by 5–12 character `@username` or numeric user ID with real-time collaborator management and permission revocation.
- **Shared With You Drive Table**: Dedicated workspace segmenting personal uploads from files shared by others, complete with owner attribution, direct downloads, and one-click loading into the WebAssembly Playground.
- **Practice Exercise Solution Warning Modal**: Confirmation guard protecting learners by warning of 0 XP forfeiture before revealing official reference solutions.
- **In-App Notification Detail Dialog**: Modal inspection inside the navigation bell allowing complete message reading without leaving active learning workflows.
- **Strict 5–12 Character Username Standard**: Enforced lowercase alphanumeric handles across registration, account management, file sharing, and administrative controls.
- **Zero-Latency Navigation Progress Bar**: Viewport-spanning top progress indicator providing instant visual feedback upon internal route transitions.
- **Layout-Accurate Skeleton Loaders**: Dedicated skeleton screens mirroring the exact visual layout of `/files`, `/review`, `/dashboard`, and `/admin`.
- **Dynamic Search Typewriter**: Header search bar rotating through key Python syntax patterns and built-in functions.
- **Interactive Feedback Modal**: Dialog supporting learner bug reports and optional screenshot attachments.

### Changed
- **Profile Settings Layout (`/account`)**: Reorganized into a clean, balanced two-column architecture (Left: Edit Profile, Change Password, Account Identity, Session Security; Right: Account Recovery "Ways Back In").
- **Daily Target Form Removal**: Removed duplicate Daily Learning Target form from `/account` to eliminate redundancy with `/dashboard`.
- **Button Corner Radius Standardization**: Unified navigation hover button borders to `rounded-md` (6px), harmonizing with primary action buttons and the "Start free" button.
- **Auth Form Ergonomics**: Relocated Google OAuth button to the bottom of registration and sign-in cards, emphasizing platform-native username/password credentials.
- **Drive Storage Layout**: Optimized to a 45% quota card / 55% upload card split with a standard-height, full-surface clickable dropzone.
- **Session Activity Throttling**: Throttled `touchUser` activity writes to Cloudflare D1 to at most once per 5 minutes per active learner.
- **Footer Clean-up**: Removed certificate link from the global footer to keep site utility navigation streamlined.

### Fixed
- Ensured consistent hover zoom and active states across all primary desktop navigation items.
- Fixed notification "View" action to focus strictly on modal inspection instead of triggering unwanted page navigation.
- Preserved exercise completion status and editor buffer state when toggling reference solutions.
- Fixed upload dropzone hit boundary for reliable system file dialog invocation across all viewports.
- Synchronized cross-tab notification read state and unread badge counters.
- Enforced attachment disposition on user-uploaded files to protect against stored XSS vulnerabilities.

---

## [1.3.0] - 2026-09-03

### Added
- **Platform Documentation Portal (`/docs`)**: Comprehensive interactive user guide covering curriculum structure, playground usage, cloud storage, keyboard shortcuts, and FAQs.
- **Legal Compliance Pages**: Official Privacy Policy (`/privacy`) and Terms of Service (`/terms`) detailing data rights and security practices.
- **Playground Cloud File Saving**: Ability to save and autosave browser scripts directly into personal PyLabs Drive storage.
- **Duplicate File Resolution**: Intelligent filename conflict resolution offering overwrite and auto-increment (`main (1).py`) options.
- **Universal Username Styling**: High-contrast, standardized `@username` rendering across all platform surfaces.
- **Full-Page Notification Center (`/notifications`)**: Dedicated feed with tab filtering (All, Updates, Feedback, Alerts) and URL-hash auto-scroll.

### Changed
- Equalized Python playground title bar heights and optimized default editor-terminal split ratio.
- Streamlined notification popover header and eliminated compact text truncation.
- Enhanced navigation drawer and footer with direct links to documentation, privacy, and terms.
- Database query optimization and edge session caching maintenance.

### Fixed
- Ensured public leaderboard rankings exclusively feature active accounts with earned XP.
- Fixed notification item action layout on compact mobile viewports.
- Enhanced general stability and edge runtime security.

---

## [1.2.0] - 2026-09-02

### Added
- **In-App Notification Center**: Header bell with live unread count badge and popover message feed.
- **Release Logs Portal (`/logs`)**: Dedicated version history detailing features, improvements, and fixes with automatic broadcast notifications for major and minor releases.
- **Feedback Resolution Alerts**: In-app notifications alerting learners when submitted feedback or issues receive administrative responses.
- **Localized Date & Time Formatting**: Automatic browser-local date/time display (GMT+6) across learning dashboards and feeds.
- **Custom Learner User ID Creation**: Dedicated support for personalized learner handles.

### Changed
- Streamlined footer height and improved responsive collapse behavior.
- Enhanced page rendering performance with zero cumulative layout shifts.
- Edge routing and connection pooling maintenance.

### Fixed
- Fixed date display consistency across user profiles and learning dashboards.
- Resolved script loading conflicts with browser extensions and ad blockers.
- Security updates and stability bug fixes.

---

## [1.1.0] - 2026-09-02

### Added
- **Real-Time Username Availability**: Instant validation feedback during registration.
- **Enhanced Account Recovery**: Multi-method recovery supporting verified SMS OTP and private security questions.

### Changed
- Improved form responsiveness and real-time input guidance.
- Faster file access and storage response times.
- Worker runtime security and schema validation maintenance.

### Fixed
- Resolved user ID account registration edge cases.
- Enhanced input validation and sanitization for custom user handles.

---

## [1.0.0] - 2026-09-01

### Added
- **Curriculum Engine**: 6 core modules with 29 comprehensive lessons spanning beginner syntax to object-oriented programming.
- **Interactive Quiz System**: 290 categorized quiz questions with instant feedback and reference citations.
- **Coding Practice Suite**: 53 hands-on Python coding exercises with browser-based automated grading.
- **WebAssembly Python Runner**: Zero-install, in-browser Pyodide (CPython 3.14) execution sandbox.
- **Learner Achievement System**: Gamified XP tracking, daily streaks, level progression, and 16 unlockable badges.
- **Dual Runtime Architecture**: Cloudflare Workers (`workerd`) with D1 and R2 bindings for production, with Node.js and SQLite for local development.
``````

## [UPDATED] `CLAUDE.md`

``````markdown
# PyLabs / PyLabs — developer quick reference

@AGENTS.md

[AGENTS.md](AGENTS.md) owns the v1.9 architecture, security, database, privacy and release invariants. [README.md](README.md) contains setup and the current command sequence. Read the installed Next documentation before framework changes.

## Commands

| Purpose | Command |
|---|---|
| Development / content | `pnpm dev`, `pnpm content`, independent `pnpm runner:dev` |
| Type/lint/behavior | `pnpm typecheck`, `pnpm lint --max-warnings=0`, `pnpm test` |
| Security and integration | `pnpm test:security`, `pnpm test:integration`, `pnpm verify` |
| Coverage and API contracts | `pnpm test:coverage:check`, `pnpm docs:validate` |
| Browser accessibility and isolation | `pnpm test:a11y`, `pnpm test:runner` |
| Actual Worker boundaries | `pnpm build:cf`, `pnpm verify:bundle`, `pnpm analyze:bundle`, `pnpm test:worker` |
| SQL measurements | `pnpm benchmark:database` |
| Supply chain and packaging | `pnpm audit:deps`, `pnpm sbom:generate`, `pnpm scan:secrets`, `pnpm release` |

## Critical reminders

- Native D1/R2 bindings are mandatory in Workers. Never statically import the local SQLite addon into app runtime code or hold an asynchronous transaction open around R2.
- Database I/O queries live in `src/db/queries/` domain modules and must be awaited. Compatibility exports do not justify rebuilding a monolithic implementation.
- Session/permission/revocation, quota and assessment decisions remain primary. Request-scoped read sessions and bookmarks are display consistency tools, never authorization or a cross-user cache.
- New password hashes are versioned PBKDF2 with an actually validated work factor. Existing bcrypt/PBKDF2 hashes verify and upgrade through the controlled legacy path.
- Learner Python runs only in a separate-origin disposable browser worker with exact bridge validation and Stop/watchdogs. Browser checks do not earn verified mastery XP.
- Preserve immutable migrations, durable storage ledgers/outboxes, linked-feedback erasure and account-summary cascades. Never restore exposed sessions or erase consumed quota counters.
- Only public projected curriculum/static assets are publicly cached. Keep authenticated HTML, private files, mutations and errors private/no-store.
- Report executed results and their scope honestly. Automated coverage, local workerd or axe results do not prove hosted capacity, regional replication, alert delivery, legal compliance or assistive-technology usability.
``````

## [UPDATED] `cloudflare-env.d.ts`

