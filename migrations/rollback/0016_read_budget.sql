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
