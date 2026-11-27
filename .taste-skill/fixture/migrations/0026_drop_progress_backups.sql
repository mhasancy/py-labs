-- 0026_drop_progress_backups.sql (audit F007)
-- 0022 copied learning progress, attempts, rewards, XP, achievements, review
-- items and certificates into backup_* tables created with CREATE TABLE AS.
-- Those copies have no foreign keys, so account erasure never reached them and
-- erased learners' data stayed in D1. Nothing reads them; the only reader, the
-- 0022 rollback script, was removed because it failed on the current schema.
--
-- Irreversible. The owner chose to drop, not archive, on 2026-09-24. If an
-- archive is ever wanted, export these tables to access-controlled storage
-- BEFORE applying this migration, and route future erasure requests to it.
DROP TABLE IF EXISTS backup_user_learning_stats;
DROP TABLE IF EXISTS backup_lesson_progress;
DROP TABLE IF EXISTS backup_quiz_attempts;
DROP TABLE IF EXISTS backup_learning_quiz_best;
DROP TABLE IF EXISTS backup_exercise_attempts;
DROP TABLE IF EXISTS backup_user_exercise_records;
DROP TABLE IF EXISTS backup_user_worked_example_records;
DROP TABLE IF EXISTS backup_user_timer_records;
DROP TABLE IF EXISTS backup_user_one_time_rewards;
DROP TABLE IF EXISTS backup_user_notification_xp;
DROP TABLE IF EXISTS backup_user_xp_events;
DROP TABLE IF EXISTS backup_user_daily_activity;
DROP TABLE IF EXISTS backup_leaderboard_cache;
DROP TABLE IF EXISTS backup_achievements;
DROP TABLE IF EXISTS backup_review_items;
DROP TABLE IF EXISTS backup_certificate_issuance;
