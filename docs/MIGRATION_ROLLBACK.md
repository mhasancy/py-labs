# Migration rollback and forward recovery

Audit reference: §9 deployment/recovery and §11 documentation drift. See [MIGRATION_RUNBOOK.md](MIGRATION_RUNBOOK.md) for the original security rollout. A Worker rollback changes executable code; it never reverses D1 migrations or R2 objects.

## Rollback script status (audit F013, 2026-09-24)

Each inverse in `migrations/rollback/` was run against a scratch database with every migration through 0025 applied, followed by an XP event insert and a user insert. Only the index-only inverses are safe on the current schema.

| Script | Result on the current schema | Status |
|---|---|---|
| `0011_database_scaling.sql` | Runs, then every XP event fails: `no such table: main.user_learning_stats`. It drops the only XP store. | **Unsafe. Do not run.** |
| `0014_performance_indexes.sql` | Runs; XP events and sign-ups still work. | Safe (index-only). |
| `0015_summary_tables.sql` | Runs, then every XP event fails: `no such table: main.user_daily_activity`. The 0018 XP trigger writes the tables it drops. | **Unsafe. Do not run.** |
| `0016_read_budget.sql` | Runs, but drops `playground_runs`, which 0018 rebuilt and all current code reads. | **Unsafe. Do not run.** |
| `0022_restore_progress.sql` | Deleted. It emptied each progress table and then failed partway (`table user_learning_stats has 12 columns but 13 values were supplied`), and it would also reinsert erased learners' data and verified attempts that `verified_quiz_guard` rejects. Migration 0026 drops the `backup_*` tables it read (audit F007). | **Removed.** |
| `0025_performance_indexes_2.sql` | Runs; XP events and sign-ups still work. | Safe (index-only). |
| `0034_season_badge_indexes.sql` | Not part of the 2026-09-24 rehearsal and not yet run against a scratch database. It drops only two indexes, so it is index-only by inspection. | Index-only, not rehearsed. Rehearse before use. |

On this schema, recover by repairing forward: write a new numbered migration, rehearse it on a restricted copy, and restore data only through the process in "Data recovery after rollback" below. The unsafe scripts stay in the repository as history, with a warning header, and must not be used on a database past the migration they invert.

## Current sequence and naming

Apply existing `0001`–`0013` unchanged, then `0014_performance_indexes.sql`, `0015_summary_tables.sql`, `0016_read_budget.sql`, `0017_quiz_xp_awards.sql`, `0018_xp_and_timers.sql`, `0019_quiz_indexes_and_rewards.sql`, `0020_user_font_preferences.sql`, `0021_clear_previous_notifications.sql`, `0022_backup_and_reset_progress.sql`, `0023_force_name_change.sql`, `0024_first_attempt_quiz_xp.sql`, `0025_performance_indexes_2.sql`, `0026_drop_progress_backups.sql` and `0027_xp_ledger_completeness.sql`, in that order. The requested P2 names `0010_performance_indexes.sql` and `0011_summary_tables.sql` would collide with deployed storage/scaling migrations. They are deliberately numbered 0014/0015. Do not rename old files or edit migration tracking records to make numbers match a prompt.

| Migration | State that must survive rollback | Safe recovery path |
|---|---|---|
| `0008_assessment_integrity.sql` | Issued/finalized attempts, canonical revisions, verified status and certificate issuance/revocation | Roll forward. Preserve issued certificate IDs. If restoring data, reconcile all post-snapshot issuance and invalidate historical client-scored authority before traffic. |
| `0009_auth_security.sql` | Revoked credentials/proofs and distributed budgets | Keep revocation and atomic proof consumption active. Never resurrect archived sessions/OTPs or exposed secrets. Restore into restricted resources and revoke/reapply before service. |
| `0010_storage_accounting.sql` | Immutable metering, reservations, inventory, quarantine and deletion outbox | Keep storage paused; preserve actual consumed operations and queued keys. Match the D1 restore with R2 inventory. Reconcile external/in-flight writes and baseline before unpausing. |
| `0011_database_scaling.sql` | Verified XP source and monotonic completion | Derived totals can be rebuilt from canonical verified source rows during maintenance. Keep a compatible hardened Worker. Do not re-enable client-score aggregation. |
| `0012_privacy_retention.sql` | Identifying-feedback erasure, quota guards and removed diagnostics | Keep privacy triggers active during code rollback. Redaction is intentionally irreversible. Reapply post-snapshot deletion obligations before any restored data becomes visible. |
| `0013_observability.sql` | Fixed-cardinality diagnostic counters | Corrupt aggregates can restart empty under a reviewed forward repair; record the monitoring gap. No reason to restore raw learner data or secrets for metrics. |
| `0014_performance_indexes.sql` | No authoritative data changes | Prefer leaving additive indexes installed during a Worker rollback. The [0014 inverse](../migrations/rollback/0014_performance_indexes.sql) removes only the five indexes introduced by this migration; use it only for a measured regression after the checks below. |
| `0015_summary_tables.sql` | Authoritative `user_learning_stats`, verified attempts, lesson progress and practice attempts; account-erasure cascades | Prefer leaving the additive schema installed or repairing it forward. The [0015 inverse](../migrations/rollback/0015_summary_tables.sql) removes P2 summary triggers, view, derived tables and leases after restoring compatible hardened P1 code. It leaves P0/P1 authoritative tables and security/privacy triggers intact. Removing daily summaries loses derived event aggregates; do not fabricate their historical XP when rebuilding. |

