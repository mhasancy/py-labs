# PyLabs Production Readiness Audit

**Report date:** 2026-10-16
**Audited revision:** branch `feat/catppuccin-theme`, HEAD `8142eda`, working tree carrying uncommitted v1.9.x work
**Audit target document:** `docs/SYSTEM_DESIGN.md` (v1.9.0), cross-checked against code, migrations, tests, CI and operational runbooks
**Prior baseline:** `docs/audit/production-readiness-audit-2026-09-24.md` (F001–F023); this report supersedes it as the current assessment and does not re-open findings already remediated and covered by regression tests.

---

## 0. Phase 0 — Discovery inventory

### 0.1 What was examined

| Area | Artifacts read |
|---|---|
| Design/spec | `docs/SYSTEM_DESIGN.md`, `docs/ARCHITECTURE.md`, `docs/DESIGN_SYSTEM.md`, `docs/decision-log.md`, prior audit `docs/audit/production-readiness-audit-2026-09-24.md`, `README.md`, `MANIFEST.md` |
| Runtime/config | `package.json`, `wrangler.jsonc`, `next.config.ts`, `src/middleware.ts`, `src/lib/security-headers.ts`, `cloudflare-env.d.ts`, `tsconfig.worker.json` |
| Data layer | `src/db/client.ts`, `src/db/database-session.ts`, `src/db/schema.ts`, `src/db/queries/*` (users, auth, learning, files, certificates, notifications, analytics, admin), all 28 files in `migrations/` and 5 files in `migrations/rollback/` |
| XP | `migrations/0011`, `0017`, `0018`, `0019`, `0024`, `0027`, `0028`; `src/lib/xp/contracts.ts`, `src/lib/xp/service.ts`, `src/app/actions/learn.ts` |
| Auth/recovery | `src/lib/auth-security.ts`, `src/db/queries/auth.ts`, `src/app/actions/auth.ts` (incl. security questions, OTP, admin recovery), `src/lib/roles.ts` |
| Assessment | `src/actions/quiz-submit.ts`, `src/actions/quiz-issue.ts`, issued-attempt queries, `tests/assessment-security.test.ts` |
| Runner | `runner/src/{protocol,frame,runtime,output-buffer,worker}.ts`, `runner/public/*`, `runner/script/build.mjs`, `runner/script/install-assets.mjs`, runner CSP in `runner/src/worker.ts` |
| Storage | `src/lib/storage-accounting.ts`, `src/jobs/orphan-cleanup.ts`, `migrations/0010_storage_accounting.sql`, `docs/STORAGE_AND_R2.md`, `docs/IMPLEMENTATION_STORAGE.md` |
| Jobs | `src/app/api/internal/maintenance/route.ts`, `src/jobs/update-summaries.ts`, `privacy-retention.ts`, `orphan-cleanup.ts` |
| Observability | `src/lib/observability.ts`, `src/lib/logging.ts`, `src/lib/api-context.ts`, `docs/OBSERVABILITY_RUNBOOK.md`, `docs/ALERTING_RULES.md` |
| Ops/DR | `script/deploy.mjs`, `script/deploy-preflight.mjs`, `script/monitor.mjs`, `.github/workflows/{ci,monitor}.yml`, `docs/DEPLOYMENT_CHECKLIST.md`, `docs/MIGRATION_RUNBOOK.md`, `docs/MIGRATION_ROLLBACK.md`, `docs/INCIDENT_RESPONSE.md`, `docs/CREDENTIAL_ROTATION.md` |
| Capacity | `docs/D1_READ_QUOTA_STATUS.md`, `docs/DATABASE_PERFORMANCE.md`, `docs/PERFORMANCE_IMPROVEMENTS.md`, `docs/evidence/d1-row-reads.json`, `docs/evidence/database-benchmark.json` |
| A11y/UI | `src/app/globals.css` (all tokens, both themes), `tests/accessibility-tokens.test.ts`, `tests/theme-tokens.test.ts`, `docs/ACCESSIBILITY_REPORT.md`, and the specific components cited in A11Y-001 |
| Verification surface | Full `package.json` script list, `tests/` tree (≈116 Vitest files), `tests/runner/*` Playwright specs, `tests/e2e/*`, `docs/TESTING_EVIDENCE.md`, `docs/COVERAGE_POLICY.md` |

### 0.2 Method

Every design-document claim was treated as unproven until traced to code, SQL, tests or CI configuration. Contrast ratios were computed from the token values in `src/app/globals.css` using the WCAG relative-luminance formula. Row-cost claims were checked against the recorded benchmark artifacts rather than restated from prose. Documentation statements that have no implementation counterpart are reported as findings, not as risk acceptance.

Confidence values: **CONFIRMED** (directly read in code/config/measurement), **LIKELY** (strong inference, one link unverified), **DOCUMENTATION GAP** (implementation sound, text wrong or absent), **NOT AN ISSUE** (checked, holds).

### 0.3 Limitations

- No hosted Cloudflare account access in this session: Row Metrics, Time Travel retention, R2 billing inventory, real Worker CPU and replica behaviour remain operator-measured gates (PERF-001, OPS-002).
- No browser/a11y/runner suites were executed by this session; contrast was measured statically from source values. Executed results cited below come from `docs/TESTING_EVIDENCE.md` with their original scope, not as this session's results.
- The working tree contains ~262 uncommitted entries at HEAD `8142eda`; this audit made no changes to any existing file. `docs/SYSTEM_DESIGN.md` is currently **untracked** (`??` in `git status`).

---

## 1. Executive summary

The application core is in materially better shape than the v1.7 baseline. The P0/P1 security work, the P2 database refactor and the v1.9 hardening are real and test-enforced: a single DB driver boundary with an enforced query-authority test, policy-enforced atomic quiz finalization, a crash-safe R2 reservation lifecycle, fail-closed runner isolation with 60+ focused tests, allowlist-only logging, and a CI pipeline that runs the full Vitest suite with coverage thresholds, security and integration suites, bundle verification and a real Worker smoke test. The XP model is internally consistent once the ledger is read end-to-end (Section 5).

The remaining risks are concentrated in four places:

