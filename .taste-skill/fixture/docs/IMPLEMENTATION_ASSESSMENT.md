# Assessment, review and certificate remediation

Audit references are **§10, “Grades, XP, and certificates”**, **§5, mutation validation**, and the browser trust boundary in **§6** of `PyLabs-Production-Readiness-Audit.md`. The source report is Markdown and has no stable page numbers; no page numbers are invented here.

## Implemented fixes

| Finding | Complete implementation files | Security/scale effect |
|---|---|---|
| P0 client-controlled scores/correct flags/targets | `src/lib/assessment.ts`, `src/lib/assessment-contract.ts`, `src/actions/quiz-submit.ts`, `src/app/actions/learn.ts` | Session-owned expiring UUID attempts; canonical server selections; strict payload; server-calculated score/time; exact membership; duplicate/unknown answers rejected |
| P0 repeated finalization and forged XP | `migrations/0008_assessment_integrity.sql`, `src/lib/assessment.ts`, summary migration/query changes | Conditional SQL insert + unique key + finalization/review triggers; concurrent requests return one saved score; XP derives only from verified rows |
| P0 exercise “passed” and “solutionViewed” authority | `src/lib/assessment.ts`, `src/app/actions/learn.ts`, `src/components/lesson-client.tsx`, `src/components/module-labs.tsx`, `src/components/code.tsx` | Source/output bounds and canonical output feedback; self-reported practice only, no execution/mastery XP |
| P0 unverifiable certificates, inconsistent 70/80% threshold | `src/lib/certificates.ts`, `src/app/certificate/page.tsx`, `src/app/certificate/verify/page.tsx`, `src/app/certificate/verify/[id]/page.tsx`, `src/app/api/certificate/verify/[id]/route.ts`, dashboard/achievements pages | Atomic issuance prerequisites; 80% shared threshold; random ID; canonical hash; public minimal verification; account erasure cascades |
| P1 answer keys serialized before signed-in exam submission | `src/components/quiz-runner.tsx`, lesson/quiz/module/final pages | Active authenticated attempts receive prompts/options only; results disclose explanations after finalization |
| P1 reviews accept correctness/replays/positional question IDs | `src/lib/assessment.ts`, `src/components/review-session.tsx`, `src/app/review/page.tsx` | Stable IDs/revision and due-time/ownership checks; conditional revision update; server answer comparison; stale curriculum excluded |
| P1 unbounded learning mutations | `src/app/actions/learn.ts`, `src/lib/rate-limit.ts` | Canonical note/bookmark IDs, bounded note strings, daily goal range, distributed learning/playground budgets |
| P1 accessibility and copy drift | Quiz/review/lesson UI, signup benefits, achievement labels, `docs/CONTENT_AND_LEARNING_ENGINE.md` | Keyboard-operated design-system buttons, grouped labeled options, live status, correct practice/XP/certificate promises |

The `src/lib/queries.ts` legacy `recordQuiz`, `recordExercise` and `gradeReview` entry points are deliberately disabled. Internal callers must use the new trusted domain functions. TypeScript alone does not authorize an input.

## Atomicity and data model

Migration `0008_assessment_integrity.sql` follows 0007 and precedes the storage/auth/summary migrations. User and quiz result foreign keys are INTEGER, matching the repository rather than the user prompt's illustrative TEXT schema.

The question snapshot table stores each immutable curriculum pool once. Attempts store ordered IDs, ownership, revision and expiry, greatly reducing per-attempt D1 storage. Finalizing an issued attempt inserts exactly one verified quiz row; the same SQL statement's triggers mark the attempt finalized and queue all missed lesson answers. It performs no network calls inside a transaction. The shared database layer supplies SQLite/D1 compatibility.

Historical quizzes receive `verified=0`. Historical browser `passed` flags migrate to `practice_completed`; `passed` becomes 0 and `practice_only=1`. Affected legacy quiz/final/review/XP achievement awards are cleared and can be re-earned from trusted activity. Lesson progress, notes, files and practice history remain intact.

Active reviews require a stable ID and matching current curriculum revision. Old positional reviews stay historical until a retaken lesson quiz replaces that lesson's stale queue. Review statistics exclude them, so learners are not told to answer unavailable cards.

## Breaking changes and migration procedure

1. Stop writes or route users to maintenance during backup/migration/cutover. Export D1 into controlled operator storage; never package it with source.
2. Apply all ordered migrations using the deployment runbook. Do not run new application code against a database missing 0008 or summary migration 0011.
3. Configure `RATE_LIMIT_SECRET` through Worker secrets. Deploy the isolated runner separately as documented by the runner remediation.
4. Deploy all server and client changes together. Old open browser tabs submitting scores/passed flags receive validation errors; learners should refresh.
5. Inform learners that old client-scored results cannot certify a course; they must retake the final exam. Existing printable IDs did not have verification records and cannot be retroactively authenticated.
6. Confirm a new synthetic account can save a lesson, complete a practice exercise, submit a server-scored quiz, review a missed question and verify a newly issued certificate after meeting all prerequisites.

Certificate names are captured at issuance. Later profile name changes do not silently alter issued records. An operator can revoke an issuance with a parameterized administrative SQL update of `revoked=1` for that ID. Reissuance after an identity correction requires an explicit audited operator process; the unique user/course record prevents accidental duplicates.

## Rollback

A **code rollback may keep the additive schema**, but must use a build that understands verified assessments. Never roll back to the vulnerable score-accepting build or relabel legacy marks as trusted. There is intentionally no automatic destructive down migration. For a failed migration before user traffic resumes, restore the pre-cutover backup and keep the service in maintenance until the security migrations succeed. Once new results exist, use a forward repair migration; restoring an older backup loses new assessments and certificate records. Preserve controlled backups for any reversal of the practice history conversion or cleared badge records.

## Tests and evidence

`tests/assessment-security.test.ts` runs real migrated SQLite with synthetic users. The suite verifies:

- Old payload rejection, unknown targets and omission of answer keys before finalization.
- Ownership, expiry, duplicate question IDs, invalid choices and missing-answer scoring.
- Eight concurrent finalizations yield exactly one score row; replay cannot change it.
- Thirty-five concurrent issuances admit only 30 within the hourly budget.
- Browser “passed” flags reject; matching fabricated stdout remains practice-only with zero mastery.
- Stable review cards, due-time/version checks and concurrent/replayed review rejection.
- Forged historical marks and incomplete lessons cannot issue certificates.
- 70% fails, 80% qualifies, concurrent issuance creates one ID; revocation/hash inconsistency invalidates it.

Actual local run: **10/10 assessment tests passed**, plus **8/8 benefits-copy contract tests passed**. `pnpm exec vitest run tests/assessment-security.test.ts tests/benefits.test.ts` exited 0. Updated Playwright learning/practice contracts replace the obsolete 25 XP browser-pass expectation; browser coverage depends on a running application and runner. Refer to the final verification report for the combined test/build results and Worker-runtime evidence. SQLite tests alone do not prove 10,000-learner capacity.

## Remaining operational/P2 work

Measure D1 row writes, p95 submission latency and contention in staging. Tune learning limits for shared school networks; defaults are 600 learning writes/account/hour, 120 playground logs/account/hour, and 6000 requests/IP/hour in each category. The narrower 30 issued assessments and 120 practice saves/user/hour are also enforced by SQL. Load-test representative mixed workloads before expanding to 10,000 concurrent learners.

Public educational content and guest answers make this an unproctored course-completion credential. Independently verified programming mastery requires a separately designed trusted execution/grading service and, if needed, identity/proctoring controls; browser stdout cannot provide that guarantee.
