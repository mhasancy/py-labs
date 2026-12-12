# Database and migrations

The v2.0 release extends the P0/P1 security implementation with the P2 operations and performance changes. Use [Database and migrations runbook](MIGRATION_RUNBOOK.md) for current configuration, complete source paths, migration steps and validation gates.

Developer invariants are in [AGENTS.md](../AGENTS.md). Read the [deployment checklist](DEPLOYMENT_CHECKLIST.md), [actual testing evidence](TESTING_EVIDENCE.md), [API contracts](API_CONTRACTS.md) and [security fix register](SECURITY_AUDIT_SUMMARY.md) before deploying. Older audit/test reports describe historical snapshots, not the state of this release.

## XP ledger and seasons (migrations 0030 to 0034)

The XP rewrite and leaderboard seasons ([XP_SEASONS_PLAN.md](XP_SEASONS_PLAN.md), phases X1 to X5) live in five migrations. The per-migration deploy notes are rows 30 to 34 of the [runbook](MIGRATION_RUNBOOK.md); the rollback stance is in the same runbook and in [MIGRATION_ROLLBACK.md](MIGRATION_ROLLBACK.md#0030-to-0034-xp-ledger-and-seasons). The invariants are the "XP ledger, seasons and leaderboards" section of [AGENTS.md](../AGENTS.md#xp-ledger-seasons-and-leaderboards).

### Tables

| Table | Migration | Holds | Written by | Erasure |
|---|---|---|---|---|
| `xp_ledger` | 0030 | One row per award: user, positive amount, source (`lesson`, `quiz`, `quiz_perfect`, `module_exam`, `module_exam_perfect`, `course_final`; the closed `legacy` and `event` sources hold history), target, course, unique idempotency key, `created_at` in ms and a `season_id` generated from it in UTC (NULL for `legacy`) | `src/lib/xp/ledger.ts` only, inside the batch that earns the award | Users cascade |
| `user_learning_stats.xp` | 0018, guarded since 0030 | Lifetime XP, the authority | The ledger insert trigger only; a guard refuses any change that does not equal the ledger sum | Users cascade |
| `xp_award_baseline` | 0031 | Frozen credit for each learner's best verified result before the switch, per source and target, net of bridged ledger rows | The migration, once; inserts, updates and deletes are refused | Users cascade |
| `quiz_attempts.xp_in_ledger` | 0031 | Marks a receipt whose XP is the sum of its ledger keys (pre-0031 attempts keep their immutable `xp_earned`) | Quiz finalization | With the attempt |
| `user_season_course_xp` | 0032 | Per learner, season and course: season XP, lessons completed that season, latest award time | The ledger insert trigger; guards refuse any other write | Users cascade |
| `user_season_xp` | 0032 | The same per learner and season, across courses (the overall board) | The ledger insert trigger; guards refuse any other write | Users cascade |
| `seasons` | 0033 | One row per season the close job has seen: bounds checked against the id, `closed_at` set once and never before the end, `archived_rows` | `src/jobs/season-close.ts` | No user data; never deleted |
| `season_archive` | 0033 | Overall board final standings: season, user id, rank, XP | The close batch, only for an ended unclosed season, equal to the season summary | Users cascade; no other delete after the close |
| `season_course_archive` | 0033 | Course board final standings: season, course, user id, rank, XP | As above | As above |

Migration 0034 adds only the learner-first indexes `season_archive_user` and `season_course_archive_user`, used by badge reads and by the users cascade.

### How an award flows

1. The request that earns XP (lesson completion, lesson quiz, module exam, course final) builds one atomic batch: the completion or finalization write plus a conditional ledger insert keyed by its idempotency key (`<source>:<user>:<target>` for a once-only award such as `lesson:<user>:<lesson>`, `attempt:<user>:<attempt>` for an attempt and `attempt:<user>:<attempt>:perfect` for its bonus). A replay hits the unique key and pays nothing. Results are read by RETURNING or by key, never by D1 change counts.
2. Retakes pay `min(earned, cap)` minus the baseline credit and every ledger row already paid for the same target, so only an improvement pays.
3. The ledger insert trigger adds the amount to `user_learning_stats.xp` and to both season summaries. A second trigger aborts the insert if its season is already closed.
4. Nothing is held open across network or R2 work, and every statement stays within D1's 100-parameter budget.

### Reads

All XP, season and archive reads that rank learners or show their names run on primary: `leaderboardSnapshot`, `seasonLeaderboard`, `rankForUser`, `seasonRankForUser`, `seasonLeaderboardSnapshot`, `boardStanding` (the stored top 100 per board from 0040, rebuilt hourly, kept clear of renamed, hidden and erased learners by triggers), `closedSeasons`, `seasonArchiveBoard`, `seasonArchiveRankForUser`, `seasonXpForUser` and `seasonBadgesForUser`, all in `src/db/queries/analytics.ts`. Boards rank by XP, then lessons completed, then earliest to reach that XP, then user id, among eligible learners (`user_learning_stats.eligible`: an active account the operator has not excluded). Levels (`src/lib/xp/levels.ts`) and badge tiers (`src/lib/xp/badges.ts`) are computed at display time and never stored.

### Season close

The hourly maintenance run calls `closeEndedSeasons`. A season is due one hour after its UTC end. Each close claims the `summary_job_leases` lease `season-close:<id>` and runs one batch that clears any unfinished rows of its own, writes both archives in live board order among learners eligible at close time, and sets `closed_at`; every statement re-checks the lease and the 100,000-row bound. Catch-up closes at most two due seasons per run, oldest first. An over-limit or deferred close fails the run with step `season_close_deferred` (HTTP 503), an error logs `season.close_failed`, and readiness reports degraded while an ended season with awards is still open a day after its end ([ALERTING_RULES.md](ALERTING_RULES.md)).

### Privacy and retention

Archives store user ids, ranks and XP only. Names come from the live profile at display time, so a rename, an operator exclusion or an erasure applies to every past season at once. Account erasure removes the learner's ledger rows, baseline, season summaries and archive rows through `ON DELETE CASCADE`; ranks below an erased learner are not renumbered, and badge reads use the board's highest remaining final rank, so erasure can only make the top 10% line stricter. Ledger and archive rows have no automatic expiry while the account exists ([DATA_RETENTION.md](DATA_RETENTION.md)). The learner-facing summary is section 6 of the privacy page (`src/app/privacy/page.tsx`).

### Deploy order and rollback

- 0030 requires 0029 to be applied first; the planner refuses a pending set that mixes the 0029 contract migration with expand migrations.
- 0031 to 0034 are expand migrations, applied by `pnpm deploy:cf` after the deploy gates and before the Worker deploy. None is in `CONTRACT_MIGRATIONS`.
- 0030 to 0033 have no inverse script. Leave them installed during a Worker rollback and repair forward with a new migration. Never delete or edit ledger, baseline, summary or archive rows to correct XP; the guards refuse it.
- 0034 is index-only; `migrations/rollback/0034_season_badge_indexes.sql` drops both indexes and is safe to retain.
- 0035 (`0035_session_device.sql`) adds nullable `device_name`, `device_type`, `device_os` and `device_browser` to `sessions` for the Active Logins & Sessions list. The values are coarse labels from `src/lib/device.ts`, never the raw User-Agent, and leave with their session row. It is an expand migration: older code ignores the columns, so leave it installed during a Worker rollback.
- 0036 (`0036_session_thirty_days.sql`) is data only and moves sessions to a 30-day sliding window (plan Phase 2, owner decision D6). It cuts every expiry further than 30 days away to 30 days from the deploy and marks live sessions idle for 30 to 90 days as used at the deploy, so nobody is signed out by it. From this release `getSessionUser` slides a learner's `expires_at` to 30 days after its last use on the throttled activity write it already made, and the idle limit is 30 days; operator sessions keep 8 hours absolute and 30 minutes idle. Rollback needs nothing: older code accepts these rows (`migrations/rollback/0036_session_thirty_days.sql` documents this).
- 0039 (`0039_upload_file_limit_25mib.sql`) replaces the `storage_reservation_admit` trigger so one file may be 25 MiB (26,214,400 bytes) instead of 10 MiB; nothing else in the trigger changes. Apply it before deploying the code that accepts larger files; older code keeps working with it. Rollback: `migrations/rollback/0039_upload_file_limit_25mib.sql` after the code is rolled back; stored files above 10 MiB stay valid. Numbers 0036 to 0038 are reserved by `docs/NAVIGATION_AND_CLEANUP_PLAN.md`.
- A season closed in error is recovered from a matched D1/R2 snapshot restored into new resources, then the erasure and revocation replay in [MIGRATION_ROLLBACK.md](MIGRATION_ROLLBACK.md#data-recovery-after-rollback).
- 0037 (`0037_learner_messages.sql`) adds `user_messages` and `users.pending_messages` for one-time learner messages, then drops `notifications`, `notification_reads`, `notification_dismissals`, `user_notification_xp` and the pre-ledger XP tables (`user_xp_events`, `user_one_time_rewards`, `user_worked_example_records`, `user_name_penalties`) by owner decision 2026-12-07. The drops are permanent: before applying, record a D1 Time Travel bookmark (`wrangler d1 time-travel info`) and check that `SELECT COUNT(*) FROM user_learning_stats s WHERE s.xp <> (SELECT COALESCE(SUM(l.amount), 0) FROM xp_ledger l WHERE l.user_id = s.user_id)` returns 0. Recovery is a Time Travel restore into new resources; see `migrations/rollback/0037_learner_messages.sql`. Pre-0037 Worker code reads the notification tables, so deploy the new Worker with the migration.
- 0038 (`0038_drop_leaderboard_cache.sql`) drops the unused daily `leaderboard_cache` copy and its trigger `summary_leaderboard_visibility`. It is a contract migration (`script/deploy-migrations.mjs` archives the table and applies it after the new Worker is live), so it cannot share a deploy with pending expand migrations. The rows were derived; nothing to restore. Rolling the Worker back past it needs the empty table and trigger recreated (`migrations/rollback/0038_drop_leaderboard_cache.sql`).
- 0040 (`0040_board_snapshot.sql`) adds `board_snapshot`: one row per leaderboard (`all-time`, `season:<id>`, `season:<id>:<course>`) with its top 100 as a JSON array, the hour it was built for and whether the build filled all 100 places. The first visit of each hour rebuilds a board with one conditional UPDATE; boards unopened for 24 hours are deleted at the next rebuild. Three triggers on `user_learning_stats` (eligibility lost, rename, delete) edit every stored board with `json_remove`/`json_set` in the same write. Expand only: apply before the Worker deploy, keep it during a rollback; nothing lives only in it.
- `0044_streak_freezes.sql` (WI-23): one `streak_freezes` row per learner who has had a run: freezes held (0 to 2), the covered UTC days (last 10), the last replayed day and the run length through it; cascades on erasure. `src/lib/streak.ts` replays complete days on the first streak read of each UTC day, so a learner costs at most one row write a day, and none before their first active day. Numbered after 0041 to 0043 of other open changes; only uniqueness and order matter. Expand only: older code ignores the table. During a rollback keep it; dropping it forgets held freezes and covered days, and streaks then count active days only.