1. **Unmeasured hosted capacity and cost.** All capacity numbers are local and honestly labelled as such. The exact unread-notification count is the dominant known read risk (9,002 rows in the 15,000-notification fixture). The 10,000-learner gate is explicitly open in `docs/DEPLOYMENT_CHECKLIST.md` and nothing in the repository closes it.
2. **Operational documentation that can cause a bad deploy.** `docs/DEPLOYMENT_CHECKLIST.md:5` instructs applying migrations "through 0027 before starting the current app", but the committed migration `0028_lesson_timer_off.sql` is required by current code paths. `docs/SYSTEM_DESIGN.md` carries several stale statements (migration range, XP formula, sessions PK, certificate revocation, rollback list, placeholder-email example) including the audit-target contradiction between lines 16 and 179/199.
3. **Two authority inconsistencies.** The lesson-timer admin actions (`setLessonTimer`, `setLessonTimers`) are the only XP-affecting admin mutations without `requireRecentAuthentication()`, and they are absent from the regression list that enforces the rule. Security-question recovery can change a password with answers alone (no email/phone factor) — heavily rate-limited and lockout-protected, but never formally accepted as a risk in the decision log.
4. **Specific, measurable contrast failures.** Three confirmed usages render normal-size white text on `--success`/`--warning` fills at 3.19:1–3.77:1 against a 4.5:1 requirement (`enriched-lesson-view.tsx:1362/1383`, `force-name-change-banner.tsx:58`, `admin-edit-name-modal.tsx:269`). The token-level test currently only enforces the 3:1 non-text bar, so it does not catch them.

### Verdict: **CONDITIONAL GO**

The code is not the blocker; the unexecuted/undocumented gates and the small set of concrete inconsistencies are. Conditions are the six P0 items in Section 7. Not a NO-GO because each condition has a small, localized remediation already sized; not a clean GO because "production-ready" cannot be asserted while capacity, load, backup/restore and assistive-technology evidence are absent and while the deployment checklist names the wrong schema target.

### 1.1 Finding summary

| ID | Severity | Confidence | Area | One-line summary |
|---|---|---|---|---|
| SEC-001 | Medium | CONFIRMED | Admin authority | `setLessonTimer`/`setLessonTimers` skip `requireRecentAuthentication()`; absent from the enforcing test list |
| SEC-002 | High (operator decision) | CONFIRMED | Account recovery | Security-question answers alone can change the password; controls strong, risk never accepted in the decision log |
| SEC-003 | Low | CONFIRMED | Certificates | `certificate_issuance.revoked` is read but nothing can set it; no revocation path |
| DATA-001 | Medium | CONFIRMED | Database growth | `storage_reservations` rows are never pruned; statuses accumulate forever |
| OPS-001 | Medium | CONFIRMED | Deployment | Checklist says apply "through 0027"; committed `0028` is required by current code |
| OPS-002 | Medium | CONFIRMED | DR | RPO ≤15 min / RTO ≤60 min are proposals; rehearsal is an open operator gate and absent from the design doc |
| OPS-003 | Low–Medium | CONFIRMED | CI | a11y, runner-input, runner-assets, visual, SBOM and bundle-analysis gates are not automated |
| OPS-004 | Medium | CONFIRMED | Release hygiene | `docs/SYSTEM_DESIGN.md` untracked; ~262 dirty entries incl. scratch `script/.tmp-*.mjs` |
| PERF-001 | High (launch gate) | CONFIRMED | Capacity | No hosted latency/load/cost evidence; exact unread badge is the known dominant read cost |
| A11Y-001 | Medium | CONFIRMED | Accessibility | White on `--success`/`--warning`/`--info` fills below 4.5:1 at three usages; token test only enforces 3:1 |
| RUN-001 | Low | CONFIRMED | Runner ops | App/runner protocol-v3 mismatch fails closed but hard: split deploys break all Runs until both match |
| DOC-001 | Medium | CONFIRMED | Documentation | Six concrete stale statements in `docs/SYSTEM_DESIGN.md` incl. the line 16 vs 179/199 migration contradiction |

---

## 2. What was verified as sound

These were actively tested against code and are **NOT AN ISSUE**; they are recorded so the operator does not re-litigate them, and so the P0 list stays small.

| Claim | Verification |
|---|---|
| One DB driver boundary; no runtime DDL | `src/db/client.ts` is the only place that touches drivers; all 28 migrations are static SQL; `tests/db/queries/architecture.test.ts` enforces domain ownership (auth, sessions, users, files, certificates, notifications stay on primary helpers) |
| D1 has no interactive transaction; atomicity via batch/UPSERT/conditional writes | `runAtomic()`, `rawBatch()` (≤100 statements, ≤100 bound params each, `toSql` budget), conditional-SQL finalization verified in quiz finalization and storage reservation triggers |
| Quiz finalization is server-owned, one-time, atomic; client scores cannot enter verified aggregates | Issued-assessment ownership/expiry checks; `verified=1` + immutable `xp_earned` written in the finalizing statement; `tests/assessment-security.test.ts`; practice rows immutable via trigger |
| Historical NULL `xp_earned` is never reconstructed | Code paths return stored receipts; no backfill invents awards (Sections 5) |
| R2 reservation lifecycle is crash-safe at each point (RESERVED → PUT → COMMITTED → CLEANUP_PENDING → DELETED) | Trigger-created `storage_objects`/queue rows at reservation; `complete` trigger inserts the file row and removes the queue row; any failure path sets `cleanup`; `deleteFileWithReconciliation` never reports false success; bounded cleanup leases (`lease_until`/`lease_token`), dead-letter after 8 retries; `tests/storage-accounting.integration.test.ts` |
| Storage caps are reserved atomically before PUT; PUT consumption is never erased | Migration 0010 quota triggers include reservations, old versions and undelivered cleanup objects; per-file 10 MiB, per-user 100 MiB, global 9.8 GB |
| Auth: exact-`ADMIN_EMAIL`-only admin; sessions store digests only; channel changes revoke competing bearers | `src/lib/roles.ts`; `sessions` schema stores token digest; password/OTP/admin-grant resets revoke other sessions in the same statement set |
| Recovery rails | Two distinct hashed answers checked inside one conditional UPDATE with password-hash CAS; 5-attempt threshold; 15-min base doubling lock capped at 30 days; operator account cannot enrol (`auth.ts:510`) and cannot reset (`auth.ts:821`); lockout covered by `tests/db/queries/auth.test.ts:33-47` and `tests/account-recovery-queries.test.ts:99-102` |
| Rate limiting before expensive work; CF-Connecting-IP only | Distributed budgets in `auth`, SMS, feedback, telemetry, learning writes; no client-forwarded-IP trust |
| Observability redaction | Allowlist-only fields; URL query/`@?&#=`/bearer stripping; SQL text and messages never logged; `errorCode()` fixed classes; constant-time `matchesSecret()` |
| CSP and headers | Per-response 24-byte nonce with `strict-dynamic`; `default-src 'self'`; `frame-src` runner + Turnstile; `worker-src 'none'` in app; `frame-ancestors 'self'` (+ explicit public-embed origins on three public routes); HSTS/COOP/Referrer-Policy/Permissions-Policy; no production `unsafe-eval`/`unsafe-inline` scripts |
| D1 read-replica routing | Only display analytics use replicas; request-scoped sessions/bookmarks via AsyncLocalStorage; `first-primary`/`first-unconstrained` rejected as inbound hints; committed primary write invalidates the read cursor and a retained builder cannot bypass it |
| Runner isolation contract | Two-origin split; sandboxed iframe; identity checks on origin/source/protocol/session/token/run/prompt; bounded bytes and message counts; one interpreter per program; prewarm only behind a mounted editor lease; Stop/pagehide teardown; 5 s active budget, 120 s input wait, 300 s absolute lifetime enforced on both parent and frame |
| Jobs and leases | Bounded summary leases; `catchUp.remaining`; over-limit fails closed; dead-letter and bounded retry; cron secret; per-step error attribution |
| CI core gates | `cf:types:check`, `typecheck`, `lint --max-warnings=0`, `test:coverage:check`, `test:security`, `test:integration`, `verify`, `docs:validate`, `audit:deps`, `build:cf`, `verify:bundle`, `test:worker` on every PR and push to `main`; PR e2e (`test:e2e:critical`); secrets job fails closed on the current tree |
| Focus indicators | The unlayered `:focus-visible { outline: 2px solid var(--primary); outline-offset: 2px }` rule (globals.css:348-350, 1472-1480) outranks `outline-none` utilities and measures 5.63–6.17:1 — SC 1.4.11 satisfied; the earlier briefing's "focus ring ~1.2:1" concern is **NOT AN ISSUE** |
| XP double-award concern | Resolved: see Section 5; `lesson_timer` is a legacy source name for the once-per-lesson completion award, not the study timer |

