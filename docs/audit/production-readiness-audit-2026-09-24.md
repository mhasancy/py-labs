# Production-readiness and security audit — 2026-09-24

Static audit of `production-hardening` at `08526b3`, followed by Phase 1
remediation on `claude/tender-wozniak-d47myk`. Learner names and addresses
found during the audit are deliberately not reproduced here. This document is
not a certificate: local tests and a static review do not prove hosted
capacity, regional replication, alert delivery, legal compliance or
assistive-technology usability (see `AGENTS.md`).

## Decision

**BLOCKED at audit time.** Four release blockers were found (F001–F004), and
typecheck and lint failed on the audited HEAD. Phases 0–3 of the remediation
have since fixed F001–F008, F010–F019, F021 and F023, and partly fixed F020
(its residual is accepted). The owner accepted the 100,000-round PBKDF2 work factor
(F009, D-15); its hosted probe is still an operator step. The F001 history purge was force-pushed on
2026-09-24; GitHub Support must still purge cached PR refs. Release still
requires green CI on the deployed branch and the operator gates in
`docs/DEPLOYMENT_CHECKLIST.md` (0 of 80 checked at audit time).

## Findings and status

| ID | Severity | Finding | Evidence (at `08526b3`) | Status |
|----|----------|---------|-------------------------|--------|
| F001 | HIGH | Production learner PII (names, emails, progress) plus restore/reset SQL committed under `backups/`; not gitignored. The since-deleted `script/generate-pre-reset-backup.mjs` also embedded 12 learner email addresses in history. | `backups/*`, commit `c158535`; the script's history | **Fixed, history purged.** Removed from the tree and gitignored. `git filter-repo` removed `backups/` and `script/generate-pre-reset-backup.mjs` from all history; `production-hardening` and this branch were force-pushed on 2026-09-24 after a per-blob check found 0 learner emails and 0 learner names. Still required: collaborators re-clone, and GitHub Support purges `refs/pull/1/head` and cached views. |
| F002 | HIGH | Admin-assisted recovery could be squatted: the first pending request kept the browser grant, and the real owner only saw "still waiting". Approval by an admin went to the squatter. | `src/app/actions/auth.ts:672-723`, `src/db/queries/auth.ts:250-274` | **Fixed.** A newer request replaces a pending one. Approval requires the reference code shown only in the requesting browser (conditional SQL). |
| F003 | HIGH | Answer keys and explanations shipped to guests on lesson pages and to everyone on `/flashcards`. Module and final exams draw from the same bank, so the 80% certificate gate was bypassable. `LessonV2View`/`LessonV3View` received the whole lesson. | `src/app/lesson/[id]/page.tsx:133,217,374`, `src/app/flashcards/page.tsx:18`, `src/lib/assessment.ts:22-24` | **Fixed.** Pages ship `publicQuestion` and `lessonSummary` projections only. Flashcard answers come per flip from a rate-limited server action. Residual: answers can still be collected one card at a time within the `flashcards` budget. |
| F004 | HIGH | Exercise XP trusted client output **and** a client-chosen difficulty. Solutions and hints were in the page, so reveal penalties could be skipped. | `src/app/actions/learn.ts:114-116` | **Hardened (feature kept, by product decision).** Difficulty and XP are server-derived. Hints and solutions are fetched through actions that record the penalty first, and awards honour server-recorded reveals. Residual: expected output stays client-visible for local checks, so a learner who knows the output can still claim an exercise once (at most its curriculum value). |
| F005 | MEDIUM | Worked-example XP accepted arbitrary `lessonId` strings (repeatable XP farming) | `src/app/actions/learn.ts:145-156` | **Fixed** (`5df6788`). Only the ID of a real runnable code block of a real lesson earns worked-example XP. |
| F006 | MEDIUM | Lesson un-complete/re-complete farms the `lesson_timer` XP | `src/db/queries/learning.ts:64-65`, `src/lib/xp/service.ts:275-289` | **Fixed** (`77fd1b0`). `lesson_timer` XP is inserted conditionally, once per learner and lesson. |
| F007 | MEDIUM | Migration 0022 `backup_*` tables keep erased learners' data (no FK/cascade) | `migrations/0022_backup_and_reset_progress.sql:8-23` | **Fixed** (`e7ad3bd`). New migration 0026 drops all 16 `backup_*` tables; 0022 is unchanged. Irreversible, and not applied by this change: the operator applies it, exporting the tables first only if an archive is wanted. |
| F008 | MEDIUM | Crumbs JSON-LD does not escape `<`; a display name can inject markup into the admin learner page (CSP blocks script) | `src/components/crumbs.tsx:33` | **Fixed** (`f97294f`). Breadcrumb JSON-LD escapes `<`, `>` and `&`. |
| F009 | MEDIUM | PBKDF2 at 100,000 in production; the "validated" value is self-attested in config | `wrangler.jsonc:23-24,73-74` | **Accepted by owner** (D-15, 2026-09-24). 100,000 rounds stay; a fresh local workerd probe supports 600,000 (88 ms) and 100,000 (14 ms). Still required: `pnpm password:probe --url` against a temporary hosted probe Worker, recorded before the attestation is treated as hosted evidence. |
| F010 | MEDIUM | 10-year sessions, no idle timeout or rotation. `docs/IMPLEMENTATION_AUTH.md` claimed 30-day/7-day learner and 8-hour/30-minute operator expiry, which never existed in code; `46d788c` raised `SESSION_DAYS` from 30 to 3650. | `src/lib/session.ts:30` | **Fixed** (`4e1ded9`). A session idle for 90 days is refused and pruned. The limit is longer than a month because learners must stay signed in through a month away. The 3,650-day absolute lifetime is unchanged. |
| F011 | MEDIUM | OAuth state cookie not `__Host-`; link mode not bound to the session; HSTS lacks `includeSubDomains` | `src/app/api/auth/google/route.ts:48-58`, `next.config.ts:31` | **Fixed** (`fa808b6`, `cb0a2a6`). The state cookie is `__Host-` in production, and link mode is bound to the starting session. HSTS sends `includeSubDomains` after the owner confirmed every `mahadi.net` subdomain serves HTTPS. |
| F012 | MEDIUM | CI never ran on the deployed branch and skipped security/integration/type-drift/audit gates | `.github/workflows/ci.yml` | **Fixed.** CI runs on `production-hardening` with the added gates, and lint passes. |
| F013 | MEDIUM | Rollback scripts destructive or broken against current schema (0011, 0015, 0016, 0022) | `migrations/rollback/*` | **Fixed** (`47d9544`). Each inverse was run on a scratch database at 0025. 0011, 0015 and 0016 carry an UNSAFE header (0011 and 0015 leave every XP event failing). 0022 wiped progress tables, then failed partway, so it was removed. 0014 and 0025 are index-only and safe. `docs/MIGRATION_ROLLBACK.md` lists each result. |
| F014 | LOW | Check-then-write XP races (name reward/penalty); non-atomic claim + event pairs | `src/lib/xp/service.ts` | **Fixed** (`8579bb2`). The meaningful-name reward is claimed in one conditional upsert, and `updateMyProfile` has a `profile` rate budget. The -5 XP/day name penalty was never called; hourly maintenance now applies it once per UTC day in one atomic batch (`70540af`). |
| F015 | LOW | Rate-limit account keys use raw identity aliases; SMS path charges IP/global buckets twice | `src/lib/rate-limit.ts` | **Fixed** (`34f3271`). Identity budgets are keyed on the resolved account, and the destination-number SMS limit no longer charges the IP and global budgets twice. Lockout by exhausting one account's budget is inherent to per-account limits and remains. |
| F016 | LOW | XP ledger gaps (quiz/lesson XP not in `user_xp_events`); per-row leaderboard SUM over full history | `src/db/queries/analytics.ts:166` | **Fixed** (`5f6a921`). Migration 0027 records ledger events for quiz receipts and lesson completion from now on, counts them in daily XP without applying them twice, and keeps a backfilled `other_xp` counter that the leaderboard reads instead of a per-row SUM. Earlier awards are not backfilled. |
| F017 | LOW | Downloads keep active MIME types; ETag exposes storage key | `src/app/api/files/[id]/route.ts:18-19` | **Fixed** (`9b430e3`). HTML, XHTML and SVG downloads are served as `application/octet-stream`, and the ETag is a digest of the object key. |
| F018 | LOW | `pylabs.mahadi.net` route fails Origin checks; production runner `workers_dev: true`; deploy does not apply migrations or check `NEXT_PUBLIC_*` | `wrangler.jsonc:14-16`, `runner/wrangler.jsonc:6` | **Fixed** (`7f282ab`). `ALIAS_HOSTS` hosts (production: `pylabs.mahadi.net`) get a 308 to the canonical origin. The production runner has `workers_dev: false` and allows only `https://mahadi.net`. The preflight already refused mismatched `NEXT_PUBLIC_*`; it now also refuses unredirected routes and a misconfigured runner, and `deploy.mjs` refuses a dirty tree or unapplied D1 migrations. |
| F019 | LOW | `signup_failed` logs raw error text; maintenance swallows failure cause | `src/app/actions/auth.ts:188` | **Fixed** (`66186c8`). `signup_failed` logs a fixed class from `errorCode()`, never the message. Maintenance failures log and return the failing step and error class. |
| F020 | INFO | Recovery responses allow account enumeration; placeholder domains accepted as `ADMIN_EMAIL` | `src/lib/roles.ts` | **Partly fixed; residual accepted** (`6c7f94e`). A placeholder `ADMIN_EMAIL` can never be the operator. The code-confirmation and phone-code steps already answer an unknown identity like a wrong code or a missing method. Recovery start and the admin-help request still differ; making them uniform would need fake recovery options or a fake request reference, which would mislead a learner who mistyped. Sign-up already reveals whether a username exists. |
| F021 | INFO | Build-only packages in runtime deps; release ZIP omits `patches/` required by the workspace | `package.json`, `script/release.py:12` | **Fixed** (`19481df`). `marked` moved to devDependencies (same 18.0.13). The release now ships `patches/`; a release built from this commit installs with `--frozen-lockfile`, and a release test fails if a required patch directory is missing. |
| F022 | UNKNOWN | No executed gate evidence for the v1.9 HEAD; typecheck and lint failed at audit time | `docs/DEPLOYMENT_CHECKLIST.md` | **Resolved for local gates.** Typecheck, lint and every local gate pass; see `docs/TESTING_EVIDENCE.md`. Hosted evidence remains open. |
| F023 | LOW | Found during remediation: a module's labs were locked only on `/practice/[moduleId]`. The module page showed them unlocked, and `submitExercise` awarded lab XP without checking the lock. | `src/app/module/[id]/page.tsx`, `src/app/actions/learn.ts:93` | **Fixed** (`a2913ab`). One shared rule drives both pages, and the action rechecks it on primary. |

