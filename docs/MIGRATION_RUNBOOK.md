# Database migration and recovery runbook

Audit §2/§9. Canonical application schema is `migrations/*.sql`; no runtime DDL. Users and legacy quiz-attempt IDs are integers. New assessment/certificate identifiers are random strings with integer foreign keys where appropriate.

For an existing v1.7.3 installation, **apply 0017 before starting v1.7.4**. Keep the configured database, uploaded objects, administrator and learning history. No reseeding is required. Migration 0017 adds an immutable receipt for the XP actually earned by a new verified quiz result; historical receipts remain `NULL`. See [V1_7_4_UPDATE.md](V1_7_4_UPDATE.md). The current app requires every migration through **0027**.

## Ordered application

1. Isolate/drain old writers and enable storage pause. Take a SQLite backup using its backup API or a D1 native export and separate R2 inventory. Copying only a live SQLite `.db` file loses committed WAL pages.
2. Apply existing `0001`–`0007` first. If migrating an old database before `0007`, resolve duplicate notification versions with the documented preparation script from `IMPLEMENTATION_DATABASE.md`. Never change the already-applied `0007` file or discard read/dismiss edges.
3. Apply new migrations in lexical order:

| Order | Migration | Effect and compatibility |
|---|---|---|
| 8 | `0008_assessment_integrity.sql` | Server-owned issued attempts/question snapshots, verified result flag, practice-only progress and random certificate issuance. Historical grades are unverified; qualifying exam retake required. |
| 9 | `0009_auth_security.sql` | Atomic rate buckets/recovery guards, session inactivity/revocation, safe synthetic addresses. Existing sessions and one-time proofs are revoked. |
| 10 | `0010_storage_accounting.sql` | Durable inventory/reservations/ledger, version CAS, cleanup outbox, quarantine, legacy baseline gate. Pause until the real R2 inventory and billing baseline are reconciled. |
| 11 | `0011_database_scaling.sql` | Incremental learning/quiz summaries, rank/read indexes and monotonic transition support. Backfill may take time; rehearse against production-sized synthetic data. |
| 12 | `0012_privacy_retention.sql` | Feedback minimization, budgets, retention indexes and account-erasure behavior. Removed diagnostics cannot be recovered from application tables. |
| 13 | `0013_observability.sql` | Fixed-cardinality operational counters and retention indexes. Metrics contain event counts, not request bodies or identities. |
| 14 | `0014_performance_indexes.sql` | Add only missing measured read indexes; preserve prior schema/index identities and avoid duplicate write amplification. |
| 15 | `0015_summary_tables.sql` | Expand-only practice/daily summaries, totals view, leaderboard cache and job leases. Historical daily XP is not invented. Per-account summary/cache rows cascade on erasure. |
| 16 | `0016_read_budget.sql` | Atomic per-user playground counter and two partial history indexes. One-time counter backfill; apply before code that reads `playground_runs`. |
| 17 | `0017_quiz_xp_awards.sql` | Nullable `quiz_attempts.xp_earned` records each newly finalized result's actual best-score improvement/first-perfect award. New app reads and inserts it; old hardened writers may omit it. Existing receipts stay `NULL`; no historical award reconstruction or change to authoritative total XP. |
| 18 | `0018_xp_and_timers.sql` | One-time rewards, exercise/worked-example/timer/notification XP records, name-penalty tracking and the `user_xp_events` ledger. Rebuilds `user_learning_stats` with a stored `xp` column and recreates its triggers. |
| 19 | `0019_quiz_indexes_and_rewards.sql` | Unique issued-attempt index and verified-quiz lookup indexes. |
| 20 | `0020_user_font_preferences.sql` | Per-learner global and per-page text scale. |
| 21 | `0021_clear_previous_notifications.sql` | **Destructive:** deletes all notifications with their read and dismissal records. |
| 22 | `0022_backup_and_reset_progress.sql` | **Destructive:** copies learning state into `backup_*` tables, then deletes progress, attempts, rewards, XP events, achievements, review items and certificates and zeroes learning statistics. |
| 23 | `0023_force_name_change.sql` | Adds the `users.force_name_change` flag. |
| 24 | `0024_first_attempt_quiz_xp.sql` | Quiz XP comes from the first verified attempt's receipt (+2 correct / −2 incorrect floored at zero, +10 perfect); best-score rows stop rescoring XP. No backfill. |
| 25 | `0025_performance_indexes_2.sql` | Index-only: admin directory, leaderboard rank and owned-file listings. |
| 26 | `0026_drop_progress_backups.sql` | **Irreversible:** drops the 16 `backup_*` tables from 0022, which account erasure never reached (audit F007). Export them to access-controlled storage first only if an archive is wanted. |
| 27 | `0027_xp_ledger_completeness.sql` | Adds `user_learning_stats.other_xp` (backfilled once from events) for the leaderboard, and records ledger events for quiz receipts and lesson completion from then on without applying them twice (audit F016). Earlier awards are not backfilled. |
| 28 | `0028_lesson_timer_off.sql` | Admin per-learner lesson timer switch (removed by 0029). |
| 29 | `0029_drop_study_timers.sql` | **Irreversible contract migration:** drops `user_timer_records` and `user_lesson_timer_off`. Code before P0 still reads them, so `pnpm deploy:cf` applies it only after the new Worker is live, exporting both tables to `backups/` first. Owner-approved archives of both hosted databases were also taken on 2026-11-13. Timer XP already earned stays in `user_xp_events`. |
| 30 | `0030_xp_ledger.sql` | XP plan X1. Adds the append-only `xp_ledger` (positive integer awards, unique idempotency key, UTC `season_id` generated from `created_at`, optional course id). Records each learner's current XP once as a `legacy` row (plus zero-amount `legacy` markers reserving the award keys of lessons already completed), then closes that source. From here on only a ledger insert changes `user_learning_stats.xp`; a guard trigger refuses any other change. Quiz receipts, lesson completion (+10, once per learner and lesson) and positive `user_xp_events` reach XP through ledger bridges until X2; deletes, un-completion and negative events no longer subtract. Expand migration, but 0029 must be applied first: the planner refuses a pending set that mixes the two. |
| 31 | `0031_xp_award_paths.sql` | XP plan X2. Drops the 0030 ledger bridges and the 0027 `user_xp_events` mirrors (keeping the `lessons_completed` triggers), closes the `event` source, adds `quiz_attempts.xp_in_ledger` (new receipts live in the ledger) and freezes `xp_award_baseline`: per learner, source and target, the XP the new rules credit for pre-switch best results, net of bridged rows. Expand migration: `script/deploy.mjs` applies it right before the X2 Worker deploy, because the X2 code needs `xp_in_ledger` and the baseline. Old code still running in that gap records awards that no bridge pays (nothing is paid twice; a retake earns a lost quiz award again). Rollback: leave installed and repair forward. |
| 32 | `0032_season_summaries.sql` | XP plan X3. Adds `user_season_course_xp` (per learner, UTC season and course) and `user_season_xp` (per learner and season, across courses), summarised once from existing ledger rows and then kept by a second ledger insert trigger: season XP, lessons completed that season (lesson award rows) and the latest award time. Guards refuse any other insert, update or delete, so both always equal the ledger; erasure removes them through the users cascade. Adds rank indexes for the season boards and a partial ledger index for the guards. Each award now also writes two summary rows and reads the learner's ledger rows for that season. Expand migration, applied before the Worker deploy; older code never reads it. Rollback: leave installed and repair forward. |
| 33 | `0033_season_close.sql` | XP plan X4. Adds `seasons` (one row per season the close job has seen; `starts_at` and `ends_at` checked against the season id, `closed_at` set once, never before the season ended by the database clock, and final after that; no deletes), `season_archive` (overall board) and `season_course_archive` (course boards), which hold ids, rank and XP only, with one learner per rank. Guards: archive rows are written only for an ended, unclosed season and must equal the learner's season summary; after the close they never change and leave only through the users cascade. A ledger award whose season is closed aborts its statement (only a clock over an hour behind can meet this, because the job waits an hour after the end). Each award now also reads one `seasons` key. Expand migration, applied before the Worker deploy; older code never reads or writes these tables. Rollback: leave installed and repair forward. |
| 34 | `0034_season_badge_indexes.sql` | XP plan X5. Index-only: `season_course_archive_user` and `season_archive_user`, learner-first indexes on both archives, for season badge reads and the users cascade on erasure (0033 keyed both by season first, so a learner lookup scanned the whole archive). No table, column, trigger or data change; older code runs unchanged. Rollback: `migrations/rollback/0034_season_badge_indexes.sql` drops both, safe to retain. |

