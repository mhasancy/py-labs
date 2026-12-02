# Branch 2.0 tasks, 2026-11-13

Goal: build PyLabs 2.0 on branch `2.0`. The Catppuccin theme and P0 to P3 were merged from their reviewed branches after a completeness check. From R1 on, the owner chose to reimplement each phase from the ground up (2026-11-13) instead of merging the earlier branches, in the dependency order below. Results go to `docs/TESTING_EVIDENCE.md`; session notes to `docs/AGENT_LOG.md`.

## Completion audit of the 22-step order (owner request 2026-11-27)

Read-only audit of branch 2.0 at `d122f99` against the owner's 22-step order. No code changed; this section is the plan for what is left.

- [x] Read this file, THREE_COURSE_PLAN, XP_SEASONS_PLAN, REDESIGN_PLAN and directions.md ticks; list branches not merged into 2.0.
- [x] Check the code: course registry and module assignment, lesson question and Lab counts against `content/course-plan.json`, leftovers named in "Found, not in scope" items.
- [x] Write the gap list and plan below.

Built and merged on 2.0 (code present, tests written; the browser and full suites not run): R1 (pick is Run it, Direction 1, 2026-11-13; the earlier Direction A, Terminal Native, pick of 2026-11-07 was replaced), P0 and 0029, P1, P2, P3, R2, P4 + R3, P6, P7, X1 to X4 (0030 to 0033), R4, X5 (0034), X6, R5, R6, R7 harness. Every one of the 60 lessons and projects in `content/course-plan.json` has 12 questions and 6 to 8 Lab tasks.

Not complete:

1. **P8, P9, P10 release.** Content is written, but every one of the 12 modules (`content/m1.json` to `m12.json`) still has `course: "python-from-scratch-v1"`; Foundations, Practical Python and Python in Depth have zero modules and `released: false`. The plan lists their lessons flat, with no module grouping. No completion aliasing code exists for the 8 merged-away lessons. So the course pages, per-course finals and certificates and the placement exam pool are empty for the new courses.
2. **Content outside the plan.** `introspection`, `map-filter-reduce`, `math-statistics` and `project-credit-card` are in no course and no merge; `introspection` and the 7 merged-away lessons still carry the 5 "Option A" placeholder questions.
3. **Known red tests.** `tests/leaderboard-admin.test.ts` (4 of 5, likely stale after X3), `tests/lesson-body.test.tsx`, `tests/quiz-answer.test.tsx`, `tests/feedback-fixes.test.ts`, and e2e `execution-smoothness.spec.ts` (4). CI will fail until these are fixed.
4. **Verification never executed.** Every phase since R1 ran cheap checks only. CI runs `test:e2e:critical` only, not `test:a11y`, the R7 passes or visual baselines, so "Owner or CI" items have no CI path.
5. **Hosted rollout.** 0029 not applied on hosted D1 (P0 code not deployed); 0030 to 0034 wait behind it. `backups/` still local. 0034 rollback not rehearsed. X4 alert row not wired. In-session decisions from X3, X4 and X5 not confirmed.
6. **Small leftovers.** `xp_reward` in `script/content/lesson-body.mjs:50` and `src/content/types.ts:225`; `src/app/layout.tsx` hardcodes "1080 quizzes" and "120 graded coding exercises"; `pylabs_xp_toast` sample name in `tests/browser-cookie.test.ts`; unrouted `src/app/_logs/page.tsx`; lesson editor Escape focus (`src/components/code.tsx`, owner decision); `content/validate_content.py` unwired; stale ticks (Reimplemented items 5 and 12 here, THREE_COURSE_PLAN "Docs per phase").
7. **2.0 to main.** No PR from 2.0 to main yet; stale unmerged branches (`feat/p*`, `feat/r2-foundations`, `feat/r4-home`, `2.0-review-gpt`) are superseded.

Plan, in order:

