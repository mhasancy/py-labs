# Deployment checklist, v2.0.0

This checklist is the operator's acceptance record for the P0/P1 security implementation, all 12 P2 engineering areas, and the v1.9.0 multi-device, legal, and operational enhancements. The repository does not provision your account, rotate live credentials, certify WCAG/legal conformance or establish 10,000-user capacity. Link each completed gate to actual evidence. Current measured results belong in [TESTING_EVIDENCE.md](TESTING_EVIDENCE.md).

The configured production Worker/domain/database retain the original `pylabs` / `mahadi.net` / `mahadi-labs` values. Confirm them against your account. Staging is configured as the separate `pylabs-staging` and `pylabs-python-runner-staging` Workers on `workers.dev` origins, with `mahadi-labs-staging` D1 and R2; confirm those against your account too. Follow the migration planner and apply the outstanding migrations through **0035_session_device.sql** before starting this revision. Sign-in writes the session device columns added by 0035. See [Database and migrations](DATABASE_AND_MIGRATIONS.md#deploy-order-and-rollback) for the separate 0029 contract step. Both components retain **`pylabs-python-v3`** for continuing input. Deploy the runner and app in the same change window, then hard-reload clients; see [DEVELOPER_GUIDE.md](DEVELOPER_GUIDE.md).

## v1.9.0 accessibility, legal, feedback & notification acceptance

- [ ] Apply migrations through **0021_clear_previous_notifications.sql** on target D1 database. Verify that `user_font_preferences` table exists and legacy test notifications have been purged.
- [ ] Test font scaling controls across devices:
  - Global scale change updates all lesson/reference pages.
  - Per-page local scale overrides current page without altering global baseline.
  - Reset button restores default 100% scale.
  - Check persistence across reloads (localStorage) and login sessions (D1 `user_font_preferences`).
- [ ] Verify profile name validation:
  - Reject cartoon/anime characters (e.g. Naruto, Goku, Luffy).
  - Reject single English words with suffix/prefix letters (e.g. FrustratedFI).
  - Reject animals, birds, places, and programming keywords.
  - Accept authentic names and display appropriate semantic error badges.
- [ ] Verify feedback submission and admin moderation:
  - Submit feedback with screenshot and text from mobile and desktop.
  - In `/admin/feedback`, verify screenshot thumbnail displays naturally (no squishing/clipping) and opens modal preview on click.
  - Verify the bottom telemetry bar displays: client IP (`cf-connecting-ip`), device category icon (Monitor/Smartphone/Tablet), device · OS · browser, viewport size and the page route shape. No location, screen resolution or timezone is collected.
- [ ] Verify notification clean-slate:
  - Register a new test user; confirm unread notification bell shows 0 and notification list is clean.
- [ ] Verify multi-device responsive layout:
  - Mobile (< 640px): Check drawer menu, 44px touch targets, floating buttons with iOS safe-area insets.
  - Tablet / iPad (768px - 1024px): Verify 2-column grids, lesson worked examples, and CodeMirror editor viewports.
  - Desktop (> 1024px): Check wide-screen layouts, header navigation tooltips, and theme toggle.

## v1.7.5 execution acceptance

- [ ] Preserve configuration, account data and uploads. No new migration follows 0017 and no reseed is required; apply any outstanding migration first.
- [ ] Rebuild/restart or deploy both runner and app. Confirm the new runner `output-buffer.mjs` is present; old runtime files must not be mixed with a new worker route allowlist. Hard-refresh open tabs.
- [ ] Run `pnpm benchmark:execution` and the actual-runtime `pnpm test:runner:input`. Record their scope separately from browser measurements.
- [ ] On supported Windows/mobile browsers, run a 6,000-line print program in Playground and a lesson code card. Check exact complete output, stable editor/output DOM and responsive Stop. Test Unicode and a prompt after a large output burst.
- [ ] Test repeated live input in the same Playground run, then Stop, reset and a fresh independent Run. Confirm initial page visits still make no Python download requests.
- [ ] Delay the practice-save response and confirm the verdict and Run return before the save completes. Stop must not save a cancelled verdict. Navigate to Dashboard/Practice and use Back to check fresh progress without refreshing an active editor.
- [ ] Paste a long snippet, scroll to its last line, and test keyboard focus and error highlighting. Small examples should retain readable heights; longer lines now scroll horizontally within shared snippet editors.
- [ ] Execute `pnpm exec playwright test tests/e2e/execution-smoothness.spec.ts` and the existing Playground/quiz/admin and accessibility suites. Browser cases were collected but could not run in this workspace; attach actual results before calling this a visual or device pass.

## v1.7.4 quiz, terminal and navigation acceptance

- [ ] Preserve environment, database and uploads; take a consistent backup and apply missing migrations through 0017 before the app starts. Verify the app and migrator select the same database. Do not reseed an existing administrator.
- [ ] Check cyan selected answers and persistence across Back/Next in light/dark themes. After final submission, verify green/red review, explicit correct/chosen/unanswered labels, explanations, score/time, actual XP and the start/retry icons. Saved answer keys must remain unavailable before finalization.
- [ ] Verify first, improved, repeat, lower and concurrent quiz results. `xpEarned` must match the committed best-score delta/first-perfect bonus; a retry returns its original receipt without a duplicate award. Historical receipts remain `null`; no estimated award or new historical XP is added.
- [ ] Exercise repeated Runs, two live prompts, Stop and a signed-in Save. The existing result remains visible until new output/prompt/completion; input focus must not jump the page. Run accounting and saves must not request an active-page refresh, and answering prompts must not create extra run events.
- [ ] Verify saved file identity/version updates and fresh Drive reads after save, plus optimistic-lock conflicts. Storage authorization, quota reservations and overwrite versions must remain enforced.
- [ ] Delay a save response, edit again and switch documents. Queued saves must use the current draft and last committed version; stale responses must not replace the new document. Return to Drive with browser Back/Forward and confirm same-tab dirty data refreshes there without refreshing the active Playground. Already committed writes must remain visible in Drive.
- [ ] Test the admin collapse/expand control at 1024px and wider: visible below the site nav in both states, unclipped, keyboard-operable and persistent after reload. At mobile widths, verify the separate menu trigger, hidden drawer exclusion and Escape/Close focus return.
- [ ] Record actual browser/Windows results. Browser execution was unavailable during workspace verification; collected specifications and source checks do not establish a visual pass. Attach this release's executed checks from [TESTING_EVIDENCE.md](TESTING_EVIDENCE.md).

## Retained v1.7.3 continuous-input acceptance

- [ ] Preserve the existing environment, database and uploads. Do not rerun the admin seed for an existing administrator. For this release apply outstanding migrations through 0017, restart both local servers and hard-reload clients. For hosted promotion, retain a matching hardened rollback pair.
- [ ] Run a program with multiple prompts, a random value and a side effect before the prompts. Verify answers continue the same execution once, with the original source snapshot and unchanged preceding output. Verify Finished/Waiting status remains clear during quiet next-interpreter preparation.
- [ ] Test the actual suspend/resume capability probe on supported browsers. On a browser without live input, verify explicit **Supply input before running** mode and EOF behavior; no automatic restart or source replay may occur.
- [ ] Test Stop while waiting, stale/duplicate/oversized answers, five-second active elapsed budget, 120-second prompt deadline, 300-second absolute deadline and waiting responsiveness checks. Answer submission must not reset the consumed active budget or entire-run deadline.
- [ ] Verify no initial downloads on fresh/hidden visits or back/forward-cache return. A brief hidden interval must preserve an already running/waiting program within its deadlines; final unmount/pagehide must cancel it and reset activation. Test supported-device browser suspension separately.
- [ ] Verify a real started playground execution records one activity event and input answers record none. Preserve fresh interpreter state between independent Runs, all 56 upload types and the inline extensionless standard-library response.
- [ ] Attach this version's actual checks from [TESTING_EVIDENCE.md](TESTING_EVIDENCE.md). Historical v1.7.1–v1.7.3 results do not validate v1.7.5 browser compatibility, input latency or classroom capacity.

## Retained v1.7.2 repair checks

- [ ] Preserve `.env.local`, the existing database and upload storage when replacing local source. Stop and restart both servers; `pnpm runner:dev` now verifies or installs pinned assets before building. Hard-reload client tabs.
- [ ] Apply any missing migration through 0017 using the configured local or remote migration command. Migration 0016 still supplies `playground_runs`: if missing, confirm the app and migrator target the same database rather than deleting it or manually rerunning recorded migrations.
- [ ] Visit an editor and verify no runner iframe/Python asset request occurs before Run. Test ordinary navigation and a browser back/forward-cache return after a previous run. Confirm Run activates Python and subsequent runs consume separate fresh interpreters.
- [ ] Verify the runner's `/pyodide/v314.0.5/stdlib` response uses inline disposition, unchanged pinned bytes and no redirect to a ZIP URL. Confirm the runtime requests that resource, and test the reported download-manager/browser combination separately. Extensionless delivery does not guarantee every interception setting.
- [ ] Review current executed checks and any blocked browser checks in [TESTING_EVIDENCE.md](TESTING_EVIDENCE.md). Do not treat historical startup timings/browser results as this patch's result or as the first Run's latency.

## Pre-deployment

- [ ] Review [SECURITY_AUDIT_SUMMARY.md](SECURITY_AUDIT_SUMMARY.md), [PERFORMANCE_IMPROVEMENTS.md](PERFORMANCE_IMPROVEMENTS.md), [COVERAGE_POLICY.md](COVERAGE_POLICY.md), [ACCESSIBILITY_REPORT.md](ACCESSIBILITY_REPORT.md) and this release's testing evidence. Record the reviewed commit and package hash.
- [ ] Verify earlier credential rotation/session revocation actually happened. Follow [CREDENTIAL_ROTATION.md](CREDENTIAL_ROTATION.md) for missing or emergency actions; restrict the exposed original archive. Do not assume P0/P1 code changed live secrets.
- [ ] Install Node 24 and the pnpm version pinned in `package.json#packageManager`; use `pnpm install --frozen-lockfile`. Configure `.env.local` only for local work. No secret/runtime data may enter Git or the ZIP.
- [ ] Confirm the exact `ADMIN_EMAIL`, independent recovery/rate/health/Cron secrets, optional provider configuration and monitored `PRIVACY_CONTACT_EMAIL` or existing support fallback. Never deploy local fallback flags.
- [ ] Run the full local gate sequence below and attach actual output. Resolve failures without lowering thresholds, widening exclusions or publishing fictitious route contracts.

```bash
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
pnpm test:runner:assets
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
pnpm audit:deps
pnpm sbom:generate
python3 script/install-security-tools.py
pnpm scan:secrets
pnpm release
pnpm release:check
```

- [ ] Review behavior coverage scope: 70% lines/functions/statements, 60% branches and 95% per password metric; no uncovered behavior inside the selected production globs is hidden. Browser/manual/native/hosted scopes remain distinct.
- [ ] Verify source/runner/editor integrity manifests, production and build CycloneDX inventories, high/critical advisory gates and full-history CI secret scanning. A ZIP-only scan cannot prove historical Git cleanliness.
- [ ] Run `pnpm password:probe`; validate the chosen PBKDF2 work factor in hosted Workers under expected login bursts. Set matching target/attestation values only for a runtime-proven cost. Node timings alone do not validate Workers CPU.
- [ ] Confirm application/running plan CPU, memory, invocation, D1 and R2 budgets. Inspect the actual 64 MiB uncompressed Worker upload report; `.open-next` total and emitted browser gzip totals are separate quantities. No bundle-size gate is a concurrency guarantee.
- [ ] Provision separate staging Worker, runner, D1 and R2. Confirm its database UUID and origins in `wrangler.jsonc` and `runner/wrangler.jsonc`; set exact runner parent origins. Confirm the runner has no application bindings, credentials or network access to arbitrary package sources.
- [ ] Preserve applied migrations 0001–0016. Rehearse outstanding migrations in order, including **0014_performance_indexes.sql**, **0015_summary_tables.sql**, **0016_read_budget.sql**, then **0017_quiz_xp_awards.sql**, on a production-sized synthetic copy. Measure backfill/constraint-validation time and row-read/write cost; verify foreign keys, original verified XP and summary/source consistency. Migration 0016 adds the playground counter and partial indexes; 0017 adds nullable immutable award receipts without reconstructing historical awards. Do not deploy new readers/writers before their migrations succeed. Then apply 0018–0027 in order: 0022 resets progress and 0026 irreversibly drops the resulting `backup_*` tables (export them first only if an archive is wanted); 0027 backfills `other_xp` once. See [MIGRATION_ROLLBACK.md](MIGRATION_ROLLBACK.md).
- [ ] Record consistent D1 export/Time Travel retention, previous hardened Worker version and matching R2 inventory/recovery copy. Rehearse restoring into separate restricted resources and replaying later deletion/revocation obligations.
- [ ] Keep `STORAGE_PAUSED=true` during migration/reconciliation. Existing databases require verified real R2 inventory and billing before removing the baseline gate. Confirm no external writers or unrelated applications share this bucket.

## Staging deployment

The app deploy applies pending migrations in the safe order (expand before the Worker, contract such as 0029 after it, with the dropped tables archived to `backups/` first); see [CLOUDFLARE_DEPLOYMENT.md](CLOUDFLARE_DEPLOYMENT.md). Do not run `pnpm db:migrate:d1:staging` before it while a contract migration is pending. Configure selected-environment public build values to exactly match Wrangler; these values are build inputs, not secrets.

Schedule the runner and app deployment commands below in the same change window. Protocol v3 is not compatible with a v2 app/runner pairing; hard-reload previously open client tabs after promotion. Keep both matching previous versions available for rollback.

```bash
pnpm runner:deploy:staging
pnpm deploy:cf:staging
```

- [ ] To check the Bangla note drafts (WI-8) before release, build staging with `BANGLA_DRAFTS=true pnpm deploy:cf:staging`, open the lessons that have notes and turn on "বাংলা". Never set `BANGLA_DRAFTS` for production: production shows only notes with `bn_checked: true`.
- [ ] Verify public liveness and bearer-protected readiness. Readiness reports `ok`, `degraded` or `error` and checks R2 binding presence, not actual object PUT or Google/SMS delivery. Exercise those dependencies separately.
- [ ] Complete signup/sign-in, reset consumption and replay rejection, all-device sign-out, issued quiz scoring/idempotent finalization, practice-only completion and certificate issuance/verification. Confirm a client score cannot grant XP.
- [ ] Test raw streaming upload, overlapping/truncated bodies, failed PUT, overwrite version conflict, read-only shared Python/Save copy, share revocation and authorized byte ranges/304. Apply migration 0039 before deploying. The raw endpoint supports 25 MiB per file; test a file over 10 MiB on the hosted Worker. Server Actions retain a shared 1 MiB parser ceiling including protocol overhead.
- [ ] Verify the picker and both upload paths retain all 56 operator-approved extensions, including binary documents and archives. Keep attachment-only delivery, authorization and existing quarantine decisions; this release does not add malware scanning.
- [ ] Complete legacy R2 baseline and quarantine review before reopening storage. Confirm direct public bucket access is disabled, retained bytes include pending deletion and counters survive deletion.
- [ ] Delete a synthetic learner through Account Settings: recent login and exact confirmation, stale/revoked session refusal, immediate denial of old sessions/shares, linked feedback/certificate/summary removal and durable physical-object cleanup. Verify the sole operator account cannot self-delete accidentally.
- [ ] Check real app, error, private-file, static-ASSETS and runner responses: unique propagated CSP nonce, intended framing, HSTS, editor hydration, static CORS and public/private cache separation. Do not treat `next.config.ts` as proof that native ASSETS emitted its headers.
- [ ] Verify public curriculum `latest` discovery, content hash/ETag, 304 and unknown-version behavior. Responses must contain no assessment keys, session cookies, request UUIDs or D1 bookmarks. Protected data must never enter public caches.
- [ ] Enable native D1 read replication for the existing staging DB if intended, then compare regional eligible reads with replication disabled. Test write→display barriers, cross-request bookmark isolation and primary revocation/permission checks. Record served-by-region/primary where supplied; request latency is not a replica-lag measurement.
- [ ] Verify streamed dashboard sections, current ranking beyond cache depth, live eligibility/name changes and account erasure. Compare query plans, rows read/written and latency on equivalent data; do not attribute every change to React Compiler.
- [ ] Confirm the one hourly Cron trigger: cleanup/retention/leaderboard/today, and the first run after midnight UTC finalizing yesterday through catch-up. Exercise concurrent lease contention and retry. Hourly `catchUp` processes at most two missing/stale closed days from the preceding 31 days; monitor `remaining`, and verify over-limit work returns 503 instead of a truncated success.
- [ ] Start Python in the independent origin; test prepared and unprepared Run, streamed stdout/stderr, same-run live input, explicit batch stdin, Stop, reset, disabled tracing/infinite loop and initialization failure. Confirm each independent Run consumes a fresh interpreter. Final unmount/pagehide/idle cleanup must release resources; active or waiting executions may survive a brief hidden interval within their active/wait/absolute deadlines. Test memory pressure and suspended-tab behavior on supported mobile hardware; do not claim a hard browser memory quota.
- [ ] Run axe on the actual hydrated pages, then keyboard, 200%/400% zoom, contrast, reduced-motion and NVDA/VoiceOver checks. Record residual defects and tested browsers; automated scans do not certify WCAG conformance.

## Monitoring and recovery gates

- [ ] Configure native invocation logs/traces and safe request correlation. Verify secrets, callback queries, learner code/input and raw error bodies do not appear in collected outputs. Record actual provider retention/access and private source-map handling.
- [ ] Create the external 60-second liveness monitor using [ALERTING_RULES.md](ALERTING_RULES.md) and its provider template. Resolve real approved recipients. Trigger three controlled staging failures and verify alert/recovery delivery. There is no scheduled GitHub monitor; `pnpm monitor` is a manual readiness probe.
- [ ] Create dashboards for native request/error ratios, p95/p99, Worker CPU/memory, D1 row/query/primary distribution, R2 capacity/operations, provider failures, rate denials, cleanup age/dead letters and summary catch-up. Sampled logs are not complete denominator counts.
- [ ] Record actual D1 Row Metrics for quiet, classroom and maintenance periods after migration 0016. Review [D1_READ_QUOTA_STATUS.md](D1_READ_QUOTA_STATUS.md): local query improvements are measured, but exact unread counts, rank, dismissed histories and background jobs retain variable costs. Five million free daily reads means rows scanned, not active learners or requests; do not infer hosted quota safety from the synthetic fixture.
- [ ] Assign primary/backup on-call and incident commander. Rehearse [INCIDENT_RESPONSE.md](INCIDENT_RESPONSE.md) and a compatible hardened Worker rollback; measure duration. Rehearse D1/R2 recovery separately with agreed RPO/RTO and deletion replay.
- [ ] Record provider/backup/support retention, unresolved-object handling, privacy-request owner and institutional/age review. Do not claim a verified guardian-consent workflow or school processing agreement exists merely because an account can be created.

## Hosted load acceptance

Run only against an explicitly authorized staging origin, with synthetic identities and realistic journeys. The sample below without `LOAD_SESSION_FILE` measures public reads only:

```bash
export LOAD_BASE_URL=https://YOUR-STAGING-APP
export LOAD_ALLOWED_ORIGIN=https://YOUR-STAGING-APP
pnpm test:load --users 1000 --seconds 300
```

For authenticated reads, use a restricted array of distinct synthetic session-cookie headers, one per virtual learner. Keep it out of logs/source/packages. Use `test:load:journeys` with its explicitly configured `E2E_BASE_URL`/staging origin for the real Server Action flows and shard across approved generators.

- [ ] Ramp 100→1,000→10,000 mixed learners with realistic think time, login bursts, learning submits, concurrent uploads/saves and browser runner starts. Public read-only throughput does not establish authenticated or device-side capacity.
- [ ] Record p50/p95/p99, failure rates, D1 queues/cost, Worker CPU/memory, R2 operation/byte budgets, admission denials and regional/browser behavior. Starting dynamic-read acceptance is p95≤2 seconds and failures<1%; auth/upload/classroom-specific budgets need explicit targets.
- [ ] Exercise school NAT and distributed abuse without disabling per-account/global limits. Confirm edge WAF/bot protections reduce high-cardinality abuse before it incurs D1 work.
- [ ] Rehearse failure recovery under load, verify queue convergence and record the highest *measured* sustainable workload. Do not mark the 10,000-user gate complete from local tests or a smaller hosted run.

## Production rollout and first 24 hours

- [ ] Repeat environment-specific credentials, hosted password validation, backups, migrations, runner deployment, storage baseline and replication decisions for production. Use reviewed origins/bindings and a matching client/server action build.
- [ ] Let `pnpm deploy:cf` apply outstanding production migrations (do not pre-apply a contract migration such as 0029 with `pnpm db:migrate:d1`), and move the archive it writes to `backups/` into access-controlled storage. Deploy the matching runner with `pnpm runner:deploy`, then the app with `pnpm deploy:cf` in the same change window, and hard-reload existing clients. Verify both use protocol v3. The deploy script's local checks are a subset of the complete acceptance above; attach the reviewed CI evidence separately.
- [ ] Observe errors, latency, CPU, authentication, quota denial, cleanup and summary backlog continuously for at least 15 minutes before increasing traffic, then through the first school-session peak and first 24 hours.
- [ ] Verify a synthetic critical journey after each traffic step, including private headers, certificate verification and immediate share/session revocation. Inspect overnight daily stats and catch-up, feedback retention and physical deletion results.
- [ ] Confirm real monitor ownership, alert delivery and provider log/backup retention. Keep a compatible hardened Worker and matching runner ready. Never roll back to the vulnerable audited release.
- [ ] Record deployed Worker/runner versions, migration ledger, manifest/SBOM hashes, benchmark/test evidence and remaining operational actions. Only completed measured gates justify a launch decision.
- [ ] After the release carrying the 2026-09-24 audit's F003 fix, run the read-only certificate review in `docs/audit/production-readiness-audit-2026-09-24.md` ("Operator follow-up: certificate review"). Record the outcome; any revocation is a separate, per-certificate decision.

## Retained upload-format policy checks, 2026-09-08

- [ ] Apply the complete changed files from the upload-format patch or use the updated repository. Preserve local environment and runtime data.
- [ ] Review `UPLOAD_FORMATS_UPDATE.md`: all 56 requested types remain enabled for new uploads. The upload policy itself adds no migration or secret; the current release still requires migration 0017 for quiz award receipts.
- [ ] Follow the current app/runner restart or deployment sequence above. The retained upload policy does not require a Python engine change.
- [ ] Upload and download a binary document/image/archive using Drive; verify the bytes and expected sharing access. Existing quarantine flags still require individual review.
