# Production-readiness and security audit — 2026-09-24

Static audit of `production-hardening` at `08526b3`, followed by Phase 1
remediation on `claude/tender-wozniak-d47myk`. Learner names and addresses
found during the audit are deliberately not reproduced here. This document is
not a certificate: local tests and a static review do not prove hosted
capacity, regional replication, alert delivery, legal compliance or
assistive-technology usability (see `AGENTS.md`).

## Decision

**BLOCKED at audit time.** Four release blockers were found (F001–F004), and
typecheck and lint failed on the audited HEAD. Phase 1 remediation below
addresses the code-side blockers. Release still requires the history rewrite
for F001, green CI on the deployed branch, and the operator gates in
`docs/DEPLOYMENT_CHECKLIST.md` (0 of 80 checked at audit time).

## Findings and status

| ID | Severity | Finding | Evidence (at `08526b3`) | Status |
|----|----------|---------|-------------------------|--------|
| F001 | HIGH | Production learner PII (names, emails, progress) plus restore/reset SQL committed under `backups/`; not gitignored. The since-deleted `script/generate-pre-reset-backup.mjs` also embedded 12 learner email addresses in history. | `backups/*`, commit `c158535`; the script's history | **Removed from tree and ignored.** Still in Git history. The purge must cover both `backups/` and `script/generate-pre-reset-backup.mjs`. A local rehearsal on a fresh clone left 0 learner addresses and 0 learner full names in any revision. PR #1 has merged as `bbfb09d`, and the rewrite was rehearsed again against it with the same result. The force-push is still pending the owner's approval. After it, collaborators must re-clone and GitHub Support must purge `refs/pull/1/head` and cached views. |
| F002 | HIGH | Admin-assisted recovery could be squatted: the first pending request kept the browser grant, and the real owner only saw "still waiting". Approval by an admin went to the squatter. | `src/app/actions/auth.ts:672-723`, `src/db/queries/auth.ts:250-274` | **Fixed.** A newer request replaces a pending one. Approval requires the reference code shown only in the requesting browser (conditional SQL). |
| F003 | HIGH | Answer keys and explanations shipped to guests on lesson pages and to everyone on `/flashcards`. Module and final exams draw from the same bank, so the 80% certificate gate was bypassable. `LessonV2View`/`LessonV3View` received the whole lesson. | `src/app/lesson/[id]/page.tsx:133,217,374`, `src/app/flashcards/page.tsx:18`, `src/lib/assessment.ts:22-24` | **Fixed.** Pages ship `publicQuestion` and `lessonSummary` projections only. Flashcard answers come per flip from a rate-limited server action. Residual: answers can still be collected one card at a time within the `flashcards` budget. |
| F004 | HIGH | Exercise XP trusted client output **and** a client-chosen difficulty. Solutions and hints were in the page, so reveal penalties could be skipped. | `src/app/actions/learn.ts:114-116` | **Hardened (feature kept, by product decision).** Difficulty and XP are server-derived. Hints and solutions are fetched through actions that record the penalty first, and awards honour server-recorded reveals. Residual: expected output stays client-visible for local checks, so a learner who knows the output can still claim an exercise once (at most its curriculum value). |
| F005 | MEDIUM | Worked-example XP accepted arbitrary `lessonId` strings (repeatable XP farming) | `src/app/actions/learn.ts:145-156` | Open |
| F006 | MEDIUM | Lesson un-complete/re-complete farms the `lesson_timer` XP | `src/db/queries/learning.ts:64-65`, `src/lib/xp/service.ts:275-289` | Open |
| F007 | MEDIUM | Migration 0022 `backup_*` tables keep erased learners' data (no FK/cascade) | `migrations/0022_backup_and_reset_progress.sql:8-23` | Open (needs a new migration after an archive decision) |
| F008 | MEDIUM | Crumbs JSON-LD does not escape `<`; a display name can inject markup into the admin learner page (CSP blocks script) | `src/components/crumbs.tsx:33` | Open |
| F009 | MEDIUM | PBKDF2 at 100,000 in production; the "validated" value is self-attested in config | `wrangler.jsonc:23-24,73-74` | Open (needs hosted probe + recorded acceptance) |
| F010 | MEDIUM | 10-year sessions, no idle timeout or rotation. `docs/IMPLEMENTATION_AUTH.md` claimed 30-day/7-day learner and 8-hour/30-minute operator expiry, which never existed in code; `46d788c` raised `SESSION_DAYS` from 30 to 3650. | `src/lib/session.ts:30` | Open. The doc claim is corrected to the actual behaviour; the code fix is Phase 3. |
| F011 | MEDIUM | OAuth state cookie not `__Host-`; link mode not bound to the session; HSTS lacks `includeSubDomains` | `src/app/api/auth/google/route.ts:48-58`, `next.config.ts:31` | Open |
| F012 | MEDIUM | CI never ran on the deployed branch and skipped security/integration/type-drift/audit gates | `.github/workflows/ci.yml` | **Fixed.** CI runs on `production-hardening` with the added gates. It stays red until the pre-existing script lint errors are fixed. |
| F013 | MEDIUM | Rollback scripts destructive or broken against current schema (0011, 0015, 0016, 0022) | `migrations/rollback/*` | Open |
| F014 | LOW | Check-then-write XP races (name reward/penalty); non-atomic claim + event pairs | `src/lib/xp/service.ts` | Open |
| F015 | LOW | Rate-limit account keys use raw identity aliases; SMS path charges IP/global buckets twice | `src/lib/rate-limit.ts` | Open |
| F016 | LOW | XP ledger gaps (quiz/lesson XP not in `user_xp_events`); per-row leaderboard SUM over full history | `src/db/queries/analytics.ts:166` | Open |
| F017 | LOW | Downloads keep active MIME types; ETag exposes storage key | `src/app/api/files/[id]/route.ts:18-19` | Open |
| F018 | LOW | `pylabs.mahadi.net` route fails Origin checks; production runner `workers_dev: true`; deploy does not apply migrations or check `NEXT_PUBLIC_*` | `wrangler.jsonc:14-16`, `runner/wrangler.jsonc:6` | Open |
| F019 | LOW | `signup_failed` logs raw error text; maintenance swallows failure cause | `src/app/actions/auth.ts:188` | Open |
| F020 | INFO | Recovery responses allow account enumeration; placeholder domains accepted as `ADMIN_EMAIL` | `src/lib/roles.ts` | Open |
| F021 | INFO | Build-only packages in runtime deps; release ZIP omits `patches/` required by the workspace | `package.json`, `script/release.py:12` | Open |
| F022 | UNKNOWN | No executed gate evidence for the v1.9 HEAD; typecheck and lint failed at audit time | `docs/DEPLOYMENT_CHECKLIST.md` | Typecheck and types drift fixed; lint still fails on pre-existing `script/*.ts` findings. See `docs/TESTING_EVIDENCE.md`. |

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
