# Database performance and summary maintenance

P2-1 addresses the original production audit **section 2 (Database architecture), section 7 (Scalability/performance), and section 11 (Maintainability)**. The original report is Markdown with no stable page numbering. P1 already supplied atomic `user_learning_stats`, verified-only `learning_quiz_best`, full-population ranking and several indexes; this phase preserves those authorities and removes the remaining dashboard/admin attempt-history grouping.

## Files and migration order

| Status | File | Purpose |
|---|---|---|
| NEW FILE | `migrations/0014_performance_indexes.sql` | Adds only missing user/activity, signup, notification-receipt and share-join indexes. |
| NEW FILE | `migrations/0015_summary_tables.sql` | Atomically maintained practice, user/day, curriculum-target, daily publication and leaderboard summaries. |
| NEW FILE | `src/db/summary-queries.ts` | Typed, bounded summary reads; UTC streak/goal/heatmap queries. |
| NEW FILE | `src/jobs/update-summaries.ts` | Leased atomic publication, bounded daily aggregation and lease retention. |
| UPDATED | `src/db/queries/analytics.ts` | Uses summaries for XP, practice progress, streaks, daily goals and heatmaps. |
| UPDATED | `src/db/queries/admin.ts` | Replaces global lesson/exercise/quiz scans with curriculum-size aggregates and published daily charts. |
| UPDATED | `src/app/admin/page.tsx` | Labels practice completion and server-verified quiz statistics accurately. |
| NEW FILE | `script/benchmark-database.ts` | Reproducible, synthetic, offline before/after benchmark. |
| NEW FILE | `tests/p2-database-summaries.test.ts` | Real SQL, erasure, concurrent publishers, failure/retry, boundaries and query plans. |
| UPDATED | `tests/database-d1.integration.test.ts` | Native workerd D1 migration, summary, plan and concurrent lease tests. |

Apply 0001–0013 normally, then **0014, then 0015**. Numbers 0010 and 0011 already belong to immutable P1 migrations; reusing them would corrupt migration history. The 0015 one-time backfill reads existing history. Rehearse its duration and D1 read/write budget on a staging restore, keep a pre-migration backup, and migrate before deploying the new readers. Native D1's compound-SELECT limit was caught during testing; the backfill uses independent statements that pass the real Wrangler/workerd path.

The illustrative `sessions(expires_at)`, recent exercise/quiz indexes and rate-limit expiry index already exist. Notifications use separate recipient, read and dismissal tables; there is no `notifications.dismissed` column. Shares derive owner via `files`, and rate limiting uses `rate_limit_buckets`, not an attempts-event table. Adding nonexistent columns or duplicate indexes would add failure or write cost without improving the running schema.

## Authority and event semantics

`user_learning_totals` is deliberately a **view**, not another mutable XP table. It combines canonical P1 `user_learning_stats` with per-user practice totals. `learning_exercise_summary` contains one row per user and lesson; multiple successful practice submissions still count as one completed exercise. SQL triggers run inside the original event transaction, so a retry/rollback cannot award XP twice. `incrementUserTotals(userId)` is a compatibility read of the already updated totals; it accepts no caller-provided XP delta.

Verified quiz rows alone update quiz totals and target comparisons. Legacy client-supplied scores cannot enter these aggregates. Exercises remain browser practice with zero verified XP. New practice rows are immutable: application erasure deletes them, and direct UPDATE now fails with `practice_attempt_is_immutable`.

`user_daily_activity` stores per-account UTC calendar-day event counters, without code, tokens, IPs, messages or URLs. Lesson views are events; changing the last-view timestamp no longer erases previous activity days. Goal/heatmap counts distinguish completed lessons, practice activity and verified quiz submissions. Repeated viewing does not produce another lesson completion. Daily activity is historical event volume, not a current file count or proof of mastery. Individual attempt deletion changes current practice/target totals; historical daily event volume is retained until account erasure. Daily XP records **net canonical award changes after migration**; historical best-score XP lacks an award-time ledger and is not assigned to invented past dates.

Heatmap reads cover at most 366 UTC days and use the `(user_id,day)` primary index. The current streak keeps one `streak_freezes` row (migration 0044, WI-23): the first read of a UTC day reads that row and the day keys since its last replayed day (at most 62), then saves it with one conditional write; later reads that day read only. Only a learner seen for the first time walks their consecutive day keys, stopping at the first gap. Each event updates a per-user/day row, avoiding a single global counter row contested by every learner. Target aggregates are one row per curriculum kind/scope/target. Their writes add overhead; hosted row-write and latency budgets must account for this.

## Jobs, freshness and failure recovery