Also fixed while clearing the typecheck gate: `LessonV3View` pitfalls read
renamed `parseTierHeading` fields, so every pitfall rendered "Trap N:
undefined" with no tier badge.

## Verified sound at audit time

- The OpenNext/Workers topology holds:
  - no `src/proxy.ts`;
  - the Web-API-only middleware;
  - opaque lazy `better-sqlite3`;
  - D1 fails closed when its binding is missing;
  - the preflight rejects `ALLOW_LOCAL_*` and secrets in `vars`, and requires separate staging D1/R2.
- SQL is parameterized; the admin `ORDER BY` uses constant columns.
- There is no runtime DDL and no interactive D1 transaction.
- Auth, revocation and rate-limit reads use the primary.
- Quiz finalization is atomic and once-only with a snapshotted `xp_earned`.
- Certificates recheck eligibility in SQL; public verification returns minimal fields.
- Admin is exact `ADMIN_EMAIL` only, and stale admins are demoted.
- Sessions:
  - `__Host-` HttpOnly Secure Lax cookies;
  - only token digests are stored;
  - password changes revoke sessions by trigger;
  - OTPs are single-use and peppered.
- Rate limits use `CF-Connecting-IP` only and fail closed.
- CSP uses a per-response nonce with `strict-dynamic`.
- Public caching covers only projected curriculum.
- Uploads are byte-counted, with atomic quota reservation and server-generated keys.
- Runner `postMessage` validation holds on both sides.