```bash
pnpm db:migrate:local
# Remote: the app deploy applies pending migrations in order (see below).
pnpm deploy:cf:staging
# Only after staging rehearsals and production containment:
pnpm deploy:cf
```

`script/deploy-migrations.mjs` decides the order. Expand migrations are applied after the deploy gates and before the Worker deploy. Contract migrations in `CONTRACT_MIGRATIONS` (they drop objects the live code may still read) are applied after the new Worker is live, once their dropped tables are exported to gitignored `backups/`; a failed export leaves the migration unapplied. A pending set mixing both kinds is refused, because `wrangler d1 migrations apply` applies everything pending at once. `pnpm db:migrate:d1` / `pnpm db:migrate:d1:staging` remain for maintenance windows; do not use them to pre-apply a contract migration. A new contract migration must be added to `CONTRACT_MIGRATIONS` with the tables it drops.

Wrangler owns remote migration tracking; `_pylabs_migrations` tracks standalone SQLite. Do not copy one migration ledger into the other. Each migration runs atomically in the tool's supported transaction mechanism; application D1 code uses conditional statements/batches, never an async interactive transaction across R2.

4. Verify `PRAGMA foreign_key_check`, expected migration records, retained counters, verified quiz summaries and the authenticated readiness endpoint. Use `pnpm test:integration` for synthetic SQLite and native local D1 behavior. Local workerd is not hosted D1 load evidence.
5. Complete storage baseline reconciliation, migrate secrets, validate the independent runner and only then reopen writes. Existing unsupported files are quarantined; do not bypass that state to preserve downloads without a scanning decision.