---

## 3. Threat model

### 3.1 Assets

Learner accounts and sessions; assessment integrity (questions, keys, scores, XP, certificates); private files in R2; administrator authority; platform availability and D1/R2 cost budgets; personal data (phone, feedback, activity).

### 3.2 Adversaries and abuse paths

| Adversary | Capability | Primary controls (verified) | Residual |
|---|---|---|---|
| Anonymous internet | Bot/signup flood, credential stuffing, OTP abuse | Turnstile, per-IP/purpose distributed budgets, PBKDF2 (600 k target), generic auth errors, no client-IP trust | Edge WAF/bot rules remain an operator obligation |
| Malicious learner | Tamper quiz submissions, forge scores, run hostile Python, probe IDOR | Server-issued assessments with ownership/expiry; atomic one-time finalization; sandboxed runner on a separate origin with no app credentials or DOM; IDOR-safe conditional queries; learner code never executes in the app origin | Memory exhaustion unmeasurable per-process (documented); SEC-002 recovery path |
| Malicious upload | Polyglot/executable files, quota exhaustion | 56-extension allowlist, executable-prefix rejection, binary streaming, attachment-only delivery, nosniff, quarantine flags, atomic reservations | No malware scanning (explicitly documented) |
| Insider/borrowed admin session | Destructive mutations from a stale session | `requireAdmin()` + `requireRecentAuthentication()` on 13 admin writes + file/notification/feedback actions | SEC-001: the two lesson-timer actions omit the recent-auth gate |
| XSS/supply chain | Injected script, compromised dependency | Nonce CSP without unsafe-inline scripts, `worker-src 'none'`, pinned SHA actions, lockfile, dependency audit, weekly history secret scan | Third-party vendored CodeMirror/Pyodide integrity manifests (verified, hash-checked) |
| Operational error | Wrong migration target, unrehearsed restore, secret leak into logs | Deploy preflight (env/vars match, resource separation, no local fallback, secret-in-vars refusal), migration-state refusal, redaction, runbooks | OPS-001 (stale schema target), OPS-002 (unrehearsed DR) |
| Resource exhaustor (own learner, cheap) | Exhaust D1 free read/write allowance, run costly unread-badge calls | Summary tables, partial indexes, cached counters, admission budgets | PERF-001: exact unread count and enrolled-population rank scale with history; no hosted measurement yet |

### 3.3 Trust boundaries

1. Browser ↔ App origin: all authorization decided on the primary DB; client input is data, never authority.
2. App origin ↔ Runner origin: no shared code, credentials, cookies or bindings; only bounded `postMessage` carrying code/stdin/run identity.
3. App ↔ D1/R2: bindings fail closed when missing; local database/storage fallbacks are test-only.
4. Server ↔ provider logs: allowlisted fields only; providers' own retention/access is operator-verified.
5. Browser ↔ already-issued content: certificate verification via public page with minimal fields; question keys never in client props.

---

## 4. Findings

### 4.1 Security and authority

#### SEC-001 — Lesson-timer admin actions skip the recent-authentication gate (Medium, CONFIRMED)

- **Evidence:** `src/app/actions/admin.ts:538-554` (`setLessonTimer`) and `:557-575` (`setLessonTimers`) call `requireAdmin()` + `adminBudget()` but not `requireRecentAuthentication()`. Every other destructive admin write does: the enforcement list `tests/recent-auth.test.ts:14-28` contains 13 names and the test asserts each body literally contains `await requireRecentAuthentication();` — both timer actions are absent from that list.
- **Impact:** An administrator session older than the recent-auth window (still valid but past the step-up check) can enable/disable study timers for any learner. This changes lesson-completion gating and lesson XP eligibility, and the bulk form toggles up to 1,000 lessons in one call. The action is audit-logged (`logActivity`), so abuse is detectable after the fact; the gate inconsistency is the defect, not the absence of authorization.
- **Fix:** Add `await requireRecentAuthentication();` after `requireAdmin()` in both functions, and add `"setLessonTimer"`, `"setLessonTimers"` to `adminWrites` in `tests/recent-auth.test.ts`. Confirm the admin timers page still renders for a fresh session and returns the re-authentication prompt for a stale one.
- **Validation:** `pnpm test` (recent-auth suite), manual browse of `/admin/users/[id]/timers` with a deliberately aged session.
- **Effort:** S (≈30 min including the test list).