- `leaderboard_cache`, a daily copy of the top 1,000 learners that no page read, and its rebuild were removed by migration 0038 (Phase 8, S7); the rebuild had cost about 8,000 rows read and 3,000 written a day. The leaderboard and exact rank remain live indexed reads on primary.
- `computeDailyStats('YYYY-MM-DD')` publishes one UTC day. The default is yesterday; hourly current-day refresh is supported. It reads at most **100,001** per-user/day rows and publishes only when the input contains at most **100,000**. If the bound is exceeded, the previous good snapshot stays intact and the job returns `over-limit`; increase capacity through a reviewed sharded design rather than publishing partial totals.
- A date and snapshot each have a 120-second lease. Jobs return `complete`, `busy` or `over-limit`; failures emit fixed, redacted event names and propagate. A crashed publisher's lease expires. A released lease is not a completed publication if the aggregate failed. Completed daily lease records are pruned after 31 days in batches of at most 1,000.
- Hourly `catchUpDailyStats()` checks only the last **31 closed UTC dates**, newest first, and retries at most **two** missing or stale publications per invocation. A snapshot is finalized only if its `updated_at` reaches the UTC end of that day. Busy leases stay in the bounded backlog; over-limit results are explicit operational failures. This recovers a failed midnight run without waiting for the next day or silently losing the final hour. Outages/gaps older than 31 days require manual one-day-at-a-time backfill.
- Daily admin charts are eventually refreshed reports. Immediately after upgrading they may be empty until aggregation runs. Backfill historical charts by invoking `computeDailyStats(day)` **one day at a time** for the desired dates; never start an unbounded whole-history job in an HTTP request. Root maintenance dispatch refreshes recent dates with bounded work; older gaps can be filled during an operator-run rehearsal.
- Watch `summary.daily_deferred`, `summary.daily_failed`, and `summary.leaderboard_failed`; inspect last publication timestamps and the private maintenance/health response. Do not retry a permanently oversized day continuously without changing the data partition strategy.

Account deletion cascades all user/day, practice and cached identity rows. Exclusion or suspension removes a cached learner immediately, and snapshot reads independently join current eligibility and the current display name. Published daily rows contain anonymous aggregate counts only; they do not carry user IDs or names. Reaggregating a day after erasure may lower its counts because the per-account source rows are gone. This is expected, not evidence of recovered personal data.

## Measured evidence

Command: `node --import tsx script/benchmark-database.ts` (or `pnpm benchmark:database` when wired). Exact output and `EXPLAIN QUERY PLAN` records are in `docs/evidence/database-benchmark.json`.

Measured 2026-09-07 on Node 24.19.0, SQLite 3.53.2, AMD EPYC 9V74. Synthetic in-memory fixture: **10,000 users, 500,000 practice attempts and 10,000 lesson rows**. Each case has five warmups and 40 sequential timed runs. These are local warm-cache microbenchmarks, **not hosted D1 latency, Worker capacity or 10,000 concurrent learners**.

| Query | Before p50 / p95 (ms) | After p50 / p95 (ms) | Plan change |
|---|---:|---:|---|
| Admin practice comparison | 109.4860 / 233.1746 | 0.0048 / 0.0265 | Full 500,000-row attempt scan and GROUP BY becomes indexed curriculum-target lookup. |
| One learner's practice progress | 0.0169 / 0.0212 | 0.0039 / 0.0046 | Per-user history grouping becomes indexed per-lesson summary rows. |
| One learner's exercise heatmap | 0.0125 / 0.0160 | 0.0036 / 0.0046 | Timestamp conversion/grouping becomes indexed UTC day range. |

The synthetic 0014/0015 backfill took 727 ms locally. The admin target query still sorts a small target set; the plan does **not** claim that all sorts disappear. No replica lag, network latency, D1 queue contention, cold start, CPU limits or new write amplification is represented here. Measure those through the hosted staging ramp before revising launch capacity claims.

The targeted local run passed **27 tests** across summary, native D1, database scaling and query-efficiency suites. It includes a real **100,001-user boundary** that proves oversized daily aggregation cannot replace the last good published row, 12 concurrent scheduler calls with one winner, error/lease release, exact privacy cascade, rename/visibility behavior and no forged quiz XP. Native tests execute the actual migration SQL and summary job SQL through Wrangler's pinned workerd D1, not a SQLite-shaped mock.

## Rollback

1. Pause summary maintenance and stop new P2 readers.
2. Restore the matching P1 application code first; P2 queries cannot run after their derived tables are dropped.
3. Keeping additive summaries temporarily is safe; prefer rolling forward with a corrected migration if business events continue.
4. If removing the schema is required, back up, then run `migrations/rollback/0015_summary_tables.sql` followed by optional `migrations/rollback/0014_performance_indexes.sql` during a maintenance window. These explicitly remove only new derived objects/indexes.
5. Do not edit old migrations or manually erase migration markers on a live database. A later redeploy must use a new reviewed recreation migration, or restore the matching pre-0014 backup into the rehearsed destination with migration history intact.
6. Validate P1 XP, verified assessment, session revocation, storage accounting and account erasure after the code rollback. Restoring a database backup requires deletion replay and matching R2 recovery under the existing runbook.