## Rollback per migration

These migrations contain security state changes. An automatic destructive down migration would re-enable the vulnerabilities or erase billing/issuance evidence. Every rollback starts by closing traffic, disabling Cron where appropriate, pausing storage, draining requests and taking a new restricted export/inventory.

| Migration | Supported recovery procedure |
|---|---|
| 0008 | Preserve issuance and finalized-attempt records. Correct invalid issuance by revocation, not deletion/reissuing an old ID. If a schema restore is necessary, restore the pre-migration snapshot into a new database, reapply corrected 0008 and invalidate historical grades again. Reconcile certificates issued since the snapshot before serving verification. |
| 0009 | Never restore revoked sessions, OTPs or old exposed secrets. Keep revocation triggers and use a forward repair. A restored pre-migration database must have proofs revoked and the corrected migration reapplied before traffic. Reauthentication is expected. |
| 0010 | Keep immutable usage evidence and the cleanup queue. Restore D1 and a matching R2 object set into separate resources, carry forward consumed monthly operations and reconcile all post-snapshot keys. Keep writes paused until a corrected metered Worker and verified baseline are ready. |
| 0011 | Source attempts/progress remain authoritative. Rebuild corrected summary tables/triggers from verified canonical records during maintenance; do not restore forged legacy quiz XP. Use a compatible hardened Worker until rebuilt. |
| 0012 | Privacy deletion/minimization is intentionally irreversible. Restore only into restricted recovery resources, immediately reapply erasure/retention requirements and replay the deletion journal before any service access. Do not re-expose erased feedback from backups. |
| 0013 | Event counters can be rebuilt empty during maintenance if corrupt, accepting a documented monitoring gap. Keep raw application data untouched, apply corrected metric schema, and verify alerts before traffic. |
| 0014 | Prefer leaving additive indexes during Worker rollback. If measured regression requires removal, the optional [0014 inverse](../migrations/rollback/0014_performance_indexes.sql) removes only its five new indexes. Follow the prerequisites and migration-ledger procedure in [MIGRATION_ROLLBACK.md](MIGRATION_ROLLBACK.md). |
| 0015 | Prefer leaving additive summaries or repairing forward. Past 0018 the inverse is **unsafe: do not run it** (every XP event then fails; audit F013). The optional [0015 inverse](../migrations/rollback/0015_summary_tables.sql) removes only P2 summary objects after a compatible hardened P1 code rollback and verified backup. Preserve P0/P1 security/privacy triggers and actual award-time semantics; follow [MIGRATION_ROLLBACK.md](MIGRATION_ROLLBACK.md) before running it. |
| 0016 | Keep the additive counter/triggers/indexes during code rollback. Past 0018 the inverse is **unsafe: do not run it** (it drops the `playground_runs` column current code reads; audit F013). The optional [0016 inverse](../migrations/rollback/0016_read_budget.sql) requires a compatible hardened app that no longer reads the counter, drained writes and a verified backup. Follow the existing migration-ledger procedure; do not remove learning history. |
| 0017 | Keep the nullable receipt column and return to compatible hardened app/runner code. Older writers omit the receipt while unchanged summary triggers continue awarding XP. Preserve recorded receipts; do not estimate historical awards or rewrite verified attempts. Prefer forward repair; a full restore requires a separate restricted resource and replay of subsequent revocation/erasure obligations. See the 0017 section in [MIGRATION_ROLLBACK.md](MIGRATION_ROLLBACK.md). |
| 0018–0027 | Leave installed during a code rollback and repair forward. Only 0025 has a safe inverse ([index-only](../migrations/rollback/0025_performance_indexes_2.sql)). 0021, 0022 and 0026 deleted data that no script restores; never restore pre-0022 snapshots over live data. See the 0018–0025 section and rollback-script status in [MIGRATION_ROLLBACK.md](MIGRATION_ROLLBACK.md). |
| 0030 | Leave installed during a code rollback: older code writes lesson progress, quiz receipts and `user_xp_events`, and the bridges turn those into ledger rows, so XP keeps working. No inverse script. Never delete or edit ledger rows to correct XP (the triggers refuse it); repair forward with a new migration. |
| 0032 | Leave installed during a code rollback: the trigger keeps the season summaries equal to the ledger whatever code runs. No inverse script. Never edit summary rows (the guards refuse it); a wrong summary means a wrong ledger row, which is repaired forward. |
| 0033 | Leave installed during a code rollback: older code never runs the close job, so seasons simply stay open until the job returns, and the late-award guard only matters for closed seasons. No inverse script. A closed season cannot be reopened or rewritten (the guards refuse it); a wrong archive is an incident to record, not a row to edit. To recover from a close that should not have happened, restore a matched snapshot into new resources (below). |

