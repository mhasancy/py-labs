-- Maintenance window only: current application queries require these tables.
-- Prefer a forward repair; never roll back to client-trusted scoring code.
DROP TRIGGER IF EXISTS learning_user_insert;
DROP TRIGGER IF EXISTS learning_user_update;
DROP TRIGGER IF EXISTS learning_visibility_insert;
DROP TRIGGER IF EXISTS learning_visibility_update;
DROP TRIGGER IF EXISTS learning_visibility_delete;
DROP TRIGGER IF EXISTS learning_lesson_insert;
DROP TRIGGER IF EXISTS learning_lesson_update;
DROP TRIGGER IF EXISTS learning_lesson_delete;
DROP TRIGGER IF EXISTS learning_best_insert;
DROP TRIGGER IF EXISTS learning_best_update;
DROP TRIGGER IF EXISTS learning_best_delete;
DROP TRIGGER IF EXISTS learning_quiz_insert;
DROP TRIGGER IF EXISTS learning_verified_immutable;
DROP TRIGGER IF EXISTS learning_quiz_delete;
DROP INDEX IF EXISTS learning_rank;
DROP INDEX IF EXISTS activity_user_kind_time;
DROP INDEX IF EXISTS sessions_expiry;
DROP INDEX IF EXISTS quiz_attempts_user_recent;
DROP INDEX IF EXISTS users_admin_recent;
DROP INDEX IF EXISTS lesson_user_completed;
DROP INDEX IF EXISTS exercise_user_recent;
DROP TABLE IF EXISTS learning_quiz_best;
DROP TABLE IF EXISTS user_learning_stats;