## Operator follow-up: certificate review (F003)

Before the F003 fix, the final-exam question bank and its answers could be
read from `/flashcards` and signed-out lesson pages, so certificates issued
before that deploy cannot be assumed to reflect mastery. Migration 0022
deleted all earlier certificates, so the review window is every certificate
issued before the deploy that ships F003.

The query below reads only. It returns certificate and attempt metadata
without names or emails, and nothing is revoked automatically. Replace
`DEPLOY_MS` with the deploy time in Unix milliseconds:

```sh
pnpm exec wrangler d1 execute DB --remote --command "
SELECT c.id AS certificate_id, c.user_id, c.issued_at, c.revoked,
       q.score, q.total, q.seconds, q.created_at AS final_attempt_at,
       (SELECT COUNT(*) FROM quiz_attempts f
         WHERE f.user_id = c.user_id AND f.scope = 'final'
           AND f.target_id = 'all' AND f.verified = 1) AS verified_final_attempts
FROM certificate_issuance c
JOIN quiz_attempts q ON q.id = c.qualifying_attempt_id
WHERE c.issued_at < DEPLOY_MS
ORDER BY c.issued_at"
```

Signals worth a manual look: a perfect first final attempt, a very short
`seconds`, or a final passed without earlier lesson-quiz history.

These signals do not prove misuse. Revoking a certificate
(`UPDATE certificate_issuance SET revoked = 1 WHERE id = ?`) is a
deliberate per-certificate operator decision recorded with its reason. It
is never part of this review.

## Unknowns (not evidenced by this audit)

- **Hosted performance:** load capacity, CPU and latency; D1 Row Metrics and replication settings; PBKDF2 cost under burst.
- **Deployed configuration:** secret presence and rotation; applied migrations per environment; OAuth callbacks; WAF/bot rules.
- **Operations:** backup restore and rollback rehearsal; alert delivery.
- **Accessibility:** assistive-technology and mobile passes.
- **Earlier exposure:** whether certificates issued during the F003 exposure were earned legitimately; whether the F001 files were copied elsewhere.
