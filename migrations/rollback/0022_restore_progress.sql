-- 0022_restore_progress.sql
-- Restores learning progress, attempts, rewards, timers, and XP from backup tables

PRAGMA foreign_keys = OFF;

DELETE FROM lesson_progress;
INSERT INTO lesson_progress SELECT * FROM backup_lesson_progress;

DELETE FROM quiz_attempts;
INSERT INTO quiz_attempts SELECT * FROM backup_quiz_attempts;

DELETE FROM learning_quiz_best;
INSERT INTO learning_quiz_best SELECT * FROM backup_learning_quiz_best;

DELETE FROM exercise_attempts;
INSERT INTO exercise_attempts SELECT * FROM backup_exercise_attempts;

DELETE FROM user_exercise_records;
INSERT INTO user_exercise_records SELECT * FROM backup_user_exercise_records;

DELETE FROM user_worked_example_records;
INSERT INTO user_worked_example_records SELECT * FROM backup_user_worked_example_records;

DELETE FROM user_timer_records;
INSERT INTO user_timer_records SELECT * FROM backup_user_timer_records;

DELETE FROM user_one_time_rewards;
INSERT INTO user_one_time_rewards SELECT * FROM backup_user_one_time_rewards;

DELETE FROM user_notification_xp;
INSERT INTO user_notification_xp SELECT * FROM backup_user_notification_xp;

DELETE FROM user_xp_events;
INSERT INTO user_xp_events SELECT * FROM backup_user_xp_events;

DELETE FROM user_daily_activity;
INSERT INTO user_daily_activity SELECT * FROM backup_user_daily_activity;

DELETE FROM leaderboard_cache;
INSERT INTO leaderboard_cache SELECT * FROM backup_leaderboard_cache;

DELETE FROM achievements;
INSERT INTO achievements SELECT * FROM backup_achievements;

DELETE FROM review_items;
INSERT INTO review_items SELECT * FROM backup_review_items;

DELETE FROM certificate_issuance;
INSERT INTO certificate_issuance SELECT * FROM backup_certificate_issuance;

DELETE FROM user_learning_stats;
INSERT INTO user_learning_stats SELECT * FROM backup_user_learning_stats;

PRAGMA foreign_keys = ON;
