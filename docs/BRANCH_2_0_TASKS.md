# Branch 2.0 tasks, 2026-11-13

Goal: build PyLabs 2.0 on branch `2.0`. The Catppuccin theme and P0 to P3 were merged from their reviewed branches after a completeness check. From R1 on, the owner chose to reimplement each phase from the ground up (2026-11-13) instead of merging the earlier branches, in the dependency order below. Results go to `docs/TESTING_EVIDENCE.md`; session notes to `docs/AGENT_LOG.md`.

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
5. [ ] P7 quiz kinds.
6. [ ] X1 XP ledger and authority (the migration after 0029).
7. [ ] X2 award paths through the ledger.
8. [ ] X3 seasons and per-course leaderboard query (P5 is replaced by X1 to X3).
9. [ ] X4 season close job.
10. [ ] P8 Foundations content, then its release checks.
11. [ ] P9 Practical Python content and release, with its placement exam.
12. [ ] P10 Python in Depth content and release (settle 12 vs 15 questions per lesson first).
13. [ ] R4 Tier 1 pages, one PR per page.
14. [ ] X5 XP and leaderboard UI, with R4's leaderboard and dashboard pages.
15. [ ] X6 XP docs.
16. [ ] R5 Tier 2 pages.
17. [ ] R6 Tier 3 pages.
18. [ ] R7 verification.