## Expand/contract procedure

The P2 schema expands the database with indexes, bounded summaries, derived views and scheduling leases. It does not rename canonical tables. `user_learning_totals` is a view over the existing authoritative XP/lesson counters plus practice totals; creating another writable XP authority would risk drift. Existing P0/P1 query exports remain available through compatibility re-exports while callers move into domain modules.

1. Rehearse 0014/0015 against a production-sized synthetic copy. Measure the migration backfill and write amplification, not just the final query latency. Record old/new migration ledgers and test `PRAGMA foreign_key_check`.
2. Drain old writers for the migration/backfill window. Apply the expansion using Wrangler's native migration mechanism. Do not wrap R2 work in a SQL transaction or use an unsupported interactive D1 callback.
3. Deploy the compatible application. Verify canonical/derived totals, current eligibility, account erasure, migration schema checks and job completion. Historical daily counts have documented source limits; daily XP starts at the migration because no historical award-time ledger exists.
4. Retain compatibility exports through the rollback period. Remove them only in a future separately reviewed contract release with consumers migrated and an explicit minimum schema version.

The 0015 trigger intentionally rejects updates to immutable practice attempts. Corrections are performed through an audited forward migration or deletion/reinsertion preserving accounting, not arbitrary runtime UPDATEs. Keep older clients from reviving trusted mastery flags.

## Rehearsal and rollback steps

The configured production Worker is `pylabs`, D1 database `mahadi-labs`, binding `DB`, R2 bucket `mahadi-labs`; staging uses `pylabs-staging`, `mahadi-labs-staging` and a distinct runner. Confirm exact IDs from `wrangler.jsonc` and your deployment record. Its all-zero staging database ID is a placeholder until provisioned.

1. Appoint an incident owner, record the current and previous Worker versions, pause the rollout, and contain affected writes at the edge or through the reviewed storage pause deployment. Drain in-flight work. Do not silently disable metering, erasure or authorization.
2. Take a fresh restricted D1 export/bookmark and R2 inventory before any recovery write. For local SQLite use `pnpm db:backup:local` (backup API), never copy a live `.db` without its WAL.
3. Verify the previous Worker was a hardened version compatible with the current schema and runner contract. The audited pre-P0/P1 Worker is not a safe rollback target.
4. For a **staging drill**, select the recorded version explicitly:

```bash
pnpm exec wrangler rollback PREVIOUS_STAGING_VERSION --env staging
pnpm exec wrangler d1 migrations list DB --remote --env staging
pnpm exec wrangler d1 execute DB --remote --env staging --command "PRAGMA foreign_key_check"
```

5. Check liveness, protected readiness, cookie/header behavior, a synthetic verified assessment, file authorization/overwrite/revoke, self-erasure and both maintenance modes. Compare D1/R2 counters and pending cleanup before reopening writes.
6. Record actual rollback duration, data loss (if any), queue state and who accepted recovery. Proposed RTO/RPO values in the earlier runbook remain targets until rehearsed on hosted resources.

For production, choose the production version and environment only after the incident decision and review the installed Wrangler `--help`. Do not reuse a staging ID. No down-migration command here is authorized as a routine deployment action.

## Optional P2 schema inverse

Use the supplied inverse scripts only when leaving the expansion installed or repairing forward cannot resolve the incident. Rehearse on a restricted staging copy first. Restore compatible hardened P1 application code and its scheduler, pause affected writers and P2 jobs, and verify a matching D1 backup plus the separate R2 inventory before proceeding. P2 application code requires these objects and must not serve against the reduced schema.

Run inverses in reverse order, removing 0015 summaries before optionally removing 0014 indexes:

