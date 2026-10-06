# Testing strategy review (report only)

Date: 2026-10-05 · Branch: `codebase-architecture` · Agent: Claude Code (Sonnet 5.5)

Scope: test coverage and quality against [AGENTS.md](../../AGENTS.md) release gates and [COVERAGE_POLICY.md](../COVERAGE_POLICY.md). No tests were run or edited. Findings come from grep over `tests/`, the CI workflow, and the existing local `coverage/coverage-summary.json` (age unknown, not regenerated; treat per-file numbers as indicative). It is unverified whether the git working tree changes in `src/app` alter any of this.

## Task list

- [x] Inventory pages, routes, actions vs `tests/`
- [x] Read CI to see which gates actually run
- [x] Read existing coverage summary for weak files
- [x] Check authorization shape of untested actions
- [x] Rank minimum new tests
- [ ] Owner picks which ranked items to implement

## Headline

1. **The "no smoke tests for pages" premise is mostly wrong, but the real gap is narrower and different.** Every page you listed is referenced by Playwright specs (`/lesson`, `/files`, `/account`, `/xp`, `/practice`, `/admin*` appear in `tests/e2e/*.spec.ts` and `tests/visual/pages.spec.ts`). The weakness is *what CI runs and what is asserted*:
   - CI's e2e job runs only `pnpm test:e2e:critical` (six specs, Chromium, PRs only). `pages.spec.ts` is a **visual screenshot** suite on a separate config (`playwright.visual.config.ts`), not in CI, and pixel diffs do not assert status codes, auth redirects or content.
   - Page-level guards (`redirect(signInPath(..))` in `/files`, `/account`; `requireAdmin` + `notFound` in `/admin/users/[id]/timers`) have **no vitest coverage**; pages sit outside the V8 coverage scope by design.
2. **Server-action coverage is uneven, and the thinnest file is the most privileged.** `src/app/actions/admin.ts` is at ~16.5% lines / 15.8% functions (197 uncovered lines). Its only dedicated test, `tests/recent-auth.test.ts`, **reads source text and asserts the string `await requireRecentAuthentication();` appears**. That proves a call is written, not that the gate refuses, runs before the write, or that non-admins are rejected.
3. **Aggregate gates pass with margin** (last recorded: lines 82.39%, branches 73.56%, password 95%+; see `docs/TESTING_EVIDENCE.md:147`). The aggregate hides the per-file gaps below; no threshold is at risk, so these are quality gaps, not gate failures.

## Untested exported server actions (no test references the name)

| Action | File | Why it matters |
|---|---|---|
| `renameOwnFile` | `actions/files.ts:105` | Ownership check (`file.userId !== user.id`) untested |
| `shareOwnFileWithAdmin` | `actions/files.ts:131` | Ownership + quarantine check untested |
| `reportFile` | `actions/files.ts:215` | Authorization via `canDownloadFile`; input bounds (10–500 chars) |
| `setFileQuarantine` | `actions/files.ts:231` | Admin-only moderation, recent-auth, activity log |
| `signOutOtherDevices` | `actions/auth.ts:925` | Session revocation sibling of tested `signOutAllDevices` |
| `removeFeedback` | `actions/feedback.ts:38` | Admin delete, erasure-adjacent |
| `submitReview` | `actions/learn.ts` | Replay must not advance a card (AGENTS.md invariant) |
| `recordPageVisit` | `actions/learn.ts` | Learning write |
| `setLessonTimer(s)` | `actions/admin.ts` | Admin write |

Referenced only inside `recent-auth.test.ts` source-grep (no behavior): `updateRole`, `updateActive`, `removeUser`, `adminDeleteFile`, `adminDeleteFileCompletely`, `adminLiftQuarantine`, `revokeSessions`, `approveRecovery`, `rejectRecovery`, `adminUpdateUserName`, `adminToggleForceNameChange`, `toggleLeaderboardVisibility`.

Other weak behavior coverage (existing summary): `actions/notifications.ts` 43%, `actions/files.ts` 48%, `actions/feedback.ts` 56%, `actions/quiz-submit.ts` 58% (assessment path, branches 35%), `api/internal/maintenance/route.ts` 63% (branches 25%), `api/certificate/verify/[id]/route.ts` 0% (hit only by Playwright `security-smoke`), `lib/practice-lock.ts` 11%, `lib/timer/coordinator.ts` 41%.

## Security-relevant paths without behavioral tests

