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

## P2 renderer rewrite (owner request 2026-11-14)

Owner chose to rewrite the lesson renderer from scratch on top of P3 instead of reverting P2 and P3. Same P2 rules: one renderer for every lesson, no answer key, solution, hint or expected output in client props or rendered payloads, reveals only through `revealLessonSecret` after sign-in.

- [x] Map the current renderer, page, reveal hook and content contract.
- [x] Write the new renderer as small section components under `src/components/lesson/`.
- [x] Switch `src/app/lesson/[id]/page.tsx` to it and delete `enriched-lesson-view.tsx`.
- [x] Tests: secret-free props for every lesson, reveal paths, page smoke, theme tokens.
- [x] Run typecheck, lint, test, test:security, test:integration, coverage, docs:validate, build and bundle secret checks.
- [x] Docs: AGENT_LOG entry, TESTING_EVIDENCE results.
- [ ] Found, not in scope: e2e `coding practice runs Python ... without mastery XP` expects "Practice complete" but the exercise panel (`src/components/code.tsx`) shows "Checks passed! +7 XP earned!"; the test title and the 7 XP award also disagree with the AGENTS.md rule that practice earns no verified XP. Owner to decide which is right.

## Reimplemented, in order

1. [ ] R1 research and directions: redone 2026-11-13 ([R1_REDO_TASKS.md](R1_REDO_TASKS.md)); owner picked Run it; its palette, fonts, `highlight`, default theme and Home budget await approval.
2. [ ] R2 motion tokens and interaction primitives, in the picked direction's motion language.
3. [ ] P4 + R3 navigation, Lab rename and shell.
4. [ ] P6 Lab engine.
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