```bash
pnpm exec wrangler d1 execute DB --remote --env staging --file migrations/rollback/0015_summary_tables.sql
pnpm exec wrangler d1 execute DB --remote --env staging --file migrations/rollback/0014_performance_indexes.sql
pnpm exec wrangler d1 execute DB --remote --env staging --command "PRAGMA foreign_key_check"
```

The 0015 inverse drops only P2 summary triggers, `user_learning_totals`, `learning_target_analytics`, `summary_job_leases`, `leaderboard_cache`, `daily_activity_stats`, `user_daily_activity`, `user_practice_totals` and `learning_exercise_summary`. Canonical assessment/XP records, account erasure, storage accounting and pending physical-deletion obligations remain. The 0014 inverse is optional; keeping indexes avoids rebuild work. These files are deliberately outside the forward migration directory's applied sequence.

Neither inverse changes Wrangler's migration ledger or the standalone SQLite `_pylabs_migrations` ledger. Record this deliberate code/schema state in the incident log; `db:migrate` will not automatically rerun a migration already recorded as applied. To return to P2, use a reviewed new forward migration that recreates and backfills the derived objects, or restore a verified P2 snapshot into restricted resources and replay all subsequent erasure, revocation and storage obligations. Do not edit old migration files or clear migration history to force a rerun. Verify the restored P2 schema, canonical totals, eligibility, erasure cascades and both cron modes before restoring P2 code and traffic.

## Data recovery after rollback

If database/object recovery is necessary, restore into new restricted resources and validate before changing bindings. Preserve the old resources for investigation under the retention policy. Native D1 Time Travel/export and separate R2 recovery must be planned together; one does not restore the other.

Replay post-snapshot account/feedback deletion, session/proof revocation, certificate revocation and file-share changes. Reconcile all object keys and consumed billing operations since the snapshot. Apply missing 0014/0015 migrations or corrected new forward migrations according to the restored migration ledger, rebuild derived summaries, and verify privacy cascades. Only then update reviewed bindings and reopen traffic.

Never "fix" a failed restore by clearing the deletion outbox, refunding operation counters, clearing quarantine, trusting historical quiz scores or exposing erased feedback. If those invariants cannot be preserved, keep the affected feature unavailable and repair forward.

## v1.7.1, 0016_read_budget.sql

Apply after 0015 before serving v1.7.1. The migration backfills the per-user playground counter once and adds two partial history indexes. Rehearse read/write costs on a copy and budget the production migration separately from normal traffic. No credential, file or assessment reset is introduced.

For an application rollback, retain the additive column/triggers/indexes; the previous v1.7 source does not read the new column. A deliberate schema rollback is provided in `migrations/rollback/0016_read_budget.sql`: first stop/drain writes and roll every deployment back to code that does not read playground_runs, take a backup, then run the reviewed inverse script. Do not restore revoked sessions or deleted account data. Reapplying requires an explicitly reviewed migration-history decision.

## v1.7.4, 0017_quiz_xp_awards.sql

Apply after 0016 **before serving v1.7.4**. For standalone Node development run `pnpm db:migrate:local`; for Cloudflare apply the existing environment's D1 migrations through the deployment runbook. Keep the existing database, administrator and learning history. No seed, credential reset or runtime DDL is required.

The migration adds nullable `quiz_attempts.xp_earned`. New server finalizations compute the incremental best-score award and first-perfect bonus in the same `INSERT SELECT` as the committed result, before the existing aggregate triggers execute. Replaying a finalized attempt returns its original recorded award. A repeat or lower score normally earns zero; concurrent attempts cannot both claim the same improvement. The generated `user_learning_stats.xp` remains the only XP authority and uses unchanged weights: five per improved correct answer, plus a one-time 15-point perfect bonus per scope/target. The added award lookup reads one indexed `learning_quiz_best` row, not attempt history or a global before/after total.

Historical rows remain `NULL`, including rows written by older hardened code during a rolling deployment. `NULL` means the amount was not recorded; it is not zero and must not be reconstructed from today's score or total XP. The existing immutable verified-attempt trigger also protects this field. SQLite may inspect existing rows while validating the added column's CHECK constraint, so rehearse and budget this one-time migration separately from normal request reads; there is no history backfill or per-request history scan.

For a code rollback, restore the compatible v1.7.3 application and runner together and **leave 0017 installed**. Older hardened writers omit the optional column and continue operating safely. Verify existing awarded rows and canonical totals remain unchanged; do not update records to zero, replay them for awards, or clear migration history. There is no routine destructive inverse: dropping this field loses immutable award records while providing no benefit to the compatible prior code. If schema removal becomes necessary during a reviewed incident, export these records first, stop affected writers, rehearse a new forward migration on a restricted copy and reconcile every retained award before reopening traffic.