- Admin mutations: role change, deactivate, delete user, session revoke, recovery approve/reject. No test shows a non-admin or stale-login caller is **refused** and nothing is written.
- File-ownership and quarantine authorization (table above). AGENTS.md says quarantine flags stay authoritative.
- `/api/internal/maintenance`: auth/secret check branches (25% branch coverage); only a Playwright smoke touches it.
- `/api/certificate/verify/[id]`: public minimal-field response ("public lookup returns minimal fields") has no vitest assertion.
- `submitReview` replay guard.
- Practice lock rule (`practice-lock.ts`, 11%): labs locked until lessons complete and quizzes verified; AGENTS.md says `submitExercise` enforces on primary. `submitExercise` is referenced by 2 test files, but the lock logic itself has no unit test.

## Quality notes

- `recent-auth.test.ts` is a static source check (brittle on rename or refactor, false-green if the call is dead code). Keep it as a cheap tripwire but do not count it as authorization evidence.
- Page tests: none assert auth redirects at unit level. Playwright specs do cover sign-in flows (`accounts.spec.ts`, `admin.spec.ts`), so redirects for `/admin` are likely covered end-to-end; `/files`, `/account`, `/xp`, `/practice` unauthenticated redirect assertions were not found (not exhaustively verified).
- Reusable harness exists: `tests/critical-paths.test.ts` already drives real actions against a freshly migrated SQLite with Next cookie/header/redirect adapters, and `tests/db/fixture.ts`. New action tests should reuse that adapter, not build a new mock stack.
- New security tests must be added by name to the `test:security` / `test:integration` script strings in `package.json`; directory globs are not used.

## Ranked minimum new tests

Ordered by risk reduction per test written. Items 1–4 are the minimum; 5–7 are follow-ups.

1. **Admin mutation authorization, behavioral** (`tests/security/admin-actions-authz.test.ts`, add to `test:security`). Table-driven over the 13 `adminWrites`: (a) learner caller → rejected, DB unchanged; (b) admin with stale login → rejected, DB unchanged; (c) admin fresh → succeeds once for the 3–4 highest-impact (`updateRole`, `removeUser`, `revokeSessions`, `approveRecovery`) and writes an activity row. Reuse the `critical-paths` adapter. Replaces reliance on the source-grep test; lifts `admin.ts` coverage substantially.
2. **File ownership and moderation** (`tests/integration/files-actions-authz.test.ts`, add to `test:integration`): `renameOwnFile` and `shareOwnFileWithAdmin` on another user's file → "not available", no mutation; quarantined file cannot be shared; `reportFile` bounds (9 and 501 chars) and cannot report an undownloadable file; `setFileQuarantine` non-admin refused, admin quarantines then a download is refused.
3. **`submitReview` replay and `signOutOtherDevices`** (extend `tests/integration` or `critical-paths`): second identical review submission does not advance the card; `signOutOtherDevices` keeps the current session and removes others (mirror the existing `signOutAllDevices` case).
4. **Public/ops route contracts** (`tests/api-routes.test.ts` or extend `health-route.test.ts`): `/api/certificate/verify/[id]` returns only the minimal field set for valid, unknown and malformed IDs; `/api/internal/maintenance` refuses missing/wrong credentials, accepts the right one, and never echoes secrets. Cheap, closes two low-coverage routes.
5. **Practice lock unit test** (`tests/practice-lock.test.ts`): locked until all lessons complete and each quiz has a verified attempt; guests locked. Small pure function, 11% today.
6. **Page guard tests via Playwright** (add to `test:e2e:critical`): one parametrized spec that visits `/files`, `/account`, `/xp`, `/practice`, `/lesson/<first>` (labs section), `/admin`, `/admin/users/1/timers` unauthenticated and as a learner, asserting the sign-in redirect or 404/forbidden and no private content. This is the honest "page smoke test": one small spec asserting status and redirect, not another screenshot. Promote it into CI instead of adding per-page tests.
7. **Remaining admin/notification/feedback actions** (`removeFeedback`, `setLessonTimer(s)`, notification admin paths): fold into item 1's table to raise `notifications.ts` and `feedback.ts`; skip separate files.

Skip: per-page vitest render tests (pages are outside the coverage policy and covered by Playwright), unit tests for `use-auto-dismiss` and `client-error` (UI helpers, low risk), and any threshold change.

## Limits of this review

Not executed: no vitest, coverage or Playwright run. Coverage numbers come from an existing local report of unknown age and the last evidence-doc entry. Whether Playwright specs assert the specific guards in item 6 was sampled by grep, not read in full. Hosted capacity, assistive-technology behavior and alert delivery remain operator gates per AGENTS.md and are unaffected by this report.