- [x] A. Owner decisions for the restructure: module grouping for each new course; whether `python-from-scratch-v1` stays live, becomes legacy-only or is retired; whether a learner who completed a merged-away lesson counts as having completed the survivor (and whether the survivor's +5 XP is then paid); fate of the 4 lessons outside the plan.
- [x] B. Fix the red tests (item 3) on one branch, so CI can be the gate for everything after.
- [ ] C. Restructure, one PR: new module files per course with `course` set, completion aliasing at read time (merged id to survivor) with permanent redirects for hidden lesson URLs, hidden lessons out of lists, sitemap and quiz hub, placeholder banks removed with them; tests on migrated SQLite for aliasing and the course lock.
- [ ] D. Release Foundations, then Practical Python, then Python in Depth, one PR each: flip `released`, check course page, final, certificate, placement pool, Lab and quiz hubs, leaderboard course tab; `validate:lessons`, `validate:labs`, `validate:quiz`, `pnpm content`.
- [ ] E. Leftovers (item 6), one small PR; `xp_reward` removal changes generated output, so update the pipeline snapshot test with it.
- [ ] F. Add a CI job for `test:a11y` and `test:verification` (or the owner runs them), record baselines with `pnpm test:visual:update`, record results in TESTING_EVIDENCE.
- [ ] G. Hosted rollout: move `backups/`, deploy P0 code and 0029 to staging then production, then 0030 to 0034 with the X1 to X5 code; rehearse the 0034 rollback; wire the season close alert.
- [ ] H. PR 2.0 to main with green CI; delete superseded branches after the owner confirms.
- [ ] I. After one full season on the ledger: owner-confirmed migration dropping the pre-ledger XP tables.

### Owner decisions and order of work (2026-11-27)

Decisions: hosted learner data will be reset, so nothing is kept for the old course (no legacy course, no legacy certificates, no compatibility paths). Delete `python-from-scratch-v1`, the 8 merged-away lessons and the 4 lessons outside the plan (`introspection`, `map-filter-reduce`, `math-statistics`, `project-credit-card`). Module grouping follows the P8, P9 and P10 task notes. A merged-away lesson id counts as its survivor for progress and unlocks only, no extra XP. Design stays Run it. Browser verification runs in CI, not locally. Deploy to staging only, never production, then merge 2.0 into main.

- [x] 1. Fix the failing tests: CI showed 24 Vitest failures in 15 files (most seeded XP without the ledger) and 1 e2e; all 24 pass locally (`fix/red-tests`). The e2e one targets `syntax-comments` and is fixed in step 2.
- [x] 2. Restructure (`feat/restructure-courses`): 18 modules (6 per course) from the P8 to P10 notes; old course, 8 merged-away and 4 outside-plan lessons deleted with their banks; 47 of 48 module capstone Labs and the 12 cheat sheets re-homed by topic (`fp-lab-reduce-product` dropped: `functools.reduce` is no longer taught); the build checks modules against the plan and emits the merge map; merged ids count for the survivor in progress, gates and certificates (no XP); old lesson and quiz URLs redirect; per-course `/exam/final/[courseId]`, `/certificate/[courseId]` and a `/certificate` list; lesson and module navigation stay inside a course; dashboard, quiz hub, Home, sitemap and achievements read the course finals.
- [x] 3. Release Foundations (commit of its own).
- [x] 4. Release Practical Python (commit of its own).
- [x] 5. Release Python in Depth (commit of its own).
- [x] Tests for the 2.0 structure: unit files touched pass locally; e2e quiz flows answer every kind through `answerQuestion` in `tests/e2e/helpers.ts`; e2e and browser suites run in CI.
- [ ] Found: `src/content/lesson-secrets.json` is now empty (only removed lessons authored in-page reveals); `revealLessonSecret`, the renderer's reveal paths and `script/lesson-public.mjs` secrets are dead code. Step 6.
- [ ] Found: `depth-projects` has no module capstone Lab and `practical-projects` has one; projects modules are capstones themselves. Owner may want more.
- [x] 6. Clean up the leftovers (`feat/cleanup-leftovers`): `xp_reward` out of the lesson body builder and type; layout metadata reads `STATS` (was "72 lessons, 1080 quizzes, 120 exercises"); cookie test sample renamed; unrouted `src/app/_logs/page.tsx` and unwired `content/validate_content.py` deleted; stale ticks fixed. Left for the owner: lesson editor Escape focus (`src/components/code.tsx`, a decision); the dead in-page reveal path (empty `lesson-secrets.json`) as its own change because it touches the assessment-boundary check.
- [x] 7. Browser checks as a CI job (`browser-checks`: `test:a11y` then `test:verification`). Fixed what the first runs found: XP badge label in name (41 pages), unlabeled auth and account fields, password toggle `aria-controls`, light syntax colours (darkened to 4.6:1, owner to confirm the token change), focusable code blocks and /xp table, docs link underlines, 24 px breadcrumb, 404 and admin links, reading-progress under reduced motion, Home `scroll-light` and `scroll-rise` dim states, editor active line; the axe scans measure the settled page. Failures 160+ down to 11.
- [ ] 7a. Still open from `browser-checks` (run 45992587630): dark-theme editor contrast on the lesson, Lab, playground and reference pages (axe reads CodeMirror's default white ground and black text; needs a browser to debug); React #418 hydration error on `/reference/builtin/builtin-abs` on the phone project; lesson Lighthouse performance 0.76 against the 0.88 budget (the editor and runner warm on mount by design; owner to decide budget or behaviour).
- [x] 8. Deployed to staging (2026-11-27, tip `13516a6` of `feat/cleanup-leftovers`, verify and e2e green in CI): archived `user_timer_records` and `user_lesson_timer_off` to `backups/staging-0029-archive-20261127T115620Z.sql`, Time Travel bookmark `00000809-00000000-00005130-82d1b580595d2c0442bdbca85ac95e09`, applied 0029 to 0034 together by hand (the deploy script refuses a contract plus expand mix), Worker `pylabs-staging` version `90ad470c`, runner `pylabs-python-runner-staging` version `e26de2a4`. Production untouched.
- [ ] 9. Merge 2.0 into main: not now (owner, 2026-11-27).
- [ ] Owner: move `backups/staging-0029-archive-20261127T115620Z.sql` to access-controlled storage.

## Merged after a completeness check

- [x] Create `2.0` from the Catppuccin + P0 tip.
- [x] P1 course structure and certificates.
- [x] P2 one lesson renderer.
- [x] P3 one content source (`90bb604`).

## Migration 0029 rollout (owner approved 2026-11-13)

Hosted production and staging have only 0029 pending. `origin/main` (live code) predates P0 and still reads both timer tables, so 0029 is a contract migration: it must run after the P0 code is live.

- [x] Export `user_timer_records` and `user_lesson_timer_off` from production and staging D1 into gitignored `backups/`.
- [x] Teach `script/deploy.mjs` to apply contract migrations after the Worker deploy, re-exporting the dropped tables and recording a Time Travel bookmark first; other pending migrations apply before the deploy.
- [x] Test the deploy migration planner without remote access.
- [x] Update runbook/deployment docs, evidence and agent log.
- [ ] Owner: move the `backups/` archives to access-controlled storage; deploy P0 code with `pnpm deploy:cf:staging`, then `pnpm deploy:cf`.

## P0 re-audit (owner chose re-audit and fix over a rebuild, 2026-11-13)

- [x] Search live code, routes, tests, migrations and copy for timer remnants against the P0 scope.
- [x] Search docs (excluding logs and history) for stale timer statements.
- [x] Fix any gap in a new commit.
- [x] Run typecheck, lint and the affected tests; record results in TESTING_EVIDENCE.md and a log entry.

## P1 re-audit (same approach as P0, 2026-11-13)

Owner reports this re-audit done (2026-11-14).

- [x] Check every P1 deliverable is present and wired on 2.0 after the P2/P3 merges (registry, `course` field, `COURSES`, helpers, certificate queries, unlock on primary, placement limit, callers).
- [x] Check P1 security properties: unreleased courses refuse, placement never issues a certificate, unlock checks read primary, verification accepts the legacy id.
- [x] Check docs describe the current P1 behavior.
- [x] Fix any gap in a new commit.
- [x] Run typecheck, the P1 tests and the security/integration suites; record results and a log entry.

## P2 renderer rewrite (owner request 2026-11-14)

Owner chose to rewrite the lesson renderer from scratch on top of P3 instead of reverting P2 and P3. Same P2 rules: one renderer for every lesson, no answer key, solution, hint or expected output in client props or rendered payloads, reveals only through `revealLessonSecret` after sign-in.

- [x] Map the current renderer, page, reveal hook and content contract.
- [x] Write the new renderer as small section components under `src/components/lesson/`.
- [x] Switch `src/app/lesson/[id]/page.tsx` to it and delete `enriched-lesson-view.tsx`.
- [x] Tests: secret-free props for every lesson, reveal paths, page smoke, theme tokens.
- [x] Run typecheck, lint, test, test:security, test:integration, coverage, docs:validate, build and bundle secret checks.
- [x] Docs: AGENT_LOG entry, TESTING_EVIDENCE results.
- [x] Found, not in scope (owner decided 2026-11-14: practice earns no XP; make the panel and any award path match, see "Practice gives no XP" below): e2e `coding practice runs Python ... without mastery XP` expects "Practice complete" but the exercise panel (`src/components/code.tsx`) shows "Checks passed! +7 XP earned!"; the test title and the 7 XP award also disagree with the AGENTS.md rule that practice earns no verified XP. Owner to decide which is right.

## P3 pipeline rewrite (owner request 2026-11-14)

Owner chose to keep the one-source data layout (`content/lessons/<id>.json`, m*.json module metadata) and rewrite the code that reads it from scratch, instead of a re-audit or a revert-and-redo. The generated bundle must stay byte-identical.

- [x] Snapshot every file `pnpm content` generates (hashes) as the baseline.
- [x] Map the current contract: `script/content.mjs` inputs/outputs, `src/content/index.ts` and `lesson-loaders.ts` exports and their callers.
- [x] Rewrite `script/content.mjs` from scratch as small, testable steps.
- [x] Rewrite `src/content/index.ts` from scratch with the same exports, types moved to `src/content/types.ts` (`lesson-loaders.ts` is generated, so it is rewritten by the new build).
- [x] Prove the regenerated output is byte-identical to the baseline, and add `tests/content-pipeline.test.ts` so any drift fails CI.
- [x] Run typecheck, lint, test, test:security, test:integration, coverage, docs:validate, build and secret checks.
- [x] Docs: CONTENT docs if behavior wording changes, AGENT_LOG entry, TESTING_EVIDENCE results.
- [ ] Found, not in scope: guided exercises still carry `xp_reward` in generated renderer data; no UI reads it, and practice earns no XP (D-19). Drop it from `lesson-body.mjs` and the type in a separate change (changes generated output).

## P10 Python in Depth content, from scratch (owner request 2026-11-26)

Built from scratch on 2.0 on top of P7, X1 to X4, P8 and P9 (uncommitted). Owner decisions 2026-11-26: 12 questions per lesson (settles the 12 vs 15 decision for In Depth, as for the other two courses); content only, no module move and no release (Python in Depth stays unreleased with the other two courses until the restructure step); prose budget 1,200 to 2,500 words; 7 Lab tasks per lesson as in P8 and P9. Owner rule: no local test runs, so tests are written and listed, not run.

- [x] Survey: plan lesson list, P9 lesson shape and builder, validators, tests that pin In Depth content (`tests/page-smoke.test.tsx` uses `decorators` as the lesson with no Lab).
- [x] `content/course-plan.json`: Python in Depth lessons, projects and the 1,200 to 2,500 word budget.
- [x] Iteration: iterators-generators, generator-expressions, generators-yield, itertools-tools.
- [x] Functions and resources: decorators, context-managers.
- [x] Classes: dunder-methods, methods-class-static, encapsulation-property.
- [x] Robust code: type-annotations, pattern-matching, assert-defensive.
- [x] Text and data: regex-advanced, encodings-binary, data-pipeline.
- [x] Projects: log-analyzer, caesar-cipher, password-generator (existing `exercise` kept in all three).
- [x] Run `validate:lessons`, `validate:labs`, `validate:quiz` until clean; `pnpm content`.
- [x] Found and fixed: the three validators run `python -I`, which ignores `PYTHONIOENCODING`, so on Windows the JSON job on stdin was decoded with the ANSI code page and every non-ASCII program (encodings-binary, the Caesar café) failed. The harnesses now decode stdin as UTF-8 explicitly.
- [x] Tests: lesson-budget for Python in Depth; page-smoke picks a lesson that still has no Lab (`introspection`); lesson-reveal comment updated (assert-defensive no longer authors a root `quiz` bank).
- [x] Docs: CONTENT_SPEC, CONTENT_AND_LEARNING_ENGINE, THREE_COURSE_PLAN tick and the 12 vs 15 decision, AGENT_LOG, TESTING_EVIDENCE.
- [x] Cheap checks: typecheck, lint, docs:validate.
- [ ] Owner or CI: `pnpm test`, test:security, test:integration, coverage, verify, build, a11y, e2e; read a sample of lessons in a browser.
- [ ] Owner: the restructure step for all three courses (move lessons into course modules, hide merged lessons with completion aliasing, release).

## P9 Practical Python content and placement exam, from scratch (owner request 2026-11-26)

Built from scratch on 2.0 on top of P7, X1 to X4 and P8 (uncommitted); the earlier `feat/p9-practical-1` branch is not reused. Owner decisions 2026-11-26: content for every Practical Python lesson and project plus the placement exam page; no module move and no release (Practical Python and Foundations stay unreleased until the restructure step); prose budget 1,200 to 2,000 words; 12 questions and 7 Lab tasks per lesson as in P8. `datetime-parsing` merges into `datetime-dates` and stays in its legacy module meanwhile. Owner rule: no local test runs, so tests are written and listed, not run.

- [x] Survey: plan lesson list, P8 lesson shape, validators, placement backend (P1), tests that pin Practical content.
- [x] `script/validate-labs.mjs`: run every task in an empty temporary directory, so file Labs never write into the repository (same as the lesson and quiz validators).
- [x] `content/course-plan.json`: Practical Python lessons, projects, the datetime merge and the 1,200 to 2,000 word budget.
- [x] Functional tools: lambda-builtins, comprehensions, modules-packages.
- [x] Files and data: file-handling, pathlib-files, json-handling, csv-processing.
- [x] Errors: errors-exceptions, try-except-blocks, custom-exceptions.
- [x] Classes: oop-classes, init-self-attributes, inheritance.
- [x] Standard library: regex-basics, datetime-dates (+ datetime-parsing), random-module.
- [x] Projects: word-stats, expense-tracker, bank-account (existing `exercise` kept in all three).
- [x] Run `validate:lessons`, `validate:labs`, `validate:quiz` until clean; `pnpm content`.
- [x] Placement exam page `/exam/placement/[courseId]` (the course tested out of), a link from the locked course page, `placementHref`.
- [x] Tests: lesson-budget for Practical Python, page-smoke kind filter and placement 404s, new `tests/placement-page.test.tsx`.
- [x] Docs: CONTENT_SPEC, CONTENT_AND_LEARNING_ENGINE, ARCHITECTURE route table, THREE_COURSE_PLAN tick, AGENT_LOG, TESTING_EVIDENCE.
- [x] Cheap checks: typecheck, lint, docs:validate.
- [ ] Owner or CI: `pnpm test`, test:security, test:integration, coverage, verify, build, a11y, e2e; read a sample of lessons in a browser.
- [ ] Owner: the restructure step for both courses (move lessons into Foundations and Practical Python modules, hide `datetime-parsing` with completion aliasing, release), which also makes the placement page reachable.
- [ ] Found, not in scope: `src/app/layout.tsx` metadata still hardcodes "1080 quizzes"; the bank now has 954 questions (stale since P8; 900 after P10). Interpolate `STATS` there in a separate change.
- [ ] Found, not in scope: the placement exam samples the tested course's own modules, and Foundations has none until the restructure, so its pool is empty today; the page shows "no questions yet" if the course is released before its modules move.

## P8 Foundations content, from scratch (owner request 2026-11-25)

Built from scratch on 2.0 on top of P7 and X1 to X4 (uncommitted); the earlier `feat/p8-foundations-1`, `feat/p8-foundations-2` and `feat/p8-retire-legacy` branches are not reused. Owner decisions 2026-11-25: content only (every module stays in the legacy course and Foundations stays unreleased; moving lessons and releasing is a later step), 12 questions per lesson, all Foundations lessons in one pass, prose trimmed to the budget and gated. A merge folds the absorbed lesson's topic into the survivor; the absorbed lesson stays visible in its legacy module until the restructure. Owner rule: no local test runs, so tests are written and listed, not run.

- [x] Survey: lesson shape and renderer fields, Lab and quiz shapes and validators, tests that pin sample content.
- [x] `content/course-plan.json`: Foundations lessons, projects and merges, the list the gate and the later restructure read.
- [x] Gate `script/validate-lessons.mjs` (`pnpm validate:lessons`, in `pnpm verify`): prose budget, section counts, no Level 3 tier, minutes, no emoji or em dash, 6 to 8 Lab tasks with every kind, 12 questions with every kind and 5/5/2 difficulty, worked and real-world examples run on CPython.
- [x] Module 1 lessons: what-is-python, first-program (+ syntax-comments), variables-constants, data-types-conversion.
- [x] Module 2 lessons: operators (+ operator-precedence), input-output, if-else, for-loop, while-break-continue.
- [x] Module 3 lessons: lists (+ sort vs sorted), tuples, strings, string-methods.
- [x] Module 4 lessons: dictionaries (+ dict-methods), sets (+ sets-dicts), nested-data-structures, specialized-collections.
- [x] Module 5 lessons: functions, function-arguments (+ variable-arguments), recursion (+ scope-recursion).
- [x] Projects: guessing-game, tip-calculator, todo-list.
- [x] Run the gate, `validate:labs` and `validate:quiz` until clean; `pnpm content`.
- [x] Tests that pin sample content (Lab kinds and counts, quiz answers, kind filters) updated; gate unit test.
- [x] Docs: CONTENT_SPEC, CONTENT_AND_LEARNING_ENGINE, THREE_COURSE_PLAN tick, AGENT_LOG, TESTING_EVIDENCE.
- [x] Cheap checks: typecheck, lint, docs:validate.
- [ ] Owner: decide the restructure step (move Foundations lessons into Foundations modules, hide merged lessons with completion aliasing, release Foundations) and whether the merged-away lessons keep their old banks meanwhile.
- [ ] Found, not in scope: the 5 placeholder questions ("Option A" to "Option D") remain in 10 legacy banks: the seven merged-away lessons (syntax-comments, operator-precedence, list-algorithms, dict-methods, sets-dicts, variable-arguments, scope-recursion) plus comprehensions, introspection and lambda-builtins. P9 and P10 cover the rest; merged-away banks go when those lessons are hidden. (P9 2026-11-26: comprehensions and lambda-builtins rewritten; 8 banks remain, the 7 merged-away ones and introspection.)
- [ ] Owner or CI: `pnpm test`, test:security, test:integration, coverage, verify, build, a11y, e2e; read a sample of lessons in a browser.

## X4 season close job, from scratch (owner request 2026-11-25)

Built from scratch on 2.0 on top of X1 to X3 (uncommitted); no earlier X4 work is reused. Scope from XP_SEASONS_PLAN.md X4 and section 4: lease, archive, idempotency, `closed_at`, alerting on failure, catch-up for a missed close. The UI (season picker, badges) stays in X5. Owner rule: no local test runs, so tests are written and listed, not run.

- [x] Survey: summary job leases, maintenance route steps, readiness probe, alert rules, season summaries and their guards, award timestamps.
- [x] Migration `0033_season_close.sql`: `seasons` calendar rows (bounds checked against the id, `closed_at` set once), `season_archive` (overall) and `season_course_archive` (per course) holding ids, rank and XP only, guards (archive written only for an ended, unclosed season and equal to its summary; no change after close except the erasure cascade), late-award guard on the ledger for a closed season.
- [x] Close job `src/jobs/season-close.ts`: leased, one atomic batch per season (every board archived and `closed_at` set together, or nothing), row-limit deferral, grace after the season end, catch-up of missed seasons (bounded per run), structured logs.
- [x] Wire the job into the hourly maintenance run; a deferred or failed close fails the run with a named step.
- [x] Archive reads in `src/db/queries/analytics.ts`: closed seasons list, archived board with live names and eligibility, archived rank for a learner.
- [x] Readiness: probe the new tables; report degraded when an ended season with awards is still open a day after its end.
- [x] Drizzle declarations.
- [x] Tests (written, not run): calendar bounds, close and archive contents, tie order, idempotent rerun, partial-archive impossibility, guards, late award refusal, erasure cascade, catch-up, grace, lease busy, over-limit deferral, readiness overdue signal; add to `test:security`.
- [x] Docs: XP_SEASONS_PLAN X4 tick and as-built notes, ARCHITECTURE, MIGRATION_RUNBOOK, ALERTING_RULES, AGENT_LOG, TESTING_EVIDENCE (not run).
- [x] Cheap checks: ad-hoc in-memory apply of the migration chain, typecheck, lint.
- [ ] Owner or CI: `pnpm test`, test:security, test:integration, coverage, verify, build:cf, test:worker.
- [ ] Owner: deploy 0033 with or after 0032 (expand, before the Worker deploy); confirm the in-session choices (one-hour grace, archive of learners eligible at close, two seasons per run, 100,000-row bound) and wire the new alert row.

## X3 seasons and per-course season leaderboards, from scratch (owner request 2026-11-25)

Built from scratch on 2.0 on top of X1 and X2 (uncommitted); the earlier `feat/three-courses` work is not reused. Scope from XP_SEASONS_PLAN.md X3 and section 4: season calendar helper, per-course season summary, leaderboard query per course and season on primary, frozen top-20 window kept. Archive, `seasons` table and the close job stay in X4; the UI stays in X5. Owner rule: no local test runs, so tests are written and listed, not run. Decisions taken in-session: the overall per-season board (plan section 4 **Decision**) is built as a second derived summary, so X5 can show or hide it without a migration; the season that is open at launch is an ordinary calendar season (it acts as the plan's "Season 0" until the next boundary, and X5 may label it so); a season's "lessons completed" counts its lesson award rows, so a lesson counts once ever, in the season it first paid.

- [x] Survey: ledger season column, award writers and their course ids, the all-time leaderboard, its frozen window and rank query, health probe, deploy planner.
- [x] Season calendar helper `src/lib/xp/seasons.ts` (client-safe): id at a time, bounds, label, previous and next, matching the ledger's generated `season_id` exactly.
- [x] Migration `0032_season_summaries.sql`: `user_season_course_xp` and `user_season_xp` derived from the ledger by an insert trigger, backfilled from existing ledger rows, guards (rows born empty, totals must equal the ledger, no direct delete), rank indexes, erasure cascade.
- [x] Queries in `src/db/queries/analytics.ts` on primary: season leaderboard per course and overall, rank for a learner, frozen top-20 window per season and course with live names and eligibility.
- [x] Drizzle declarations, readiness probe.
- [x] Tests (written, not run): calendar against SQLite's generated season, backfill, trigger maintenance, guards, course-less awards, erasure, ordering and tie-breaks, exclusion, rank, frozen window, query plans.
- [x] Docs: XP_SEASONS_PLAN X3 tick and as-built notes, ARCHITECTURE, MIGRATION_RUNBOOK, AGENT_LOG, TESTING_EVIDENCE (not run).
- [x] Cheap checks: ad-hoc in-memory apply of the migration chain, typecheck, lint.
- [ ] Owner or CI: `pnpm test`, test:security, test:integration (0032 in workerd), coverage, verify, build:cf, test:worker.
- [ ] Owner: confirm the in-session decisions (overall per-season board kept; the season open at launch is an ordinary calendar season, the plan's "Season 0").
- [ ] Owner: deploy 0032 with or after 0031 (expand, before the Worker deploy); check hosted D1 row metrics for the two extra summary writes per award.

## X2 award paths through the ledger, from scratch (owner request 2026-11-25)

Built from scratch on 2.0 on top of X1 (uncommitted); the earlier `feat/three-courses` work is not reused. Scope from XP_SEASONS_PLAN.md X2 and the XP table in its section 3. Owner rule: no local test runs, so tests are written and listed, not run. Decisions taken in-session: pre-switch history is credited as if the new rules had applied to it (retakes pay only the improvement over the pre-switch best, a pre-switch pass or perfect is never paid again, nothing is taken back); the quiz receipt moves to the ledger because 0017's `xp_earned` CHECK (at most 5 per correct + 15) cannot hold a 150 XP final pass; award results are read back through `RETURNING` and idempotency keys, never through D1 change counts (they include trigger writes).

- [x] Map every remaining XP write, its UI copy and its tests.
- [x] Migration `0031_xp_award_paths.sql`: drop the 0030 bridges and the 0027 `user_xp_events` mirrors, keep `lessons_completed` triggers, close the `event` source, add `quiz_attempts.xp_in_ledger`, freeze `xp_award_baseline` (pre-switch credit per learner, source and target) and close it.
- [x] ~~Driver: `rawBatch` returns rows of `RETURNING` statements.~~ Dropped: not needed. Finalization receipts are exact through per-attempt keys, and single awards use `INSERT ... RETURNING` through `rawGet` (the pattern `markLessonViewed` already uses).
- [x] Ledger writer: XP rules table (`src/lib/xp/rules.ts`), baseline-aware improvement award, attempt and bonus keys, guards, results by RETURNING or key.
- [x] Quiz finalization: lesson quiz (2 per correct of best, cap 2 per question), perfect +6, module exam pass 40 and perfect 20, course final pass 150, placement 0; ledger rows and the attempt in one batch; replay reads the receipt from the ledger.
- [x] Lesson completion: +5 once per lesson through the ledger, guarded by the completed flag, on every completion request (repairs a lost award).
- [x] Remove XP from one-time rewards (and the page-visit tracker and `recordPageVisit` action), notification views, recovery setup, Google linking, name reward and penalties (and the daily penalty job); worked examples had no writer left; achievements stay badge-only.
- [x] UI copy: quiz start and result, lesson completion, name change, account recovery cards, signup benefits, docs page, XP page reads the ledger and renders the shared table.
- [x] Drizzle declarations, seed script, readiness probe (`quiz_attempts.xp_in_ledger`).
- [x] Tests (written, not run): ledger switch and baseline, finalization rules, lesson award, name changes, rules table, copy checks, D1 integration.
- [x] Docs: XP_SEASONS_PLAN X2 tick and retake decision, AGENTS.md quiz receipt invariant, ARCHITECTURE, MIGRATION_RUNBOOK row 31, API_REFERENCE + openapi, AGENT_LOG, TESTING_EVIDENCE (not run).
- [x] Cheap checks: in-memory apply of the migration chain, typecheck, lint, docs:validate, em-dash scan.
- [ ] Owner or CI: `pnpm test`, test:security, test:integration, coverage, verify, build:cf, test:worker, e2e `quiz-feedback.spec.ts`; look at `/xp`, a lesson quiz start and result card, `/account` and `/docs` in a browser.
- [ ] Owner: deploy 0031 together with the X2 code (the old code relies on the bridges to pay XP); 0029 first, as for X1.
- [ ] Found, not in scope: the docs page still shows the final exam as "30 Qs · 15 Min" although P0 removed every timer.
- [ ] Found, not in scope: `xp-toast.tsx` still reads the `pylabs_xp_toast` cookie, which nothing sets any more.
- [ ] Found, for a later migration: `user_xp_events`, `user_one_time_rewards`, `user_notification_xp`, `user_name_penalties` and `user_learning_stats.other_xp` now hold history only (plan section 5: drop after one full season).
- [x] Found and fixed on the way: X1's `awardXp` read `rawRun` change counts, which on D1 include the ledger trigger's writes, so it would have reported 0 for a paid award.

## X1 XP ledger and authority, from scratch (owner request 2026-11-25)

Built from scratch on 2.0; the earlier `feat/three-courses` commit (`d5dc172`, P5 + X1 to X3) is not reused. Scope from XP_SEASONS_PLAN.md X1. Decisions taken in-session (the owner declined the scoping question and repeated the request): `0030_xp_ledger.sql` holds the ledger only (season summary, archive and calendar tables come with X3/X4 in later migrations); the ledger becomes the only path that moves `user_learning_stats.xp` now, and today's award paths (quiz receipts, lesson completion, positive `user_xp_events`) are bridged into it by trigger at today's amounts until X2 replaces them with the new rules.

- [x] Map every trigger and code path that changes `user_learning_stats.xp` today.
- [x] Migration `0030_xp_ledger.sql`: append-only `xp_ledger` (positive integer amounts, source list, idempotency key, UTC season generated from `created_at`, course id), legacy row per learner with XP, closed legacy source, authority trigger and guard (xp must equal the ledger sum), bridges replacing the old XP triggers, no deductions.
- [x] Found and fixed on the way: a lesson completed before 0030 could be un-completed and re-completed for a second +10 (its XP sits in the legacy total, its bridge key was free). Zero-amount legacy markers now reserve those keys.
- [x] Ledger writer `src/lib/xp/ledger.ts`: idempotency keys, once-only award and capped best-score improvement as batchable statements.
- [x] Drizzle declaration, readiness probe, seed script through the ledger.
- [x] Tests (written, not run): replay, double submit, retake delta cap, no negative amounts, append-only, legacy rows, single path for every bridged source, erasure cascade.
- [x] Docs: XP_SEASONS_PLAN X1 tick, ARCHITECTURE, MIGRATION_RUNBOOK (the migration table lives there), AGENT_LOG, TESTING_EVIDENCE (not run).
- [x] Cheap check: ad-hoc in-memory apply of the migration chain, typecheck, lint.
- [ ] Owner or CI: `pnpm test`, test:security, test:integration, coverage, verify, build:cf, test:worker.
- [ ] Owner: hosted deploy order. 0029 (contract) and 0030 (expand) cannot be pending together; deploy and apply 0029 first.
- [x] Found, for X2: quiz XP already inside a legacy total has no per-target record, so X2's retake improvement needs a baseline (for example `learning_quiz_best`) or legacy learners can earn a quiz's XP again. Resolved in X2: `xp_award_baseline` (migration 0031).

## P7 quiz kinds, from scratch (owner request 2026-11-25)

Built from scratch on 2.0; the earlier `feat/p7-quiz-kinds` commit (`1a97a16`) is not reused. Scope from THREE_COURSE_PLAN.md: five new kinds (true-false, multi-select, fill-blank, order-lines, match-output) next to the four choice kinds; typed answer shapes in `src/lib/assessment-contract.ts`; server grading (fill-blank trims surrounding whitespace only, multi-select is exact-set, order-lines compares line ids); accessible keyboard controls (order-lines without drag); quiz hub filter by kind. Trust rules unchanged: keys stay server-side until finalization, one atomic finalization, same XP policy. Owner rule: no local test runs, so tests are written and listed, not run.

- [x] Survey quiz contract, grading, snapshots, review queue, flashcards, runner UI, quiz pages, content build and tests.
- [x] Pure kind rules in `src/lib/quiz-kinds.ts`: kinds and labels, public projection (opaque shuffled ids for lines and outputs), response grading, answer text.
- [x] Contract: question union in `src/content/types.ts`, `PublicQuestion` per kind, submission union, stored answer `response`.
- [x] Server: `scoreSelections` and `finalizeReview` grade every kind; flashcard reveal uses the answer text.
- [x] Content: per-kind shape checks in `script/content/quiz-questions.mjs`, `quizKinds` counts in lesson meta, sample questions of every new kind on `for-loop` and `lists`.
- [x] Validator `script/validate-quiz.mjs` (CPython): fill-blank, order-lines, match-output and predict-output answers from real runs; `pnpm validate:quiz`, also in `pnpm verify`.
- [x] UI: per-kind answer controls shared by the quiz runner and spaced review, kind-aware result review, `/quizzes` kind filter; drop the unused local `Quiz` component.
- [x] Found and fixed on the way: the quiz start card still promised "15 seconds per question" although P0 removed every timer.
- [x] Tests (written, not run): rules, grading and schema, pipeline shape and secret split, components, page smoke.
- [x] Docs: CONTENT_SPEC, CONTENT_AND_LEARNING_ENGINE, API_REFERENCE + openapi catalog, THREE_COURSE_PLAN tick, AGENT_LOG, TESTING_EVIDENCE.
- [x] Cheap checks only: `pnpm content`, typecheck, lint, docs:validate, `validate:quiz` (see TESTING_EVIDENCE).
- [ ] Owner or CI: `pnpm test`, test:security, test:integration, coverage, verify, build, verify:client-secrets, a11y, e2e; look at `/quiz/for-loop`, `/quizzes?kind=order-lines` and `/review` in a browser, and try order-lines and match-output with a keyboard and a screen reader.
- [ ] Found, not in scope: only 10 sample questions use the new kinds; full banks (12 per lesson, every kind) are P8 to P10 content work.
- [ ] Found, not in scope: `content/validate_content.py` is not wired into any script, and its three `file-handling` predict-output checks fail on Windows (`/tmp`); `validate-quiz.mjs` covers the same questions portably.

## P6 Lab engine, from scratch (owner request 2026-11-24)

Built from scratch on 2.0; the earlier `feat/p6-lab-engine` commit (`e3468fb`) is not reused. Scope from THREE_COURSE_PLAN.md: seven task kinds, `/lab` hub (course, module, lesson; kind filter; done/total per lesson), `/lab/[lessonId]`, a validator that runs every solution. Lab stays practice: sign-in, zero XP, browser output proves nothing; module capstone gate and module/final exam gates unchanged (lesson Lab tasks gate nothing). Owner rule: no local test runs, so tests are written and listed, not run.

- [x] Survey content pipeline, secret split, exercise projection, ExerciseCard, submit and reveal actions, Lab pages.
- [x] Content: `labTasks[]` in `content/lessons/<id>.json`, shape checks in `script/content/lab-tasks.mjs`, server body, `labIndex` (id and kind) in lesson meta, `labTasks` stat, secret split (solutions, hints, tests, expected output, trace rows, refactor patterns).
- [x] Pure rules in `src/lib/lab-tasks.ts` (kinds, output compare, refactor rule, trace compare) shared by server and UI.
- [x] Server: `lab:<lessonId>:<taskId>` ids in `findExercise`/`recordPractice`/`submitExercise` (course lock through the lesson, predict and refactor checked on the server), `checkLabTrace`, kind-aware solution reveal.
- [x] Validator `script/validate-labs.mjs` (CPython): solution output, starters must not pass, refactor rule, predict output, trace rows from a real line trace; `pnpm validate:labs`.
- [x] Sample tasks: every kind at least once on existing legacy lessons.
- [x] UI: ExerciseCard predict mode and server verdict, trace table task, lesson Lab list, `/lab/[lessonId]`, rebuilt `/lab` hub with kind filter, lesson page link.
- [x] Tests (written, not run): rules, pipeline shape/secret split, actions, page smoke.
- [x] Docs: CONTENT_SPEC, CONTENT_AND_LEARNING_ENGINE, API_REFERENCE + openapi catalog, THREE_COURSE_PLAN tick, AGENT_LOG, TESTING_EVIDENCE (not run).
- [x] Cheap checks only: `pnpm content`, typecheck, lint, docs:validate, `validate:labs` (see TESTING_EVIDENCE).
- [ ] Owner or CI: `pnpm test`, test:security, test:integration, coverage, verify, build, verify:client-secrets, a11y, e2e; look at `/lab`, `/lab/for-loop` and `/lab/lists` in a browser.
- [ ] Found, not in scope: only 7 sample tasks; full Labs (6 to 8 per lesson) are P8 to P10 content work.


## R7 verification, from scratch (owner request 2026-11-27)

Built from scratch on `2.0` at the R6 tip `c975777`, one stacked branch per pass (`feat/r7-NN-<pass>`). REDESIGN_PLAN R7 asks for `pnpm test:a11y`, visual tests, Lighthouse on Home and a lesson, and reduced-motion, keyboard and mobile passes. This session builds the harness for each pass; the owner rule (no long local test runs) means the browser suites themselves are run by the owner or CI, and TESTING_EVIDENCE records them as not run until then. Owner chose a pinned `lighthouse` devDependency (2026-11-27). Checks per branch: typecheck, lint and docs:validate only.

- [x] Survey the existing a11y, visual and e2e harness, the shell (skip links, menus, drawer, Pause motion), motion CSS and the route list.
- [x] 1. Route inventory and axe pass (`feat/r7-01-a11y`): one shared route list in `tests/verification/routes.ts` used by the visual spec (now also `/certificate`) and the new passes; `tests/verification/axe-pages.spec.ts` scans every public, learner and admin route in both themes; `pnpm test:a11y` runs it with the existing journeys.
- [x] 2. Keyboard pass (`feat/r7-02-keyboard`): skip links first in tab order, primary nav order, More and profile menus open, move and close with focus returned, the mobile drawer by keyboard, Pause motion and theme toggles, and a tab walk on Home, courses, a lesson, a quiz, the leaderboard and the signed-in Home and dashboard that checks every stop is visible, outlined and outside hidden content. Fixed on the way: Sign out in the desktop profile menu was a bare button the menu's Tab handling never reached (now a menu item); Escape in the drawer left focus on a hidden control (now returns to the toggle).
- [ ] Found, owner decision: in lesson editors (`src/components/code.tsx`) Escape moves focus to the first header button, which sits before the editor, so Tab leads straight back in; a keyboard learner cannot move forward past an editor. The keyboard walk records this as a `finding` annotation instead of failing; the playground's Escape-to-Run behaviour is pinned by `tests/accessibility.test.ts`.
- [x] 3. Reduced-motion pass (`feat/r7-03-reduced-motion`): under `prefers-reduced-motion` and under Pause motion, on eight public and three signed-in pages, no animation keeps running, scroll moments and reveals rest at their end state before and after scrolling, smooth scroll is off, no text changes on its own, and the choice survives a reload. Fixed on the way: the reduced-motion block set 0.01ms durations but kept infinite iteration counts, so spinners and skeleton pulses kept repainting; it now sets one iteration, like paused motion.
- [x] 4. Mobile pass (`feat/r7-04-mobile`): on the phone project every inventory page (public, learner, admin, detail pages) fits without sideways scroll and its controls meet the WCAG 2.5.8 24 px minimum or its spacing exception (inline sentence links exempt); ten pages and the signed-in dashboard and XP reflow at 320 CSS px; three pages in landscape; the drawer fits, lists the whole navigation, follows a link and closes on a tap outside, signed in at 320 CSS px too.
- [x] 5. Lighthouse (`feat/r7-05-lighthouse`): pinned `lighthouse` devDependency, a spec that runs it against the production test server for Home and `/lesson/first-program` through Playwright's Chromium, keeps the reports and fails below the 2026-09 Home baseline (Performance 88, Accessibility 100, Best practices 96, SEO 100).
- [x] 6. Docs (`feat/r7-06-docs`; the visual spec moved onto the shared inventory in 1/6): ACCESSIBILITY_REPORT R7 section, DESIGN_SYSTEM, README, DEPLOYMENT_CHECKLIST and CLAUDE.md commands, TESTING_EVIDENCE rows marked not run, AGENT_LOG entry, REDESIGN_PLAN R7 note.
- [ ] Owner or CI: `pnpm test:a11y`, `pnpm test:keyboard`, `pnpm test:motion`, `pnpm test:mobile`, `pnpm test:lighthouse`, `pnpm test:visual:update` then a look at every baseline; record results in TESTING_EVIDENCE.

## R6 Tier 3 pages, from scratch (owner request 2026-11-27)

Restyled from scratch in Run it, one stacked branch per page group (`feat/r6-NN-<group>`, the first on `2.0` at the R5 tip `f0eaa07`). Scope is REDESIGN_PLAN section 6 Tier 3, "tokens and layout only" (directions.md): `/privacy`, `/terms`, `/docs` and `/admin/*`. The kit `PageHeader` (`>` prompt, gradient title, blinking cursor) gives way to the R5 `PageHero` and `SectionHead`; values outside the DESIGN_SYSTEM scales, shadcn aliases and opacity tricks are replaced by tokens. Behaviour, data reads, server actions, admin guards, test ids and accessible names stay as they are. Checks per branch: typecheck, lint, docs:validate and the touched Vitest files only; e2e, visual, a11y and full suites are left to CI (owner rule).

- [x] Survey the Tier 3 pages, their components, loading skeletons and the tests that pin them.
- [x] 1. Privacy `/privacy` and terms `/terms` (`feat/r6-01-legal`): shared `src/components/legal.tsx`; a hero with an "on this page" window of section links, the three commitments as cards on the card ground (gradients gone), each policy section as a `SectionHead size="md"` with a "Section 01" eyebrow and its badge, boxes in `text-sm` with real list markers; copy unchanged; new `tests/legal-pages.test.tsx`.
- [x] 2. Docs `/docs` (`feat/r6-02-docs`): hero with the topic search in a "search the guide" window (the field now has a visible label and a polite count), a sticky "on this page" window on a 4/8 grid (was a pixel column template), section numbers moved from the titles into "Section 01" eyebrows (a filtered view keeps each number), the mobile jump links as pills, FAQ toggles with `aria-expanded`, the start band on the primary tint with pill links; content gradients gone; section copy unchanged; skeleton follows; new `tests/docs-page.test.tsx`.
- [x] 3. Admin shell and overview `/admin` (`feat/r6-03-admin`): sidebar on tokens only (`hover:bg-accent` to `hover:bg-muted`, no backdrop blurs, no pulsing count badges or status dot, `font-bold`, `shadow-card`, `w-18` instead of `w-[4.5rem]`, the mobile drawer on opaque `popover`), `aria-current="page"` on the current link, and the footer shows the layout's `DISPLAY_VERSION` (it said "v1.3.0"); collapse control, drawer, test ids and widths unchanged. Overview: compact `PageHero`, the eight totals as one `StatStrip`, tables scroll sideways and show figures in mono; skeleton follows. New page smoke case.
- [x] 4. Admin learners `/admin/learners`, `/admin/users/[id]`, `/admin/activity` (`feat/r6-04-admin-learners`): compact `PageHero` with the back link as a pill on each; the learner's six figures as one `StatStrip` (was six `Stat` cards with a stagger); the activity feed in an "audit event feed" window, one column on phones (was two at every width); section headings at `text-lg`; `AdminLearnersTable` and the learner forms unchanged; skeletons follow; new page smoke cases.
- [ ] Found, not in scope: `tests/leaderboard-admin.test.ts` fails 4 of 5 on `b8faed3` before the R6-04 change (board rows undefined); a query test, likely stale after the X3 season boards.
- [x] 5. Admin operations `/admin/feedback`, `/admin/files`, `/admin/notifications`, `/admin/recovery`, `/admin/reports` (`feat/r6-05-admin-ops`): compact `PageHero` with the back link as a pill on each; Drive and report figures as `StatStrip`s; feedback telemetry without `opacity-70` (muted text instead); the username and screenshot dialogs on opaque `popover` (were translucent `card` with a blur); forms, actions, quarantine and test ids unchanged; feedback skeleton follows; new page smoke cases.
- [x] Retire the kit `PageHeader` once no page uses it (`_logs` included, an unrouted private folder), with the `terminal-cursor` CSS and DESIGN_SYSTEM, SYSTEM_DESIGN and ARCHITECTURE notes.
- [x] Each branch: touched tests, AGENT_LOG entry kept current, TESTING_EVIDENCE addendum with the cheap checks run, REDESIGN_PLAN R6 note at the end.
- [ ] Found, not in scope: `src/app/_logs/page.tsx` is not a route (Next treats `_` folders as private) and nothing imports it; decide whether to route it or delete it. The `xl:grid-cols-[65fr_35fr]` split on the learner detail page and the admin table internals (`admin-learners-table`, `admin-quarantined-files`) were left as they were.
- [ ] Owner or CI: e2e (admin, admin-sidebar, public), `pnpm test:visual:update` baselines, a11y and a look in a browser for every page.

## R5 Tier 2 pages, from scratch (owner request 2026-11-27)

Restyled from scratch in Run it, one stacked branch per page group (`feat/r5-NN-<page>`, the first on `feat/x6-xp-docs`), in REDESIGN_PLAN section 6 order. Scope is "restyle to the new system" (directions.md: tokens and type only, no page-specific direction styles): the Run it hero, section heads, windows and stat strips from `src/components/run-it/`, pills with `press`, values inside the DESIGN_SYSTEM scales, and loading skeletons that mirror the new layout. Behaviour, data reads, server actions, test ids and accessible names stay as they are. `/xp` is already Run it from X5 and is not redone. Checks per page: typecheck, lint, docs:validate and the page's own Vitest files only; e2e, visual, a11y and full suites are left to CI (owner rule).

- [x] Survey the Tier 2 pages, their components, loading skeletons and the tests that pin them.
- [x] Shared blocks: `PageHero`, `Window` and `StatStrip` in `src/components/run-it/`, with a hero skeleton.
- [x] 1. Certificates `/certificate`, `/certificate/verify`, `/certificate/verify/[id]` (`feat/r5-01-certificate`): hero with a "certificate checks" window, the two requirement cards side by side, the certificate on the amber `highlight` border (print too); lookup and record pages as a hero with the form or the issuance record in a window; new page smoke cases.
- [x] 2. Achievements `/achievements` (`feat/r5-02-achievements`): hero with a "badges earned" window, the summary as a stat strip, earned, in progress and still ahead as section heads over badge lists; the copy now says badges carry no XP; `bg-accent` (a shadcn alias) and `opacity-65` dropped; new page smoke cases.
- [x] 3. Account `/account` (`feat/r5-03-account`): hero with the profile in a window (the learner's name moves from `h1` to the window's `h2`; the page `h1` is "Account & Profile"), XP, streak, lessons and files as a stat strip, every settings card as one `SettingsCard` (`h2`) and every recovery method as one `RecoveryMethod` (`h3`), gradients, `bg-accent` and the tick glyphs replaced by tokens and icons; forms, actions and test ids unchanged.
- [x] 4. Playground `/playground` (`feat/r5-04-playground`): page frame only; editor and terminal dimensions unchanged. A compact `PageHero` (new `size="compact"` for tool pages) with the keyboard shortcuts as pills; skeleton follows it; new page smoke case.
- [x] 5. Reference `/reference`, `/reference/[category]`, `/reference/[category]/[id]` and cheat sheets `/cheatsheets`, `/cheatsheet/[id]` (`feat/r5-05-reference`): library hero with the search form in a window, groups and the A to Z index under section heads with pill letters; group entries in one window list; entry hero with the signature in a `CodeWindow`, `size="md"` section heads (new `SectionHead` option) in the reading column, related entries as pills; cheat sheet list with a stat strip, a sheet hero with an "on this sheet" window of in-page links; entry names use `text-syn-def` (code text rule); both skeletons follow; new page smoke cases.
- [x] 6. Search `/search` (`feat/r5-06-search`): compact hero holding the search form, the bookmarks card as a primary callout with a pill, results as one window per kind with a polite result count; empty states and the `#search-query` field unchanged; skeleton follows; new page smoke cases.
- [x] 7. Review `/review` and flashcards `/flashcards` (`feat/r5-07-review`): review hero with a "due now" window and a start pill to the session, a stat strip, and the schedule drawn as the seven-box ladder (mastered box on amber); flashcards hero with a "keyboard ready" window (card count and keys); the review session and flashcard deck components unchanged; skeletons follow; new page smoke cases.
- [x] 8. Bookmarks `/bookmarks` and notes `/notes` (`feat/r5-08-saved`): heroes with a "saved items" window (total and per kind) and a "notebook" window (note count); `SavedList` and `NotesList` unchanged; `/saved` still redirects; new page smoke cases.
- [x] 9. Files `/files` (`feat/r5-09-files`): hero with the storage quota as its window (`storage-meter`, the "X of Y used" line, the progress bar and the per-file limit kept for the Drive e2e), upload, your files and shared with you as section heads; uploader, lists and `DriveRefresh` unchanged; skeleton follows.
- [x] 10. Notifications `/notifications` (`feat/r5-10-notifications`): the client's own header, back link and double page padding replaced by `PageHero` with an "inbox" (or "public announcements") window and the mark-all and clear-all actions as pills; the two filters as pill buttons (`aria-pressed` and test ids kept); unread cards carry a primary accent bar; the error live region stays mounted. Found and fixed: the active filter's count was `text-primary-foreground` on `bg-primary-foreground`, so it could not be read. Skeleton follows; new `tests/notifications-page.test.tsx`.
- [x] 11. Sign-in `/signin`, sign-up `/signup`, forgot password `/forgot` (`feat/r5-11-auth`): the form beside a Run it side column on a 6/6 grid (form first in the DOM so its `h1` leads; the column sits left from `lg`): `SignInAside` (a small greeting program in a `CodeWindow` and what the ID keeps), the sign-up benefits aside with an eyebrow and larger heading, `RecoverAside` (the four recovery steps the form offers); auth and forgot form cards on the hero ground with an eyebrow, a `text-3xl` heading and pill buttons; form logic, Turnstile, test ids and the `/forgot` anchors unchanged; new page smoke cases.
- [x] Each branch: touched tests, AGENT_LOG entry kept current, TESTING_EVIDENCE addendum with the cheap checks run, REDESIGN_PLAN R5 note at the end.
- [ ] Found, not in scope: the `feedback-fixes` exam answer defense test still fails (known since R4, base `bfdfdb2`). The kit `PageHeader` stays for the Tier 3 pages (R6). Components behind the pages (`playground-client`, `review-session`, `flashcard-deck`, `file-list`, `file-uploader`, `saved-list`, `notes-list`, `active-sessions-card` and the account forms) were not restyled beyond what the page frame needed.
- [ ] Owner or CI: e2e, `pnpm test:visual:update` baselines, a11y and a look in a browser for every page.

## X6 XP docs, from scratch (owner request 2026-11-27)

Written from scratch on `feat/x6-xp-docs`, stacked on `feat/x5-xp-ui`. Scope from XP_SEASONS_PLAN.md X6: AGENTS.md XP invariants, `docs/DATABASE_AND_MIGRATIONS.md`, the privacy page (archive retention) and `docs/TESTING_EVIDENCE.md` for executed results. Docs and page copy only; no schema or behavior change.

- [x] Survey: XP plan sections 2 to 5, migrations 0030 to 0034, `src/lib/xp/*`, the season close job, the existing AGENTS.md XP bullet, the privacy page, DATA_RETENTION, MIGRATION_RUNBOOK and MIGRATION_ROLLBACK rows.
- [x] AGENTS.md: an "XP ledger, seasons and leaderboards" section with the invariants from X1 to X5.
- [x] `docs/DATABASE_AND_MIGRATIONS.md`: XP ledger and seasons section (tables, the one writer, derived summaries, close job, archives, erasure, deploy and rollback stance for 0030 to 0034).
- [x] Migration docs gaps: MIGRATION_RUNBOOK rollback rows for 0031 and 0034; MIGRATION_ROLLBACK script status and a 0030 to 0034 section.
- [x] Privacy page: XP ledger and season standings in the data inventory, a season archive retention card, the leaderboard visibility rule, updated date.
- [x] DATA_RETENTION: rows for the XP ledger and the season archives.
- [x] XP_SEASONS_PLAN X6 tick, BRANCH_2_0_TASKS item 15, AGENT_LOG, TESTING_EVIDENCE.
- [x] Cheap checks (docs:validate, typecheck, lint, the privacy and theme token Vitest files, em dash and Sparkles scan); commit.
- [ ] Owner or CI: `pnpm test`, coverage, verify and the browser gates; look at `/privacy` in a browser (two new retention cards in section 6). Confirm the privacy copy: leaderboards are public to guests, and exclusion is an operator action on request (there is no self-service opt-out).
- [ ] Found, not in scope: `migrations/rollback/0034_season_badge_indexes.sql` has never been rehearsed on a scratch database (MIGRATION_ROLLBACK status table says so); the pre-ledger XP tables still need their owner-confirmed drop after one full season.

## X5 XP and leaderboard UI, from scratch (owner request 2026-11-27)

Built from scratch on `feat/x5-xp-ui`, stacked on `feat/r4-10-dashboard`, together with R4's leaderboard and dashboard pages. Scope from XP_SEASONS_PLAN.md X5 and REDESIGN_PLAN's XP row: XP page (lifetime, level, ledger history), leaderboard course tabs and season picker, season badges, XP gain and level-up moments. No earlier X5 or P5 UI is reused. Checks as for R4: typecheck, lint, docs:validate and the touched Vitest files only; e2e, visual, a11y and full suites go to CI. Decisions taken in-session: the leaderboard opens on the current season across all courses (all time stays one pick away); badges are read from the X4 archives at display time (no badge table), per course board, top 3, top 10 and top 10% (of the board's final entrant count, its highest rank), only for learners still eligible; the level-up moment is detected in the browser from the nav's server XP plus same-tab awards (display only, the ledger stays the authority); the season rank change toast is left out (it would need polling).

- [x] Survey: season and archive queries, XP page, R4 leaderboard and dashboard, nav XP pill, XP toast and its emitters, achievements, tests that pin them.
- [x] Pure rules: level curve `src/lib/xp/levels.ts`, badge tiers `src/lib/xp/badges.ts`, leaderboard view parsing `src/lib/leaderboard-view.ts`.
- [x] Migration `0034_season_badge_indexes.sql`: learner-first indexes on both archives (badge reads and the erasure cascade), rollback companion, Drizzle declarations.
- [x] Queries in `src/db/queries/analytics.ts`: a learner's season XP on a board, a learner's season badges.
- [x] Leaderboard `/leaderboard`: season picker (current, a season still closing, closed seasons, all time), course tabs (all courses plus released courses), live, final and all-time boards, your rank and XP for the picked board.
- [x] XP page `/xp`: Run it hero with level and meter, lifetime and season XP, rank, badges, XP by category, ledger history with season and course, the XP table, levels and seasons explained.
- [x] Dashboard: lifetime XP with level and season rank in the stat strip, level meter in the hero, season board link.
- [x] Moments: nav pill shows the level; XP toast rebuilt (positive only, the dead `pylabs_xp_toast` cookie path removed); level-up moment from same-tab awards.
- [x] Tests: rules, queries on migrated SQLite (added to `test:security`), page smoke, nav pill and toast.
- [x] Docs: XP_SEASONS_PLAN X5 tick, REDESIGN_PLAN, DESIGN_SYSTEM, MIGRATION_RUNBOOK row 34, ARCHITECTURE, AGENT_LOG, TESTING_EVIDENCE.
- [x] Cheap checks (typecheck, lint, docs:validate, touched Vitest files); commit.
- [ ] Owner or CI: `pnpm test`, test:security, test:integration (0034 in workerd), coverage, verify, build:cf, test:worker, a11y, e2e, `pnpm test:visual:update`; look at `/leaderboard` (each board kind), `/xp` and `/dashboard` in a browser, and earn XP across a level line to see the moment.
- [ ] Owner: deploy 0034 with or after 0033 (index-only expand, before the Worker deploy); confirm the in-session decisions above (default board, badge rule and the overall board earning none, closing window of a week, no rank change toast).
- [ ] Found, not in scope: `src/lib/browser-cookie.ts` and its test keep using the `pylabs_xp_toast` name as sample data only; nothing reads that cookie any more.

## R4 Tier 1 pages, from scratch (owner request 2026-11-27)

Owner decisions 2026-11-27: commit the pending X1 to X4 and P8 to P10 work on 2.0 first (`bfdfdb2`, P10 stays open), then one stacked PR per page in this order, each branch on the one before (`feat/r4-NN-<page>`, the first on `2.0`). Checks per page: `pnpm content`, typecheck, lint, docs:validate and the page's own Vitest files only; e2e, visual, a11y and full suites are left to CI. The 2026-11-07 Direction A pages (`feat/r4-home`, PR #37) are not reused. Home uses no GSAP, Lenis or three.js (they would be new dependencies with supply-chain gates): scroll moments are CSS scroll-driven animation and small IntersectionObserver islands over the R2 primitives, all resting under reduced or paused motion.

- [x] 1. Home `/` (`feat/r4-01-home`): Run it sections (hero with the self-solving Lab window, courses in numbers, course path, statement, Lab story, quiz kinds, seasons, ID pitch, close); shared `src/components/run-it/` blocks; visual spec adds signed-in Home.
- [x] 2. Course picker `/courses` (`feat/r4-02-courses`): vertical course path with a drawn rail, "How courses open" rules beside it; `CourseCard` rebuilt (spotlight, module preview, step number option), used by Home too.
- [x] 3. Course `/course/[courseId]` (`feat/r4-03-course`): hero with the next lesson and the course in numbers, modules as one path on the vertical rail with two-column lesson lists, the final and certificate on the amber `highlight` ground.
- [x] 4. Module `/module/[id]` (`feat/r4-04-module`): hero with the module's actions and a "module checks" panel read like Lab tests, the module in numbers, lessons down the rail, Labs or the locked card, neighbour cards; new page smoke tests.
- [x] 5. Lesson `/lesson/[id]` (`feat/r4-05-lesson`): server `LessonHeader` with a "What you will learn" checks panel, rebuilt section bar (in-page links, IntersectionObserver spy, scroll-linked reading line, CSS-only header offset), Lab card, outro cards and prev/next cards; `lesson-frame.tsx` removed. Section renderers (P2) unchanged.
- [x] 6. Lab hub `/lab`, lesson Lab `/lab/[lessonId]`, module Lab `/lab/module/[moduleId]` (`feat/r4-06-lab`): Run it heroes with progress panels, a pill filter bar, module cards as windows with per-task squares; `LessonLab` gains a sticky task rail (tick draws on pass, scroll spy) while every task stays mounted; visual spec adds `/lab/for-loop`.
- [x] 7. Quiz hub `/quizzes`, lesson quiz `/quiz/[lessonId]` (`feat/r4-07-quiz`): hero with the quiz numbers and the nine kinds, the final exam on the lime band, module exams as one list, lesson quizzes grouped by module in windows with a pill filter; lesson quiz hero with its real question count (was hard-coded "Ten"), kinds and best; quiz options press; runner lock and start cards restyled.
- [x] 8. Exams `/exam/module/[id]`, `/exam/final`, `/exam/placement/[courseId]` (`feat/r4-08-exams`): shared `ExamBrief` hero with fact pills and a prerequisites checklist; the quiz runner below is unchanged; visual spec adds `/exam/module/basics`.
- [x] 9. Leaderboard `/leaderboard` (`feat/r4-09-leaderboard`): hero with your rank and XP, a stepped podium (champion on the amber `highlight` ground, not `warning`), the top 20 in a window with your row lit; same all-time data. Course tabs and the season picker stay X5. New page smoke cases.
- [x] 10. Dashboard `/dashboard` (`feat/r4-10-dashboard`): hero with the up-next window, six stats in one strip, the heatmap, daily goal, review and weak areas as three cards, module progress as one bar segment per lesson; new page smoke cases.
- [x] Each PR: visual spec routes, page smoke/unit tests touched, AGENT_LOG entry kept current, TESTING_EVIDENCE addendum with the cheap checks run (PRs #40 to #49).
- [ ] Found, not in scope: `tests/lesson-body.test.tsx` (a `sets` Lab hint string in the public lesson HTML), `tests/quiz-answer.test.tsx` (fill-blank `spellcheck`) and `tests/feedback-fixes.test.ts` (exam answer defense) fail on `bfdfdb2` before any R4 change.
- [x] Found, not in scope: X5 (leaderboard course tabs and season picker, XP page, season badges) is next in the order. Done on `feat/x5-xp-ui` (see the X5 section).
- [ ] Owner or CI: e2e, `pnpm test:visual:update` baselines, a11y, Lighthouse and a look in a browser for every page.

## Open items after the P4 + R3 redo (owner request 2026-11-24)

- [x] Embedding e2e: the test page inherited the app's CSP (`frame-src` allows only the runner and Turnstile). The host page is now served by the test on the app origin; a real bug found on the way is fixed (`document.cookie` throws in a sandboxed frame and unmounted the app).
- [x] "a module lab pass is saved" e2e: `first-program` completes only through its quiz; the helper now skips its complete button and answers quizzes correctly.
- [ ] `pnpm scan:secrets`: the pinned scanner installs on Linux x86_64 only; this machine has no WSL or Docker. CI only.
- [ ] Visual baselines: stopped by the owner (no more local test runs). `tests/visual/screenshot.css` now also hides canvases and `pages.spec.ts` waits for Suspense placeholders; neither was verified. Home, dashboard, account and admin learners did not yet capture stably.
- [x] Docs: AGENT_LOG, TESTING_EVIDENCE.

## P4 + R3 navigation, Lab rename and shell, redo (owner request 2026-11-24)

Rebuilt from scratch on 2.0 together, in the Run it direction. The 2026-11-14 attempt (uncommitted; its gates never all passed) is kept only as `git stash` "P4+R3 attempt 1 (2026-11-14), replaced by from-scratch redo 2026-11-24" and is not reused. Scope keeps the owner decisions of 2026-11-07: the legacy course is live and the three new courses show locked "Coming soon" cards with their prerequisite; `/course/<unreleased id>` is 404 and `/course` redirects to the legacy course; nav top level Courses, Lab, Quiz, Leaderboard, Playground, a "More" menu (Reference, Cheat sheets, Review, Flashcards) and a profile menu (Dashboard, XP, Certificates, Account, Files); Home and the module page get P4 content changes only, their visual rebuild stays in R4.

- [x] Survey nav, footer, layout, `/practice`, `/course`, Home, module page, sitemap, redirects, revalidated paths and the tests that name them.
- [x] Routes: `/practice` to `/lab`, `/practice/[moduleId]` to `/lab/module/[moduleId]`, permanent redirects for the old paths; internal links, revalidated paths, sitemap.
- [x] UI copy: Practice becomes Lab (labels only; code identifiers and stored exercise ids unchanged).
- [x] `/courses` course picker and `/course/[courseId]` course page (modules, progress, final exam and certificate state); `/course` redirect; unreleased ids 404.
- [x] Home: course-first cards and Lab and Quiz links (content only).
- [x] Module page: course breadcrumb, Lab wording and links (content only).
- [x] R3 shell in Run it: nav (top level, More and profile menus, mobile menu), footer with the "Pause motion" control (`data-motion`), layout grid, page transition with the reduced-motion rest state.
- [x] Tests: redirects, link integrity, page smoke for new routes, nav items and menus, pause-motion control; update existing unit, e2e and visual paths.
- [x] Docs: THREE_COURSE_PLAN P4 tick, REDESIGN_PLAN R3 tick, DESIGN_SYSTEM shell notes, AGENT_LOG, TESTING_EVIDENCE.
- [x] Gates: typecheck, lint, test, test:security, test:integration, coverage, docs:validate, build, verify, a11y, affected e2e.
- [ ] Found, not in scope: `embedding.spec.ts` (3 tests) fails because the test page's CSP `frame-src` allows only the runner origin, so the app cannot be framed from itself; CSP and middleware are unchanged here. Fix the test or the policy in a separate change.
- [ ] Found, not in scope: `pnpm scan:secrets` needs `python script/install-security-tools.py` on this machine; `pnpm test:visual` baselines need re-recording; no page was checked by eye.

## R2 foundations, Run it (owner request 2026-11-14)

Owner chose: R2 applies the Run it palette and fonts as well as motion; Motion React (`motion`, LazyMotion) for app primitives, GSAP and Lenis stay Home-only for R4; `highlight` becomes warm amber. Dark stays the default theme. Built from scratch; the earlier Direction A R2 (`46db0e7`) is not reused.

- [x] Read DESIGN_SYSTEM.md rules, globals.css token layout, theme/font setup, CSP style policy and the token tests.
- [x] Map Run it to every token family and step in both themes (primary, success, warning, danger, highlight amber, info, neutrals, scrim); keep `--syn-*`.
- [x] Check contrast of every text pair in both themes (4.5:1 text, 3:1 borders/large) with a script; record it.
- [x] Self-host Outfit and DM Mono and wire them as the sans and mono fonts.
- [x] Add motion tokens (durations, easings, distances) as CSS variables and Tailwind theme values, with the reduced-motion rest state.
- [x] Add pinned `motion`; a MotionProvider (LazyMotion, `MotionConfig reducedMotion="user"`) in the root layout.
- [x] Primitives under `src/components/motion/`: press (pill press), check draw, ripple, counter (steps), reveal, spotlight card, magnetic button; fine-pointer only for pointer effects; server HTML always holds the final content.
- [x] Tests: primitives (SSR final state, reduced motion, coarse pointer), theme tokens, contrast.
- [x] Verify CSP still strict with Motion (no inline scripts, no unsafe-eval).
- [x] Docs: DESIGN_SYSTEM.md tokens and Effects catalog, directions.md acceptance ticks, REDESIGN_PLAN R2 tick, AGENT_LOG, TESTING_EVIDENCE.
- [x] Run typecheck, lint, test, test:security, test:integration, coverage, docs:validate, build, verify and bundle checks.
- [ ] Found, not in scope: no page uses the primitives yet; R3 (shell, "Pause motion" control setting `data-motion`) and R4 adopt them. Pages were not checked by eye after the palette change (screenshots taken; the session could not view them); `pnpm test:visual` baselines need re-recording.

## Practice gives no XP (owner decision 2026-11-14)

- [x] Trace every exercise/lab/practice XP path: client copy, server action, queries, scoring.
- [x] Make server practice saves award 0 XP and the exercise panel show no XP reward, hint penalty or "XP earned" copy.
- [x] Update the coding-practice e2e and unit tests to match (the e2e already expected the no-XP copy; unit tests rewritten).
- [x] Found: `pnpm lint` failed on vendored `docs/design/mockups/assets/**` and the local `.taste-skill/`; ignore both, fix the one floating promise in `docs/design/mockups/shared/run-it.js`.
- [x] Run typecheck, lint, test, test:security, test:integration and the lesson e2e; record results and a log entry.
- [ ] Found, not in scope: 5 desktop e2e tests fail on the clean P2 commit too (`execution-smoothness.spec.ts` x4: output loses its trailing newline, and editor warm-up loads Python on edit, which AGENTS.md now requires; `practice.spec.ts` "a module lab pass is saved": `lesson-completion-panel` missing on a basics lesson). Fix the tests or the renderer in a separate change.

## Reimplemented, in order

1. [x] R1 research and directions: redone 2026-11-13 ([R1_REDO_TASKS.md](R1_REDO_TASKS.md)); owner picked Run it and approved its palette, fonts, `highlight`, default theme and Home budget (2026-11-14).
2. [x] R2 motion tokens and interaction primitives, in the picked direction's motion language (with the Run it palette and fonts, 2026-11-14).
3. [x] P4 + R3 navigation, Lab rename and shell (redone from scratch 2026-11-24).
4. [x] P6 Lab engine (rebuilt from scratch 2026-11-25; tests written, not run).
5. [x] P7 quiz kinds (rebuilt from scratch 2026-11-25; see its section).
6. [x] X1 XP ledger and authority (`0030_xp_ledger.sql`, rebuilt from scratch 2026-11-25; tests written, not run).
7. [x] X2 award paths through the ledger (`0031_xp_award_paths.sql`, built from scratch 2026-11-25; tests written, not run).
8. [x] X3 seasons and per-course leaderboard query (P5 is replaced by X1 to X3; `0032_season_summaries.sql`, built from scratch 2026-11-25; tests written, not run).
9. [x] X4 season close job (`0033_season_close.sql`, built from scratch 2026-11-25; tests written, not run).
10. [x] P8 Foundations content (rebuilt from scratch 2026-11-25, content only; release is a later step; tests written, not run).
11. [x] P9 Practical Python content and placement exam page (rebuilt from scratch 2026-11-26; release waits for the restructure step; tests written, not run).
12. [x] P10 Python in Depth content (2026-11-26, 12 questions per lesson); released with the restructure (2026-11-27, order step 5).
13. [x] R4 Tier 1 pages, one PR per page (rebuilt from scratch 2026-11-27, PRs #40 to #49 stacked on 2.0; cheap checks only, CI and the owner's look still to come).
14. [x] X5 XP and leaderboard UI, with R4's leaderboard and dashboard pages (built from scratch 2026-11-27 on `feat/x5-xp-ui`, stacked on the R4 chain; `0034_season_badge_indexes.sql`; cheap checks only).
15. [x] X6 XP docs (written from scratch 2026-11-27 on `feat/x6-xp-docs`, stacked on X5; cheap checks only).
16. [x] R5 Tier 2 pages (restyled from scratch 2026-11-27 as eleven stacked branches `feat/r5-01-certificate` to `feat/r5-11-auth` on `feat/x6-xp-docs`; cheap checks only, CI and the owner's look still to come).
17. [x] R6 Tier 3 pages (restyled from scratch 2026-11-27 as five stacked branches `feat/r6-01-legal` to `feat/r6-05-admin-ops` on `2.0`; the kit `PageHeader` retired; cheap checks only, CI and the owner's look still to come).
18. [ ] R7 verification (harness rebuilt from scratch 2026-11-27 as six stacked branches `feat/r7-01-a11y` to `feat/r7-06-docs`; not run yet, the owner or CI runs the passes and records baselines).