For these migrations, the disaster-recovery alternative is a matched D1/R2 snapshot restored into **new resources**, followed by all corrected security migrations and revocation replay. Do not point the audited old uploader/auth/quiz Worker at this schema. Worker rollback alone does not roll back D1 or R2.

## Recovery targets and drill

- Worker rollback target: ≤5 minutes after the incident commander declares rollback; measure it in staging.
- Proposed data RPO: ≤15 minutes; achievable only with an operational backup/change-recovery process and the account's confirmed Time Travel retention. R2 object recoverability must be separately established.
- Proposed data-restore RTO: ≤60 minutes for the rehearsed production-sized dataset; record the measured restore/inventory duration and adjust the commitment before launch.
- Record previous Worker version, D1 bookmark/export, exact R2 inventory, credentials, migration state, post-snapshot changes and who verified the drill. Keep credentials outside the record.

Native commands are available as `pnpm exec wrangler rollback VERSION_ID`, `wrangler d1 time-travel info DB`, `wrangler d1 time-travel restore DB --bookmark BOOKMARK`, and `wrangler d1 export DB --remote --output PATH`. Review `--help` and select `--env staging` for drills; never restore production simply to test this runbook. Confirm Time Travel retention and backup permissions in your account.

`pnpm import:sqlite` is a **legacy data migration tool**, not a full current-site backup. It creates a consistent source snapshot and D1-compatible SQL without `BEGIN`/`COMMIT`, excludes sessions/recovery grants, and preserves supported later notification/override tables. Use native D1 export/Time Travel plus R2 backup for full security-ledger recovery.

The P2 migration sequence and expand/contract compatibility are detailed in [MIGRATION_ROLLBACK.md](MIGRATION_ROLLBACK.md). Existing0010/0011 filenames are immutable; P2 additions use0014/0015.
