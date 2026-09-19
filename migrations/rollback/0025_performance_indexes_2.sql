-- Rollback companion for 0025 (index-only; safe to retain).
-- Run only after rolling every deployment back to a version that does not
-- rely on these orderings. Pause/drain writes and take a backup first.
-- No tables, columns, triggers, learning history or accounting are removed.
DROP INDEX IF EXISTS files_quarantined_created;
DROP INDEX IF EXISTS files_owner_created;
DROP INDEX IF EXISTS learning_stats_rank;
DROP INDEX IF EXISTS learning_stats_lessons;
DROP INDEX IF EXISTS admin_users_name;
DROP INDEX IF EXISTS admin_users_last_seen;
-- Keep the database migration tracking entry unless deliberately replaying a
-- reviewed forward migration; this script alone does not update migration history.
