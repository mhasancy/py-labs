# P5: XP ledger, award switch and seasons (XP_SEASONS_PLAN X1 to X3)

Branch `feat/p5-xp-seasons`, stacked on `feat/p4-r3-shell` (PR #33). One PR covers XP_SEASONS_PLAN X1, X2 and X3, which replace THREE_COURSE_PLAN P5.

Owner decisions 2026-11-07:

- XP rules approved as written in XP_SEASONS_PLAN section 3 (lesson 5 once; lesson quiz 2 per correct on best score, improvement only, +6 perfect once; module exam pass 40, perfect +20; course final pass 150; placement, Lab, streaks and achievements 0 XP; no penalties).
- First season: a short launch "Season 0" from release to 31 December 2026; 2027 Season 1 starts 1 January 2027.
- Boards: one per course per season plus an overall "All courses" board per season.
- One PR for X1 to X3, stacked on #33.

Implementation choices (not owner decisions):

- The season close job and its `seasons`/`season_archive` tables stay in X4 with their own migration.
- "Previous best" includes attempts from before the switch, so learners are never paid twice for a score, pass or perfect they already reached.
- New quiz attempts store `xp_earned` NULL; the award lives in the ledger (the old `xp_earned` CHECK cannot hold a 150 XP final). Replays read the ledger rows for that attempt.

## Tasks

- [x] Survey XP code, triggers, quiz finalization, leaderboard and tests.
- [x] X1 migration 0030: `xp_ledger`, legacy rows, `user_season_course_xp`, single apply trigger, retire old XP triggers.
- [x] X1 tests: legacy rows match XP, replay, double submit, retake delta cap, no negative amounts, erasure cascade, single XP path.
- [x] X2 quiz finalization writes ledger rows in the same atomic batch.
- [x] X2 lesson completion writes the 5 XP ledger row.
- [x] X2 remove exercise, notification, name, one-time and account XP writes; achievements badge-only.
- [x] X2 XP history and breakdown read the ledger.
- [x] X3 season calendar helper and tests.
- [x] X3 per-course and overall season leaderboard queries on primary, frozen top-20 window, rank lookup.
- [x] X3 leaderboard page board switcher (season by course, all courses, all time).
- [x] User-facing XP copy (docs, XP page, account page; no FAQ page exists) matches the new rules.
- [x] Docs: AGENTS.md XP invariants, DATABASE_AND_MIGRATIONS, XP_SEASONS_PLAN and THREE_COURSE_PLAN ticks, AGENT_LOG, TESTING_EVIDENCE.
- [x] Gates: typecheck, lint, test, test:security, test:integration, coverage, docs:validate, build, client-secret check.
- [x] Commit, push, open PR: https://github.com/mhasancy/py-labs/pull/34
