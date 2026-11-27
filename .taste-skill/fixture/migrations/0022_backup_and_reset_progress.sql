-- 0022_backup_and_reset_progress.sql
-- 1. Backup existing user learning, progress, attempts, rewards, timers, and XP tables
-- 2. Reset learning progress, attempts, rewards, and XP to 0 for a fresh start

PRAGMA foreign_keys = OFF;

-- Step 1: Create backup tables capturing historical state
CREATE TABLE IF NOT EXISTS backup_user_learning_stats AS SELECT * FROM user_learning_stats;
CREATE TABLE IF NOT EXISTS backup_lesson_progress AS SELECT * FROM lesson_progress;
CREATE TABLE IF NOT EXISTS backup_quiz_attempts AS SELECT * FROM quiz_attempts;
CREATE TABLE IF NOT EXISTS backup_learning_quiz_best AS SELECT * FROM learning_quiz_best;
CREATE TABLE IF NOT EXISTS backup_exercise_attempts AS SELECT * FROM exercise_attempts;
CREATE TABLE IF NOT EXISTS backup_user_exercise_records AS SELECT * FROM user_exercise_records;
CREATE TABLE IF NOT EXISTS backup_user_worked_example_records AS SELECT * FROM user_worked_example_records;
CREATE TABLE IF NOT EXISTS backup_user_timer_records AS SELECT * FROM user_timer_records;
CREATE TABLE IF NOT EXISTS backup_user_one_time_rewards AS SELECT * FROM user_one_time_rewards;
CREATE TABLE IF NOT EXISTS backup_user_notification_xp AS SELECT * FROM user_notification_xp;
CREATE TABLE IF NOT EXISTS backup_user_xp_events AS SELECT * FROM user_xp_events;
CREATE TABLE IF NOT EXISTS backup_user_daily_activity AS SELECT * FROM user_daily_activity;
CREATE TABLE IF NOT EXISTS backup_leaderboard_cache AS SELECT * FROM leaderboard_cache;
CREATE TABLE IF NOT EXISTS backup_achievements AS SELECT * FROM achievements;
CREATE TABLE IF NOT EXISTS backup_review_items AS SELECT * FROM review_items;
CREATE TABLE IF NOT EXISTS backup_certificate_issuance AS SELECT * FROM certificate_issuance;

-- Step 2: Clear active progress and attempt tables so learners can start fresh
DELETE FROM lesson_progress;
DELETE FROM quiz_attempts;
DELETE FROM learning_quiz_best;
DELETE FROM exercise_attempts;
DELETE FROM user_exercise_records;
DELETE FROM user_worked_example_records;
DELETE FROM user_timer_records;
DELETE FROM user_one_time_rewards;
DELETE FROM user_notification_xp;
DELETE FROM user_xp_events;
DELETE FROM user_daily_activity;
DELETE FROM leaderboard_cache;
DELETE FROM achievements;
DELETE FROM review_items;
DELETE FROM certificate_issuance;

-- Step 3: Explicitly reset all canonical learning statistics and XP to zero
UPDATE user_learning_stats
SET xp = 0,
    lessons_completed = 0,
    exercises_passed = 0,
    quiz_points = 0,
    quizzes_taken = 0,
    answered = 0,
    perfect_quizzes = 0;

PRAGMA foreign_keys = ON;
