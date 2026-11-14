# XP rewrite and leaderboard seasons plan

Status: proposal awaiting owner approval. Branch `feat/three-courses`. Companion plans: [THREE_COURSE_PLAN.md](THREE_COURSE_PLAN.md) and [REDESIGN_PLAN.md](REDESIGN_PLAN.md). Owner decisions are marked **Decision**. This file is also the task list for the work; tick items as they land.

## 1. What is wrong with XP today

- **Too many sources, some unrelated to learning.** XP comes from quizzes, lesson completion (+5), projects (+10), Lab exercises (`EXERCISE_BASE_XP`, about 15 each, minus hints), worked example runs (+1), notification views (+2 each), one-time rewards (first bookmark, note, upload: +5), account actions (+10), study timers (lesson, cheat sheet +3, docs +5), a "meaningful name" reward (+20) and name penalties (-20, then -5 per day).
- **Breaks a project rule.** AGENTS.md says browser output never proves mastery and there is no verified exercise XP, yet Lab exercises award XP.
- **Punishing and confusing.** Quiz XP subtracts 2 per wrong answer and only the first attempt counts, so a learner who studies and retakes earns nothing. Daily name penalties drain XP from people who are not learning.
- **Spread across many tables** (`user_xp_events`, `user_one_time_rewards`, `user_exercise_records.xp_awarded`, `user_worked_example_records`, `user_timer_records` (dropped by P0's migration 0029; its awards stay in `user_xp_events`), `user_notification_xp`, `user_name_penalties`, quiz receipts) with triggers feeding `user_learning_stats.xp`.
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

Migration numbers: `0029_drop_study_timers.sql` (course plan P0), `0030_xp_ledger_and_seasons.sql` (this plan). Applied migrations stay untouched.

- `xp_ledger(id, user_id, amount CHECK(amount > 0), source, target_id, course_id, season_id, idempotency_key UNIQUE, created_at)`, `ON DELETE CASCADE` from users, index `(user_id, created_at DESC)`.
- `user_season_course_xp(user_id, season_id, course_id, xp, lessons_completed, reached_at, PRIMARY KEY(user_id, season_id, course_id))`, rank index `(season_id, course_id, xp DESC, lessons_completed DESC, reached_at, user_id)`. It is updated by a trigger on ledger insert.
- `season_archive(season_id, course_id, user_id, rank, xp, PRIMARY KEY(season_id, course_id, user_id))`, with cascade.
- `seasons(season_id PRIMARY KEY, starts_at, ends_at, closed_at)`.
- A trigger on ledger insert adds `amount` to `user_learning_stats.xp`. The existing quiz receipt trigger from migration 0024 is replaced so quiz XP flows through the ledger once, never twice.
- The old XP tables stop receiving writes. They are dropped in a later migration only after one full season proves the ledger. **Decision:** confirm that later drop when it comes.

Every award is one atomic batch: the quiz finalization or completion write, plus the conditional ledger insert keyed by its idempotency key. Nothing is held open across network work, and every statement stays within D1's 100-parameter budget.

## 6. Existing learners

- Lifetime XP stays as it is today; nobody loses XP. The current total is recorded once as a `legacy` ledger row per user, so the ledger and `user_learning_stats.xp` agree from day one.
- The first season starts at launch, with everyone at 0 season XP. **Decision:** run a short "Season 0" from launch to the next season boundary, or start Season 1 at the next boundary.
- The current all-time board stays visible once as "All time (before seasons)", then becomes an archive.

## 7. Phases

- [ ] **X1 Ledger and authority.** Migration 0030, ledger writer, idempotency keys, triggers, legacy rows, tests: replay, double submit, retake delta cap, no negative amounts, erasure cascade.
- [ ] **X2 Switch award paths.** Lesson completion, quizzes, module exams and finals write through the ledger. Remove exercise, notification, name, timer, worked example and one-time XP writes. Achievements become badge-only.
- [ ] **X3 Seasons.** Season calendar helper, per-course season summary, leaderboard query per course and season on primary, frozen top-20 window kept.
- [ ] **X4 Season close job.** Lease, archive, idempotency, `closed_at`, alerting on failure, catch-up for a missed close.
- [ ] **X5 UI.** XP page (lifetime, level, ledger history), leaderboard with course tabs and season picker, season badges, XP gain and level-up moments (see the redesign plan).
- [ ] **X6 Docs.** AGENTS.md XP invariants, `docs/DATABASE_AND_MIGRATIONS.md`, privacy page (archive retention), `docs/TESTING_EVIDENCE.md` for executed results.

Ordering: X1 to X3 replace course plan P5 (per-course leaderboards). The course plan's planned `user_course_stats` table is dropped in favour of `user_season_course_xp`.

## 8. Risks

- Double counting during the switch, if the old quiz trigger and the ledger both add XP; X1 tests must prove a single path.
- Season boundaries must use UTC everywhere, or learners near midnight land in different seasons on different pages.
- Archives with names would break erasure, so they store ids only.
- Changing the XP rules mid-season is unfair; ship the rewrite at a season boundary.
