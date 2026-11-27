-- UNSAFE ON THE CURRENT SCHEMA (audit F013, 2026-09-24). Do not run.
-- Migration 0018's XP trigger writes user_daily_activity and leaderboard_cache,
-- which this script drops, so afterwards every XP event insert fails ("no such
-- table: main.user_daily_activity"). Usable only on a database stopped at
-- 0015/0016. Repair forward instead; see docs/MIGRATION_ROLLBACK.md.
-- Apply only after restoring P1 code and a verified matching backup.
-- This removes derived data; account/learning authority remains in P1 tables.
DROP TRIGGER IF EXISTS summary_target_quiz_delete;
DROP TRIGGER IF EXISTS summary_target_quiz_insert;
DROP TRIGGER IF EXISTS summary_target_exercise_delete;
DROP TRIGGER IF EXISTS summary_target_exercise_insert;
DROP TRIGGER IF EXISTS summary_target_lesson_delete;
DROP TRIGGER IF EXISTS summary_target_lesson_update;
DROP TRIGGER IF EXISTS summary_target_lesson_insert;
DROP TRIGGER IF EXISTS summary_leaderboard_visibility;
DROP TRIGGER IF EXISTS summary_day_xp;
DROP TRIGGER IF EXISTS summary_day_file;
DROP TRIGGER IF EXISTS summary_day_quiz;
DROP TRIGGER IF EXISTS summary_day_exercise;
DROP TRIGGER IF EXISTS summary_day_completion_update;
DROP TRIGGER IF EXISTS summary_day_completion_insert;
DROP TRIGGER IF EXISTS summary_day_lesson_view;
DROP TRIGGER IF EXISTS summary_day_lesson_insert;
DROP TRIGGER IF EXISTS summary_day_user;
DROP TRIGGER IF EXISTS summary_exercise_immutable;
DROP TRIGGER IF EXISTS summary_exercise_delete;
DROP TRIGGER IF EXISTS summary_exercise_insert;
DROP TRIGGER IF EXISTS summary_practice_delete;
DROP TRIGGER IF EXISTS summary_practice_update;
DROP TRIGGER IF EXISTS summary_practice_insert;
DROP TRIGGER IF EXISTS summary_user_insert;
DROP VIEW IF EXISTS user_learning_totals;
DROP TABLE IF EXISTS learning_target_analytics;
DROP TABLE IF EXISTS summary_job_leases;
DROP TABLE IF EXISTS leaderboard_cache;
DROP TABLE IF EXISTS daily_activity_stats;
DROP TABLE IF EXISTS user_daily_activity;
DROP TABLE IF EXISTS user_practice_totals;
DROP TABLE IF EXISTS learning_exercise_summary;