#### SEC-002 — Security-question answers alone can change the password (High attention; controls verified; CONFIRMED)

- **Answer to the standing question ("can they reset a password alone?"):** Yes. `confirmSecurityRecovery` → `resetPasswordWithQuestions` (`src/lib/auth-security.ts:47-53`) performs a single conditional `UPDATE users SET password_hash = ?` gated only by: two distinct answer hashes (`EXISTS` per question), `active = 1`, `password_hash = previousHash` (CAS against concurrent change), and the absence of an active lockout.
- **Controls that are in place (verified):** answers are hashed and never logged; failures accumulate past a 5-attempt threshold with each further wrong pair doubling the lock — 15-minute base, capped at 30 days (`src/db/queries/auth.ts:149-151,168-179`); the lock is checked inside the same statement; the operator account cannot enrol questions (`src/app/actions/auth.ts:510`) and is rejected on the reset path (`:821`); request budgets apply before expensive work. Lockout and threshold behaviour is covered by `tests/db/queries/auth.test.ts:33-47` and `tests/account-recovery-queries.test.ts:99-102`.
- **Gap:** nothing in `docs/decision-log.md` (D-01…D-18) records this as an accepted policy. For a learner account whose two answers are low-entropy (common for a school-age audience), answers alone are a takeover path to XP history, Drive files and linked OAuth visibility. Learner accounts cannot reach admin authority, which bounds the blast radius.
- **Fix (choose one, then record it):** (a) accept the policy in the decision log with the lockout rationale and add answer-guidance copy ("answers are a password-equivalent secret"); or (b) add a step-up requirement (verified phone OTP or admin grant) before questions can reset. Option (a) is sufficient if the operator judges the audience's answers strong; option (b) is the hardening path.
- **Validation:** existing suites re-run; if (b), new tests for the step-up ordering and lockout preservation.
- **Effort:** S (accept + document) / M (step-up flow).

#### SEC-003 — Certificate revocation has no implementation path (Low, CONFIRMED)

- **Evidence:** `src/db/schema.ts:533` defines `revoked`; `src/db/queries/certificates.ts:38` and the public lookup honour it; grep across `src/` finds no writer — no admin action, job or migration sets the flag. `docs/SYSTEM_DESIGN.md:157` lists the table without any revocation semantics; the prior audit's F003 already defined the read-only review query for pre-hardening certificates.
- **Impact:** A wrongly issued certificate (identity error, later misconduct, qualifying attempt invalidated) cannot be revoked through the product; an operator would need a hand-written SQL update, risking unlogged, unreviewed changes to a trust artifact. Integrity exposure is low (issuance itself is correct), but there is no controlled response.
- **Fix:** Add an admin action `revokeCertificate(id, reason)` behind `requireAdmin()` + `requireRecentAuthentication()` + `adminBudget`, writing `revoked = 1` with a `logActivity` entry, or — minimum — a documented runbook SQL statement with review requirements. Extend `tests/recent-auth.test.ts` if the action is added.
- **Validation:** `pnpm test`, `pnpm test:integration` (certificate queries), manual verification that `/certificate/verify/[id]` flips to revoked.
- **Effort:** S–M.

### 4.2 Data and consistency

#### DATA-001 — `storage_reservations` is never pruned (Medium, CONFIRMED)

- **Evidence:** Migration `0010_storage_accounting.sql` inserts one reservation row per upload admission; application erasure only redacts `name`/foreign key fields. No code, job, or later migration deletes or expires rows (grep across `src/`, `script/`, `migrations/` finds no `DELETE FROM storage_reservations`). The only consumer is `docs/IMPLEMENTATION_STORAGE.md:44` (inspection). Statuses `reserved`, `complete`, `cleanup` persist forever.
- **Impact:** Unbounded primary-table growth at the same rate as uploads (admission + overwrite versions). Each row is small, but D1 cost is rows scanned/written and storage is billed; the table is also the audit surface for storage accounting, so growth eventually degrades that review. Correctness is unaffected — quota maths reads current reservations, and completed rows no longer participate — so this is a cost/scale defect, not a data-integrity one.
- **Fix:** A bounded retention step in the existing maintenance route (or `orphan-cleanup` job): delete `status='complete'` reservations older than a documented window (e.g., 90 days) in batches, never touching `reserved` (live) or `cleanup` (awaiting reconciliation) rows, preserving per-user accounting totals. Add a partial index if the delete's scan cost warrants a migration (e.g., `0029`); do not modify 0010–0028.
- **Validation:** new integration test proving aged `complete` rows are pruned while `reserved`/`cleanup` survive and quota totals are unchanged; `pnpm test:integration`; `pnpm benchmark:d1:reads` for the delete cost.
- **Effort:** S–M.

### 4.3 Operations, release and disaster recovery

#### OPS-001 — Deployment checklist names the wrong migration target (Medium, CONFIRMED)

