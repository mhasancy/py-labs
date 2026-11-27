-- Rollback companion for 0034 (index-only; safe to retain).
-- Run only after rolling every deployment back to a version that does not
-- read season badges. Pause/drain writes and take a backup first.
-- No tables, columns, triggers, archives or ledger rows are removed.
DROP INDEX IF EXISTS season_course_archive_user;
DROP INDEX IF EXISTS season_archive_user;
-- Keep the database migration tracking entry unless deliberately replaying a
-- reviewed forward migration; this script alone does not update migration history.
