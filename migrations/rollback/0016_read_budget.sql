-- UNSAFE ON THE CURRENT SCHEMA (audit F013, 2026-09-24). Do not run.
-- It drops user_learning_stats.playground_runs and its triggers, which 0018
-- rebuilt and current code reads, and no application version compatible with
-- 0017-0025 works without that column. Usable only on a database stopped at
-- 0016. Repair forward instead; see docs/MIGRATION_ROLLBACK.md.
-- Prefer retaining this additive schema during a code rollback.
-- Run only after rolling every app/runner deployment back to a compatible version
-- that does not read playground_runs. Pause/drain writes and take a backup first.
-- No uploaded files, learning history, security controls or accounting are removed.
DROP TRIGGER IF EXISTS learning_playground_update;
DROP TRIGGER IF EXISTS learning_playground_delete;
DROP TRIGGER IF EXISTS learning_playground_insert;
DROP INDEX IF EXISTS quiz_verified_user_recent;
DROP INDEX IF EXISTS issued_unfinished_expiry;
ALTER TABLE user_learning_stats DROP COLUMN playground_runs;
-- Keep the database migration tracking entry unless deliberately replaying a
-- reviewed forward migration; this script alone does not update migration history.