- **Evidence:** `docs/DEPLOYMENT_CHECKLIST.md:5`: "Apply **migrations through 0027 before starting the current app**." `migrations/0028_lesson_timer_off.sql` is committed (`05940c4`) and current code reads/writes `user_lesson_timer_off` across many paths (`src/db/queries/learning.ts:306-338`, module/practice pages, `quiz-submit.ts:9,24`) — the app cannot function correctly against a schema without 0028. `MANIFEST.md:9` repeats "through 0027". `docs/SYSTEM_DESIGN.md:16` also says "through 0027" while its own table lists 0028 at line 199.
- **Impact:** An operator following the checklist applies one migration too few, then deploys code that queries a missing table — a partial outage affecting all lessons/modules/practice until the migration is applied. The deploy script refuses unapplied migrations (`script/deploy.mjs`), which is the backstop that turns this from silent corruption into a blocked deploy; the doc must still be fixed so the block is understood rather than fought.
- **Fix:** Update the three documents to "through 0028" (and record 0028's purpose in the SYSTEM_DESIGN table, which is currently blank). Add a doc test if practical: the migration-count sentence and `migrations/` listing must agree.
- **Validation:** `pnpm docs:validate`; manual re-read; `pnpm deploy:cf` preflight on staging.
- **Effort:** S.

#### OPS-002 — Recovery objectives are proposals, not rehearsed commitments (Medium, CONFIRMED)

- **Evidence:** `docs/MIGRATION_RUNBOOK.md:71-72` labels RPO ≤15 min and RTO ≤60 min "Proposed … record the measured restore/inventory duration and adjust the commitment before launch"; `docs/MIGRATION_ROLLBACK.md:62` and `docs/DEPLOYMENT_CHECKLIST.md:151` require a rehearsal. `docs/SYSTEM_DESIGN.md` does not state any recovery objective at all.
- **Impact:** Disaster recovery is documented but unproven; Time Travel retention and R2 recoverability are account-dependent and unverified. Without a rehearsal, the first real restore is the test.
- **Fix:** Execute the rehearsal on staging-scale data: D1 Time Travel/export restore into new resources, R2 inventory recovery, deletion-replay, then record measured restore duration and promote the objectives into `docs/SYSTEM_DESIGN.md` (or an OPERATIONS section) with the exact evidence link. Keep the checklist gate until done.
- **Validation:** recorded drill results in `docs/TESTING_EVIDENCE.md` (executed results only), updated objectives.
- **Effort:** M–L (operator time, no code).

#### OPS-003 — Browser, runner and SBOM gates are not automated (Low–Medium, CONFIRMED)

- **Evidence:** `.github/workflows/ci.yml` runs the `verify` job (types, lint, coverage, security, integration, readiness verify, docs, deps audit, bundle build/verify, Worker smoke) plus PR-only `e2e` and the `secrets` job. Not in any workflow: `test:a11y`, `test:runner` (isolation/performance specs), `test:runner:assets`, `test:runner:input`, `test:visual`, `sbom:generate`/`sbom:validate`, `analyze:bundle`. The weekly history secret scan is `continue-on-error` with a documented reason (49 recorded historical findings pending operator triage) — acceptable, but the triage itself is open debt.
- **Impact:** Regressions in accessibility, runner input/JSPI behaviour, visual layout and recorded library inventory would not be caught by CI; `docs/TESTING_EVIDENCE.md` shows these suites have been run manually in recent sessions, so the risk is drift between releases, not present-day breakage.
- **Fix:** Add a scheduled (nightly) workflow running the browser-dependent suites and SBOM generation/validation on the default branch, uploading artifacts, with the same pinned-SHA hygiene. Keep PR CI as-is. Note the packaging scripts (`pnpm release`, `sbom:generate`, `scan-secrets.py`) require bash/python and do not run on this Windows workstation without WSL/Git Bash.
- **Validation:** green scheduled run; SBOM diff review.
- **Effort:** M.

#### OPS-004 — Release hygiene: audit-target doc untracked, large dirty tree (Medium, CONFIRMED)

- **Evidence:** `git status` at HEAD `8142eda`: `docs/SYSTEM_DESIGN.md` is untracked (`??`); ~262 dirty/untracked entries including `script/.tmp-*.mjs`, `script/repair-ladder-content.mjs`, modified `docs/DESIGN_SYSTEM.md`, `docs/AGENT_LOG.md`, `script/apply-ladder-learning.ts`. (Pre-existing state; this audit changed nothing.)
- **Impact:** A release packaged from this tree either ships unreviewed scratch files or omits the design document that reviewers and operators depend on. The repository's own release rules (`AGENTS.md`: complete changed files, no build state) make the current state unsafe to package as-is.
- **Fix:** Before the release branch: commit `SYSTEM_DESIGN.md` with the DOC-001 corrections, delete or move `script/.tmp-*.mjs` scratch files out of the tree, review the remaining modifications, and append the required `docs/AGENT_LOG.md` entry for the release session. Run `pnpm release` only after `git status` is intentional.
- **Validation:** `git status --porcelain` reviewed line by line; `pnpm release` + `pnpm release:check` (bash) inspecting the actual ZIP contents.
- **Effort:** S–M.

### 4.4 Performance and capacity

#### PERF-001 — No hosted capacity, latency or cost evidence; the unread badge is the known dominant read (High as a launch gate; CONFIRMED as a gap)

- **Evidence:** `docs/D1_READ_QUOTA_STATUS.md` (v1.7.1 snapshot, explicitly labelled historical) records the exact unread count at **9,002 rows** in the 15,000-notification fixture — "556 badge queries alone exceed five million rows"; the same document states plainly there is no defensible free-tier 10,000-user claim. `docs/DATABASE_PERFORMANCE.md:49` records local warm-cache microbenchmarks (10,000 users / 500,000 attempts) and explicitly disclaims hosted latency, Worker capacity and concurrency. `docs/DEPLOYMENT_CHECKLIST.md:154-169` defines the hosted ramp (100→1,000→10,000 with `pnpm test:load` / `pnpm test:load:journeys`), p95 ≤2 s dynamic-read acceptance, and forbids marking the 10,000 gate from smaller runs. No hosted results exist in `docs/TESTING_EVIDENCE.md`.
- **Impact:** The single largest production risk is a free/paid D1 allowance exhaustion or quota failure under real traffic whose shape is unmeasured; the second is a latency surprise at the documented concurrency targets. All local query-shape work (15-row leaderboard reads, partial indexes, cached counters) is real and reproducible — the gap is purely hosted evidence.
- **Fix (operator-led, in order):** (1) capture actual Row Metrics for quiet/classroom/maintenance windows after the 0018–0028 migrations; (2) rehearse the hosted load ramp on staging with the documented synthetic session cookies, recording p50/p95/p99, failures, D1 queues, Worker CPU/memory and R2 operations; (3) if the unread badge or full-population rank dominates, schedule the bounded-counter design work (P3) before launch. Do not weaken exact unread semantics to flatter the numbers.
- **Validation:** recorded hosted metrics and load-report artifacts linked from `docs/TESTING_EVIDENCE.md`; capacity claims only from those figures.
- **Effort:** L (operator + potential P3 engineering).

### 4.5 Accessibility

#### A11Y-001 — Normal-size white text on `--success`/`--warning` fills is below 4.5:1 (Medium, CONFIRMED)

- **Measurements (WCAG relative luminance from `src/app/globals.css` token values):** white-on-`--success-fill` **3.77:1** (required ≥4.5:1 for normal text); white-on-`--warning-fill` **3.19:1**; white-on-`--info-fill` **4.10:1**. Danger (4.70), primary (6.17) and highlight (5.70) pass. `--on-solid` is a single `#ffffff` shared by every family.
- **Confirmed usages (normal text size):**
  - `src/components/enriched-lesson-view.tsx:1362` (badge styling) with `text-xs` at `:1383` — `bg-success text-success-foreground` at 3.77:1;
  - `src/components/force-name-change-banner.tsx:58` — `bg-warning … text-2xs` at 3.19:1;
  - `src/components/admin-edit-name-modal.tsx:269` — `Button size="sm"` with `bg-warning text-warning-foreground` at 3.19:1.
- **Why tests miss it:** `tests/accessibility-tokens.test.ts:35-39` asserts only the 3:1 non-text/component bar for solid fills. The design system's own rule (`docs/DESIGN_SYSTEM.md`) permits `text-X-foreground` on `bg-X`, and the test encodes the weaker expectation.
- **Fix (design-system change, needs owner approval per the token rules):** introduce per-family on-solid text tokens (e.g. dark text for light-theme success/warning/info fills) or darken the light-theme fills until white reaches ≥4.5:1; mirror in `.dark`; update the three usages; and raise `tests/accessibility-tokens.test.ts` so any normal-size `bg-X text-X-foreground` pairing must reach 4.5:1, with large-text exceptions (≥24 px, or ≥18.66 px bold) explicitly allowlisted. Colour values change only in `globals.css`, in both `:root` and `.dark`, as new named tokens — never inline.
- **Validation:** updated token test passes; `pnpm test` (`theme-tokens` + `accessibility-tokens`); `pnpm test:a11y` axe run on the three affected surfaces; manual contrast re-measurement.
- **Effort:** M.

**A11Y-002 (NOT AN ISSUE):** the reported ~1.2:1 focus ring does not exist. The unlayered `:focus-visible { outline: 2px solid var(--primary) }` rule at `globals.css:348-350` and `:1472-1480` beats `outline-none` utilities and measures 5.63–6.17:1 — comfortably above SC 1.4.11. No change needed.

### 4.6 Python runner

#### RUN-001 — Protocol-v3 coupling is fail-closed but availability-brittle across deploys (Low, CONFIRMED)

- **Evidence:** `runner/public/protocol.mjs:2` / `runner/src/protocol.ts:2` define `PROTOCOL = "pylabs-python-v3"`; `runner/src/frame.ts:123` rejects any message whose `protocol` does not match. `docs/IMPLEMENTATION_RUNNER.md:59` and `docs/DEPLOYMENT_CHECKLIST.md:174` require same-window deployment and hard reload because v2/v3 pairings are incompatible; there is no negotiation or version-tolerant path by design.
- **Impact:** A split deployment or un-reloaded client fails every Run (fail-closed, not unsafe). Learners see the actionable configuration/startup error and can retry manually; no automatic retry storm (tested).
- **Fix:** No code change recommended (fail-closed is the correct security default). Retain the deploy-window requirement; consider surfacing the protocol version in the runner's startup error text and in `pnpm monitor` output so a mismatch is diagnosable in one step.
- **Validation:** existing runner tests; staging deploy of an intentionally mismatched pair confirming the failure mode and recovery after reload.
- **Effort:** S.

#### 4.6.1 Malicious/hostile-program test inventory (what exists)

| Hostile behaviour | Test |
|---|---|
| Infinite/nonresponding loop with tracing disabled; app stays responsive | `tests/runner/isolation.spec.ts:107`; `tests/python-isolation.test.ts:178` |
| Forged "waiting" without an answerable liveness challenge | `tests/runner-frame.test.ts:148` |
| Replayed/duplicate/out-of-sequence input events; stale realm messages | `tests/runner-frame.test.ts:91,177`; `tests/python-isolation.test.ts:107,287,455` |
| Cumulative CPU hiding behind repeated input waits; absolute lifetime cap | `tests/runner-frame.test.ts:111,134`; `tests/python-isolation.test.ts:489,520` |
| Output floods, byte-count lies, message-count floods, split code points | `tests/runner-output.test.ts:50,79`; `tests/python-isolation.test.ts:156,169` |
| State persistence across Runs (`Stop` then re-run; filesystem/builtins) | `tests/runner/isolation.spec.ts:62,117` |
| DOM access, credentialed/network fetch to the app origin; nested workers; arbitrary paths/query channels | `tests/runner/isolation.spec.ts:98`; `tests/python-isolation.test.ts:553`; `tests/runner-assets.test.ts:51` |
| Wrong origin/source/token/session/run identity; app-origin or malformed destination URL | `tests/python-isolation.test.ts:86,107`; `runner/public/protocol.mjs:73` (URL validation) |
| Stop during suspended input; abandonment without heartbeat trust | `tests/runner-frame.test.ts:126,192`; `tests/runner/isolation.spec.ts:62` |
| Startup timeout/failure with no background restart storm | `tests/python-isolation.test.ts:277,298` |

**Gaps (recommended additions, not present defects):** a browser-fixture memory-pressure probe (`[0]*10**9`-style) recording observed failure behaviour, since interpreter memory cannot be hard-capped per process and no quota is advertised; and an explicit cross-origin `fetch()` negative test from inside runner Python code asserting no credentialed success — partially covered by `isolation.spec.ts:98`, worth making a named adversarial case with a recorded transcript.

### 4.7 Documentation

#### DOC-001 — `docs/SYSTEM_DESIGN.md` carries six confirmed stale statements (Medium, CONFIRMED)

| # | Statement | Reality |
|---|---|---|
| a | L16 "migrations extend through **0027_xp_ledger_completeness.sql**" vs L179 "(0001–0028)" and the L199 row for 0028 (blank purpose) | 28 migration files exist; 0028 is committed and required by current code (see OPS-001) |
| b | L152 `user_learning_stats` "generated `xp = lessons*10 + quiz_points*5 + perfect*15`" | Migration 0018 rebuilt the table with a **stored** `xp` column maintained by `learning_lesson_*`/`learning_best_*` triggers; 0024 added first-attempt receipts (`max(4*score−2*total,0)` + 10 perfect bonus); 0027 added the mirror ledger. There is no generated expression |
| c | L300 "Canonical: `xp = lessons_completed*10 + quiz_points*5 + perfect_quizzes*15` (0011)" | Same as (b); the formula describes no current code path |
| d | L141 `sessions` "token (PK)" | The database stores only token **digests**; plaintext tokens never persist (L261 states this correctly — internally contradictory) |
| e | L256 "Unlinked emails use reserved `.invalid` placeholder addresses (`<username>@MahadiLabs.local`)" | Code uses `@accounts.invalid` (`src/lib/scoring.ts:56`); legacy `@pylabs.local` is recognised for migration (`src/db/queries/users.ts:57`). The example contradicts its own sentence; `src/db/schema.ts:25` repeats the stale comment |
| f | L201 "Rollback scripts exist in `migrations/rollback/` for 0011 and 0015" | Directory holds 0011, 0014, 0015, 0016, 0025 |
| g | L157 `certificate_issuance` table listing omits revocation semantics | See SEC-003 — `revoked` exists and is honoured, but no writer |

- **Impact:** The document is the audit reference and the operator's mental model. The migration-range and XP-formula errors are the kind that produce wrong operational decisions (OPS-001 is the concrete instance). It is also currently untracked (OPS-004), so corrections can be lost.
- **Fix:** Correct all seven rows above in place; for the XP section, describe the trigger-driven model plus 0017/0024 receipts and the 0027 mirror ledger with historical-NULL semantics (Section 5 text can be reused); state the revocation capability accurately once SEC-003 is resolved. The documentation split requested in the brief is largely already delivered under different names — `docs/ARCHITECTURE.md`, `docs/AUTHENTICATION_AND_SECURITY.md`, `docs/DATABASE_AND_MIGRATIONS.md`, `docs/OBSERVABILITY_RUNBOOK.md`, `docs/INCIDENT_RESPONSE.md`, `docs/CLOUDFLARE_DEPLOYMENT.md`, `docs/DESIGN_SYSTEM.md` — so the remedy is correcting `SYSTEM_DESIGN.md` and linking it to those, not creating parallel files.

---

## 5. XP ledger reconciliation (explicit)

**Authoritative model as implemented:**

1. **Canonical totals** live in `user_learning_stats.xp`, a **stored** column rebuilt by migration `0018_xp_and_timers.sql`, kept transactional by triggers: `learning_lesson_insert/update/delete` (+10 per completed lesson, `MAX(0, xp−10)` on un-completion) and `learning_best_insert/update/delete` (`best_score*5 + perfect*15`).
2. **First-attempt quiz receipts:** migration `0024_first_attempt_quiz_xp.sql` computes the award inside atomic finalization as `max(4*correct − 2*total, 0) + 10 if perfect` for the **first** verified attempt; retakes earn nothing. Migration `0017` snapshots the immutable `xp_earned` on `quiz_attempts` before summary triggers run.
3. **`lesson_timer` is a source-name artifact, not the study timer.** `src/app/actions/learn.ts:72-74` skips `recordLessonCompletionXp` entirely when the lesson timer is off; otherwise `recordLessonCompletionXp` (`src/lib/xp/service.ts:329-352`) inserts one `lesson_timer`-sourced event per user+lesson with the `LESSON_COMPLETION: 5` constant, once. The canonical +10 lesson award is supplied by the 0018 triggers. There is no double award and no timer-dependent XP beyond the documented timer-off exclusion.
4. **`user_xp_events` is a mirror ledger from 0027 onward.** `user_xp_event_apply` was replaced so `quiz`/`lesson` source events no longer move `xp` again (daily XP still counts); `other_xp` exists for non-quiz/lesson/exercise events. Ledger triggers (`xp_ledger_quiz_insert/delete`, `xp_ledger_lesson_insert/update/delete`, amounts 10/−10) record canonical movements. **Historical awards predating 0027 are intentionally not backfilled**, and daily XP begins at the migration — historical award dates must not be invented.

**Conclusion:** implementation and ledger are consistent; the risk is exclusively documentary (DOC-001b/c). No data repair is recommended. Any future change to the formula must keep the trigger/ledger pair in sync and preserve the immutable-receipt semantics.

---

## 6. Design-claim → implementation verdict (requested checks)

| Design claim | Verdict |
|---|---|
| "Migrations extend through 0027" (L16) | **Contradicted** — 0028 exists, is committed, and is required by code. DOC-001a/OPS-001 |
| Migration table lists 0028 (L199) with empty purpose | **Incomplete** — DOC-001a |
| `sessions` token is the PK (L141) | **Stale** — digest-only storage. DOC-001d |
| Placeholder email `<username>@MahadiLabs.local` under a `.invalid` heading (L256) | **Stale example** — code uses `@accounts.invalid`. DOC-001e |
| Certificate revocation | **Absent implementation** — SEC-003 |
| Backup RPO/RTO in the design doc | **Absent** — proposals live in runbooks only; rehearsal open. OPS-002 |
| XP formula `lessons*10 + quiz_points*5 + perfect*15` (L152/L300) | **Stale description** — trigger-driven + receipts; Section 5. DOC-001b/c |
| Rollback scripts "for 0011 and 0015" (L201) | **Stale** — five scripts. DOC-001f |
| Runner iframe/CSP/network policy | **Verified in code** (sandboxed iframe on separate origin; runner CSP `default-src 'none'`; `frame-src` allowlist; URL validation rejecting app origin/credentials/query). Under-specified in SYSTEM_DESIGN §7 prose; code is the stronger source — consider porting the protocol.mjs validation rules into the doc |
| Lesson XP double-award | **NOT AN ISSUE** — Section 5 |
| Focus ring contrast | **NOT AN ISSUE** — 5.63–6.17:1 via the unlayered `--primary` outline |
| Password reset without a second factor | **Confirmed present, controlled** — SEC-002, awaiting an operator decision |
| Read-replica usage for security decisions | **NOT AN ISSUE** — authority domains enforced by `tests/db/queries/architecture.test.ts:47-49` |
| `storage_reservations` lifecycle | **Crash-safe; unbounded growth** — DATA-001 |

---

## 7. Roadmap

### P0 — before the next production deployment (all small; operator decision + code)

1. **OPS-001:** correct the migration target to 0028 in `docs/DEPLOYMENT_CHECKLIST.md:5`, `MANIFEST.md:9`, and `docs/SYSTEM_DESIGN.md:16`/L199; verify staging deploy preflight.
2. **SEC-001:** add `requireRecentAuthentication()` to `setLessonTimer`/`setLessonTimers` and both names to `tests/recent-auth.test.ts`.
3. **SEC-002:** decide and record — accept with a decision-log entry and answer-guidance copy, or add step-up. No code change may ship without one of the two.
4. **A11Y-001:** apply the token fix (owner-approved new on-solid tokens or darkened fills) and raise the solid-fill text test to 4.5:1 for normal-size usage; re-run `test:a11y`.
5. **DOC-001:** correct the seven stale statements; commit `SYSTEM_DESIGN.md` (with OPS-004 hygiene).
6. **PERF-001 (operator):** capture hosted Row Metrics and run the documented staging load ramp; record results in `docs/TESTING_EVIDENCE.md`. Until then, capacity claims stay explicitly unproven.

### P1 — first hardening window after release

7. **DATA-001:** retention step for `complete` reservations (+ migration/index only if the benchmark requires it).
8. **SEC-003:** certificate-revocation action or reviewed runbook SQL.
9. **OPS-002:** DR rehearsal; promote measured RPO/RTO into the documentation.
10. **OPS-004:** scratch-file cleanup, `docs/AGENT_LOG.md` entry, `pnpm release` package inspection.

### P2 — quality automation

11. **OPS-003:** nightly workflow for a11y/runner/visual/SBOM/bundle-analysis; triage the 49 historical secret-scan findings.
12. Runner adversarial additions from 4.6.1 (memory-pressure probe, named cross-origin fetch negative test).
13. Extend `docs:validate` (or a new check) to fail when the migration-range sentence and `migrations/` disagree.

### P3 — capacity engineering (only if PERF-001 measurements justify it)

14. Bounded unread-counter read model if exact counts dominate; sharded daily-aggregation capacity beyond the 100,000-row one-day bound; any further replica-routing optimisation — each with its own design review, migration and evidence.

---

## 8. Verification plan

### 8.1 Commands, and what each proves

| Command | Proves | Current status per repo evidence |
|---|---|---|
| `pnpm typecheck` | App + Worker TS correctness | Green (2026-10-11 addendum; full-repo lint at that date, newer tree untrusted) |
| `pnpm lint --max-warnings=0` | Style/static rules | Green at last recorded run |
| `pnpm test` | Full Vitest suite | 970/975 at 2026-10-11; 5 failures were Python-dependent (`tests/security/release.test.ts`) in that shell — rerun with working `python3` before release |
| `pnpm test:security` | Isolation/assessment/auth/rate/upload/SMS/Turnstile suites | Green at 2026-10-09 |
| `pnpm test:integration` | Native D1/storage/atomicity/summary suites | Green at 2026-10-09 |
| `pnpm test:coverage:check` | 70/60/95 thresholds incl. password module | Green (81.86/87.68/73.24/78.4 at 2026-10-09) |
| `pnpm docs:validate` | OpenAPI validity only — **does not** gate Markdown drift | Green; DOC-001/OPS-001 need manual or new checks |
| `pnpm verify` | Readiness + editor assets + assessment boundary | Green in CI configuration |
| `pnpm build:cf` + `pnpm verify:bundle` | OpenNext build + Worker bundle policy | Green in CI |
| `pnpm test:worker` | Real `wrangler deploy --dry-run` Worker smoke | Green in CI |
| `pnpm test:a11y` | axe/browser accessibility fixture | Manually green historically; **not in CI** (OPS-003); rerun after A11Y-001 |
| `pnpm test:runner` / `test:runner:assets` / `test:runner:input` | Runner isolation/perf fixtures, ASSETS resource, emitted runtime with JSPI | Manually green historically; not in CI; Node-run input tests are not browser evidence |
| `pnpm test:visual` | Layout snapshots | Not recently recorded; not in CI |
| `pnpm benchmark:database` | Reproducible local SQL measurements | Recorded 2026-09-07 (`docs/evidence/database-benchmark.json`) |
| `pnpm benchmark:d1:reads` | Native workerd rows-read evidence | Recorded (`docs/evidence/d1-row-reads.json`) |
| `pnpm audit:deps` | High-severity dependency advisories | Green in CI |
| `pnpm sbom:generate` / `sbom:validate` | Dependency inventory + validation | Not automated; needs bash |
| `pnpm scan:secrets` | Current-tree secret scan (fails closed in CI) | Green in CI `secrets` job; history scan continue-on-error pending triage |
| `pnpm test:load --users 1000 --seconds 300` / `test:load:journeys` | **Hosted** mixed-load acceptance | Not yet executed; operator gate (PERF-001) |

### 8.2 Tests to add or extend (tied to findings)

- `tests/recent-auth.test.ts`: add `setLessonTimer`, `setLessonTimers` (SEC-001).
- `tests/accessibility-tokens.test.ts`: 4.5:1 enforcement for normal-size `bg-X text-X-foreground` pairs, explicit large-text allowlist (A11Y-001).
- New integration test: reservation retention prunes only `complete` and preserves quota totals (DATA-001).
- Optional: doc consistency test comparing the migration sentence to the `migrations/` listing (DOC-001/OPS-001); certificate revocation coverage if SEC-003 is implemented.
- Runner: memory-pressure browser probe and named cross-origin fetch negative test (4.6.1).

### 8.3 Operator gates that cannot be closed from the repository

Hosted Row Metrics and load ramp (PERF-001); DR rehearsal and RPO/RTO confirmation (OPS-002); R2 inventory/billing baseline and storage unlock; provider log retention/access verification; cloud WAF/bot rules; mobile memory and assistive-technology checks; dashboard/alert creation (`docs/ALERTING_RULES.md`); credential rotation rehearsal (`docs/CREDENTIAL_ROTATION.md`); Windows packaging via WSL/Git Bash for `pnpm release`, `sbom:generate`, `scan-secrets.py`.

---

## 9. Final recommendation

**CONDITIONAL GO.** The security, data-integrity and isolation architecture is verified rather than assumed: server-owned assessment, trigger-consistent XP, crash-safe storage accounting, enforced query authority, fail-closed runner isolation and an allowlist-only observability layer. The conditions in Section 7 P0 are small and specific — one auth-gate inconsistency, one operator decision, one accessibility token change, migration-target and design-doc corrections, and the hosted capacity/DR evidence that only the operator can produce. None requires a rewrite or a schema change.

**Approval requested:** approve P0 items 1–5 (file changes: `admin.ts`, `recent-auth.test.ts`, `globals.css`, `accessibility-tokens.test.ts`, `SYSTEM_DESIGN.md`, `DEPLOYMENT_CHECKLIST.md`, `MANIFEST.md`, plus the decision-log entry) so Phase 2 implementation can begin, with PERF-001/OPS-002 continuing as operator-led evidence gates. Phase 3 packaging will follow only after Phase 2 verification is green and `git status` is intentional.

*No source, migration, test, config or existing documentation file was modified during this audit. The only file created is this report; the required `docs/AGENT_LOG.md` entry will be appended with the approved implementation batch so the audit-only session leaves no unlogged changes behind the operator's no-writes gate.*
