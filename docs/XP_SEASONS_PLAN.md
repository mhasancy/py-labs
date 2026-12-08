# XP rewrite and leaderboard seasons plan

Status: proposal awaiting owner approval. Branch `feat/three-courses`. Companion plans: [THREE_COURSE_PLAN.md](THREE_COURSE_PLAN.md) and [REDESIGN_PLAN.md](REDESIGN_PLAN.md). Owner decisions are marked **Decision**. This file is also the task list for the work; tick items as they land.

## 1. What is wrong with XP today

- **Too many sources, some unrelated to learning.** XP comes from quizzes, lesson completion (+5), projects (+10), Lab exercises (`EXERCISE_BASE_XP`, about 15 each, minus hints), worked example runs (+1), notification views (+2 each), one-time rewards (first bookmark, note, upload: +5), account actions (+10), study timers (lesson, cheat sheet +3, docs +5), a "meaningful name" reward (+20) and name penalties (-20, then -5 per day).
- **Breaks a project rule.** AGENTS.md says browser output never proves mastery and there is no verified exercise XP, yet Lab exercises award XP.
- **Punishing and confusing.** Quiz XP subtracts 2 per wrong answer and only the first attempt counts, so a learner who studies and retakes earns nothing. Daily name penalties drain XP from people who are not learning.
- **Spread across many tables** (`user_xp_events`, `user_one_time_rewards`, `user_exercise_records.xp_awarded`, `user_worked_example_records`, `user_timer_records` (dropped by P0's migration 0029; its awards stay in `user_xp_events`), `user_notification_xp`, `user_name_penalties`, quiz receipts) with triggers feeding `user_learning_stats.xp`. (Migration 0037 dropped `user_xp_events`, `user_one_time_rewards`, `user_worked_example_records`, `user_notification_xp` and `user_name_penalties`, owner decision 2026-12-07.)
- **One all-time leaderboard.** Early learners stay on top forever; new learners have no reason to compete.

## 2. Principles of the new system

1. XP rewards verified learning only: server-graded quizzes and exams, plus lesson completion as a small, once-only step.
2. One append-only ledger is the record of every award. Each award has an idempotency key, so a replay can never award twice.
3. `user_learning_stats.xp` stays the single lifetime XP authority, updated from the ledger in the same atomic statement. Season and course totals are derived summaries, never a second writable total.
4. No negative XP and no penalties. Mistakes cost the bonus, not points already earned.
5. Retakes are worth it: improving your best score earns the difference, capped at the maximum for that quiz.
6. Lifetime XP never resets. Leaderboards reset every season.

## 3. New XP table

| Action | XP | Rule |
|---|---|---|
| Complete a lesson | 5 | once per lesson |
| Lesson quiz | 2 per correct answer of your best score | award only the improvement over your previous best; max 24 for 12 questions |
| Lesson quiz perfect | +6 | once per lesson |
| Module exam pass (80% or more) | 40 | once per module |
| Module exam perfect | +20 | once per module |
| Course final pass (80% or more) | 150 | once per course; certificate issued |
| Placement exam pass | 0 | unlocks the next course only |
| Lab task | 0 XP | counts toward Lab progress, badges and streaks, never XP (project rule) |
| Daily streak | 0 XP | shown as a streak and badges |
| Achievements (first bookmark, first note and so on) | 0 XP | badges only |

**Decision:** the numbers above. Lab tasks stay at 0 XP: the owner decided practice earns no XP (decision-log D-19, 2026-11-14), and the exercise XP write was removed ahead of X2.

**Removed:** notification XP, name rewards and penalties, timer XP, worked example XP, one-time reward XP, account action XP, first-attempt-only quiz policy, negative quiz XP.

**Levels:** level is computed from lifetime XP: level `n` needs `25 * n * (n + 1)` XP in total (level 1 at 50, level 5 at 750, level 10 at 2,750). It is shown in the nav and profile. **Decision:** the curve.

## 4. Seasons (every 4 months)

- Three seasons a year, fixed in UTC:
  - Season 1: 1 January to 30 April
  - Season 2: 1 May to 31 August
  - Season 3: 1 September to 31 December
- Season id format: `2027-S1`. Displayed as "2027 Season 1 (Jan to Apr)". A 4-month period is not a quarter, so the UI says "Season". **Decision:** the word: Season (recommended), Term or Third.
- Each award's ledger row stores the season it was earned in and the course of its lesson, module or final.
- Leaderboards: one per course per season, plus **Decision:** an overall per-season board. Ranking is season XP, then lessons completed that season, then earliest to reach that XP, then user id.
- **Season close:** a bounded lease job runs after the season ends and writes final standings for each course to an archive. It is idempotent, so a rerun cannot change a closed season. A season is marked closed only after every course archive completes; a partial archive is never published as final.
- **Previous seasons:** `/leaderboard` has a season picker, for example "2027 Season 1, final standings". Archived rows store `user_id`, rank and XP, not names. Names are read at display time, so renames, leaderboard exclusion and account erasure apply to past seasons immediately. Erased accounts disappear from archives through `ON DELETE CASCADE`. Ranks below are not renumbered.
- **Rewards:** season badges for the top 3, top 10 and top 10% of each course. No XP is attached.

## 5. Schema (new migration, after the timer drop)

Migration numbers: `0029_drop_study_timers.sql` (course plan P0), then `0030_xp_ledger.sql` (X1, landed 2026-11-25: the ledger, its authority triggers and legacy rows), `0031_xp_award_paths.sql` (X2), `0032_season_summaries.sql` (X3: the season summaries) and `0033_season_close.sql` (X4: the `seasons` table and the archives). Applied migrations stay untouched.

As built in X1: `season_id` is a stored column generated from `created_at` in UTC (NULL for legacy rows), so no writer can stamp the wrong season. A guard trigger refuses any change to `user_learning_stats.xp` that does not equal the learner's ledger sum. Besides the one `legacy` total per learner, zero-amount `legacy` markers reserve the award keys of lessons completed before 0030, so their +10 (already inside the total) is never paid again. Until X2, the old award paths reach XP through ledger bridges in SQL at their current amounts; deletes, un-completion and negative events no longer subtract.

As built in X2 (migration 0031): the bridges and the 0027 history mirrors are gone and the `event` source is closed; every award is written by the request that earns it. **Retake baseline decision (taken in-session):** pre-switch history is credited as if the new rules had applied to it. `xp_award_baseline` freezes, per learner, source and target, the credit for the best verified result before the switch (2 per correct answer of the best lesson quiz score, 6 for a perfect lesson quiz, 40 and 20 for a passed and a perfect module exam, 150 for a passed final), net of the bridged ledger rows for that award. An award pays `min(earned, cap)` minus that credit plus every ledger row for the same target, so a retake pays only the improvement, a pass or perfect bonus earned before the switch is never paid again, and nothing already paid is taken back. Quiz receipts moved to the ledger (`quiz_attempts.xp_in_ledger`), because 0017's `xp_earned` CHECK (5 per correct answer plus 15) cannot hold a 150 XP final pass. Lesson completion is a separate ledger write guarded by the completion flag and keyed once per lesson; it runs on every completion request, so a missed award is repaired by the next one.

As built in X3 (migration 0032): `user_season_course_xp` as planned, plus `user_season_xp(user_id, season_id, xp, lessons_completed, reached_at)` for the overall per-season board (built in-session as a second derived summary, so X5 can show or hide that board without a migration). A second ledger insert trigger keeps both; guards refuse any other write (rows are born empty, and any update must equal the learner's ledger rows for that season and course), so they are never a second writable total. Existing ledger rows are summarised once by the migration. Awards without a course count on the overall board only. `lessons_completed` counts lesson award rows, so a lesson counts once ever, in the season it first paid; `reached_at` is the latest award time in that season. The calendar is `src/lib/xp/seasons.ts` (ids, bounds, labels, previous and next), checked against the generated column at every month boundary. Queries in `src/db/queries/analytics.ts`: `seasonLeaderboard`, `seasonRankForUser` and `seasonLeaderboardSnapshot` (frozen top 20 per 2-hour window, per season and course, with live names and eligibility), all on primary. The season open at launch is an ordinary calendar season, which acts as the "Season 0" of section 6 until the next boundary; X5 may label it so.

- `xp_ledger(id, user_id, amount CHECK(amount > 0), source, target_id, course_id, season_id, idempotency_key UNIQUE, created_at)`, `ON DELETE CASCADE` from users, index `(user_id, created_at DESC)`.
- `user_season_course_xp(user_id, season_id, course_id, xp, lessons_completed, reached_at, PRIMARY KEY(user_id, season_id, course_id))`, rank index `(season_id, course_id, xp DESC, lessons_completed DESC, reached_at, user_id)`. It is updated by a trigger on ledger insert.
- `season_archive(season_id, course_id, user_id, rank, xp, PRIMARY KEY(season_id, course_id, user_id))`, with cascade. (As built in X4: `season_course_archive` with these columns for the course boards, and `season_archive(season_id, user_id, rank, xp)` for the overall board, matching the two X3 summaries; one learner per rank on each board.)
- `seasons(season_id PRIMARY KEY, starts_at, ends_at, closed_at)`. (As built in X4: plus `archived_rows`, the rows the close wrote.)

As built in X4 (migration 0033): the hourly maintenance run calls `closeEndedSeasons` (`src/jobs/season-close.ts`). A season is due an hour after its end (award times are the request time, so this keeps in-flight awards in it). Each close takes a `summary_job_leases` lease named `season-close:<id>` and runs one atomic batch: both archives, ranked like the live board among learners eligible at close time, plus `closed_at`; every statement re-checks the lease and a 100,000 summary-row bound, and the outcome is read back by key. Idempotent: a closed season is never rewritten, and the guards refuse reopening it, editing its archive or a late ledger award into it. Catch-up: the job walks the distinct season ids that hold awards (one index seek per season) and closes at most two due seasons per run, oldest first. Alerting: an over-limit or deferred close fails the run (HTTP 503, step `season_close_deferred`), an error logs `season.close_failed`, and readiness reports degraded while an ended season with awards is still open a day after its end (`docs/ALERTING_RULES.md`). Reads: `closedSeasons`, `seasonArchiveBoard` and `seasonArchiveRankForUser` in `src/db/queries/analytics.ts`, on primary with live names and eligibility; ranks are not renumbered. A season whose awards were all erased has nothing to close. Season badges (section 4 rewards) read the archives in X5.

As built in X5 (migration 0034, index-only): no badge table. `seasonBadgesForUser` reads a learner's rows from `season_course_archive` for closed seasons (learner-first through 0034's `season_course_archive_user`; the users cascade on erasure uses the same index), only while the learner is eligible, and names the tier with `src/lib/xp/badges.ts`: top 3, else top 10, else top 10% of the board, where the board size is its highest final rank (one index seek; ranks are never renumbered, so erasing the last-ranked learners can only make the 10% line stricter). One badge per course board per season; the overall board earns none, as the section 4 rule says "of each course". `seasonXpForUser` reads a learner's season XP from the 0032 summaries (equal to the archive once closed). Levels are `src/lib/xp/levels.ts`, computed from lifetime XP and never stored. `/leaderboard` opens on the current season across all courses; the season picker lists the current season, the previous season while it is still closing (up to a week, as a live board labelled "final standings pending"), up to 12 closed seasons as final standings, and all time; course tabs are "All courses" plus every released course (`src/lib/leaderboard-view.ts`). The XP page shows lifetime XP, level, season XP and rank, all-time rank, badges, XP by category and the latest 50 ledger rows. The level-up moment is display only: the nav pill adds same-tab awards to its server-rendered total and shows the moment when one crosses a level line; awards from other tabs update the count without a moment. The season rank change toast from REDESIGN_PLAN is not built (it would need polling).
- A trigger on ledger insert adds `amount` to `user_learning_stats.xp`. The existing quiz receipt trigger from migration 0024 is replaced so quiz XP flows through the ledger once, never twice.
- The old XP tables stop receiving writes. They are dropped in a later migration only after one full season proves the ledger. **Decision:** confirm that later drop when it comes.

Every award is one atomic batch: the quiz finalization or completion write, plus the conditional ledger insert keyed by its idempotency key. Nothing is held open across network work, and every statement stays within D1's 100-parameter budget.

## 6. Existing learners

- Lifetime XP stays as it is today; nobody loses XP. The current total is recorded once as a `legacy` ledger row per user, so the ledger and `user_learning_stats.xp` agree from day one.
- The first season starts at launch, with everyone at 0 season XP. **Decision:** run a short "Season 0" from launch to the next season boundary, or start Season 1 at the next boundary.
- The current all-time board stays visible once as "All time (before seasons)", then becomes an archive.

## 7. Phases

- [x] **X1 Ledger and authority.** Migration 0030, ledger writer, idempotency keys, triggers, legacy rows, tests: replay, double submit, retake delta cap, no negative amounts, erasure cascade. (Rebuilt from scratch on branch 2.0, 2026-11-25: `migrations/0030_xp_ledger.sql`, `src/lib/xp/ledger.ts`, `tests/xp-ledger.test.ts`; tests written, not run.)
- [x] **X2 Switch award paths.** Lesson completion, quizzes, module exams and finals write through the ledger writer (`src/lib/xp/ledger.ts`), in the same batch as the write that earns them, and a new migration drops the 0030 bridges. Keep the bridge key shapes (`lesson:<user>:<lesson>`, `attempt:<user>:<attempt>`) so nothing is paid twice across the switch, and decide the retake baseline for quizzes whose XP is inside a legacy total. Remove exercise, notification, name, timer, worked example and one-time XP writes. Achievements become badge-only. (Built from scratch on branch 2.0, 2026-11-25: `migrations/0031_xp_award_paths.sql`, `src/lib/xp/rules.ts`, `src/lib/xp/ledger.ts`; tests written, not run.)
- [x] **X3 Seasons.** Season calendar helper, per-course season summary, leaderboard query per course and season on primary, frozen top-20 window kept. (Built from scratch on branch 2.0, 2026-11-25: `migrations/0032_season_summaries.sql`, `src/lib/xp/seasons.ts`, season queries in `src/db/queries/analytics.ts`, `tests/xp-seasons.test.ts`; tests written, not run.)
- [x] **X4 Season close job.** Lease, archive, idempotency, `closed_at`, alerting on failure, catch-up for a missed close. (Built from scratch on branch 2.0, 2026-11-25: `migrations/0033_season_close.sql`, `src/jobs/season-close.ts`, archive reads in `src/db/queries/analytics.ts`, `tests/xp-season-close.test.ts`; tests written, not run.)
- [x] **X5 UI.** XP page (lifetime, level, ledger history), leaderboard with course tabs and season picker, season badges, XP gain and level-up moments (see the redesign plan). (Built from scratch on branch `feat/x5-xp-ui`, stacked on the R4 leaderboard and dashboard, 2026-11-27: `migrations/0034_season_badge_indexes.sql`, `src/lib/xp/levels.ts`, `src/lib/xp/badges.ts`, `src/lib/leaderboard-view.ts`; cheap checks and the touched Vitest files only.)
- [x] **X6 Docs.** AGENTS.md XP invariants, `docs/DATABASE_AND_MIGRATIONS.md`, privacy page (archive retention), `docs/TESTING_EVIDENCE.md` for executed results. (Written from scratch on branch `feat/x6-xp-docs`, stacked on X5, 2026-11-27: the AGENTS.md section "XP ledger, seasons and leaderboards", an XP ledger and seasons section in `docs/DATABASE_AND_MIGRATIONS.md`, rollback rows for 0031 and 0034 in `docs/MIGRATION_RUNBOOK.md`, a 0030 to 0034 section in `docs/MIGRATION_ROLLBACK.md`, ledger and archive rows in `docs/DATA_RETENTION.md`, and the privacy page data inventory and two retention cards; docs and copy only.)

Ordering: X1 to X3 replace course plan P5 (per-course leaderboards). The course plan's planned `user_course_stats` table is dropped in favour of `user_season_course_xp`.

## 8. Risks

- Double counting during the switch, if the old quiz trigger and the ledger both add XP; X1 tests must prove a single path.
- Season boundaries must use UTC everywhere, or learners near midnight land in different seasons on different pages.
- Archives with names would break erasure, so they store ids only.
- Changing the XP rules mid-season is unfair; ship the rewrite at a season boundary.