## 0018–0025, timers, rewards, preferences, reset, quiz policy, indexes

Apply after 0017 in numeric order before serving current code. `0018_xp_and_timers.sql` unifies XP events, study timers, bookmarks and learning-state persistence; `0019_quiz_indexes_and_rewards.sql` enforces idempotent attempt uniqueness with fast query paths; `0020_user_font_preferences.sql` stores global/per-page font scales; `0021_clear_previous_notifications.sql` purges legacy/test notifications with their read/dismissal logs; `0022_backup_and_reset_progress.sql` backs up then zeroes learning progress, attempts, rewards and XP (destructive by design; `0026_drop_progress_backups.sql` later drops those `backup_*` copies, because account erasure never reached them, so pre-reset progress cannot be restored from D1); `0023_force_name_change.sql` adds the `users.force_name_change` flag; `0024_first_attempt_quiz_xp.sql` redirects quiz XP to first-attempt receipts (+2 correct / −2 incorrect floored at zero, +10 first perfect; retakes earn nothing) and stops best-score rows from rescoring XP; `0025_performance_indexes_2.sql` adds covering indexes for the admin directory, leaderboard rank and file listings (see `migrations/rollback/0025_performance_indexes_2.sql` for its inverse, the only post-0016 migration with one). `0027_xp_ledger_completeness.sql` adds `user_learning_stats.other_xp` (backfilled from events), stops `quiz` and `lesson` ledger events from changing XP a second time, and records a ledger event for each quiz receipt and lesson completion from then on; earlier awards are not backfilled. Keep it installed during a code rollback: older code ignores the column and the extra ledger rows. `0026_drop_progress_backups.sql` is irreversible; if an archive is wanted, export the `backup_*` tables to access-controlled storage before applying it and route erasure requests there.

For a code rollback, leave 0018–0025 installed: pre-0024 writers compute the older best-score XP math and remain compatible readers, and the 0025 indexes are invisible to old code. Never roll back to code that predates 0017's `xp_earned` handling while 0024 triggers reference it; never restore pre-0022 progress snapshots over live data (they would resurrect revoked sessions, OTPs and forged authority). Forward-fix, do not downgrade, the schema.

## 0030 to 0034, XP ledger and seasons

Apply after `0029_drop_study_timers.sql` (the planner refuses a pending set that mixes the 0029 contract migration with these expand migrations), then `0030_xp_ledger.sql`, `0031_xp_award_paths.sql`, `0032_season_summaries.sql`, `0033_season_close.sql` and `0034_season_badge_indexes.sql` in that order, before the Worker that reads them. The schema summary is in [DATABASE_AND_MIGRATIONS.md](DATABASE_AND_MIGRATIONS.md#xp-ledger-and-seasons-migrations-0030-to-0034).

| Migration | State that must survive rollback | Safe recovery path |
|---|---|---|
| `0030_xp_ledger.sql` | Every ledger row, the one `legacy` total and the zero-amount `legacy` key markers per learner, and `user_learning_stats.xp` equal to the ledger sum | Leave installed; no inverse script. Never delete, edit or offset ledger rows (the append-only, no-delete and authority guards refuse it). Correct a wrong award by a reviewed forward migration. |
| `0031_xp_award_paths.sql` | The frozen `xp_award_baseline`, `quiz_attempts.xp_in_ledger` receipts and the closed `event` source | Leave installed; no inverse script. Do not roll the Worker back past X2: pre-X2 code writes awards that no bridge pays. Recreating the bridges would pay awards twice. Never recompute the baseline. |
| `0032_season_summaries.sql` | Both season summaries equal to the ledger | Leave installed; no inverse script. The trigger keeps them correct under any code. A wrong summary means a wrong ledger row; repair that forward. |
| `0033_season_close.sql` | `seasons.closed_at`, both archives and the late-award guard | Leave installed; no inverse script. Older code never runs the close job, so seasons stay open until it returns. A closed season is final; recover a wrong close only by restoring a matched snapshot into new resources and replaying erasure, as in "Data recovery after rollback" above. |
| `0034_season_badge_indexes.sql` | No authoritative data changes | Prefer leaving the indexes installed. The [0034 inverse](../migrations/rollback/0034_season_badge_indexes.sql) drops only `season_archive_user` and `season_course_archive_user`; run it only after rolling back to code that does not read season badges, with writes drained and a backup taken. It is not rehearsed (see the status table above). |

A restored database must never bring back an erased learner's ledger, summary or archive rows: reapply the deletion journal before the restored copy serves traffic, because names on past boards are read live but the ids and ranks would reappear.
