-- 0029_drop_study_timers.sql
-- Study timers are removed from the product (owner decision, 2026-11-07):
-- lessons complete with the Mark complete button, cheat sheets and docs award
-- no time-based XP, and admins no longer switch timers per learner.
--
-- user_timer_records held per-user active seconds for the cheat-sheet and docs
-- timers (from 0018). user_lesson_timer_off held the admin per-lesson timer
-- switch (from 0028). Nothing reads or writes either table after this change.
--
-- XP already earned from timers stays: those awards live in user_xp_events and
-- user_learning_stats.xp, which this migration does not touch.
--
-- Irreversible. Export both tables before applying if an archive is wanted.
DROP TABLE IF EXISTS user_lesson_timer_off;
DROP INDEX IF EXISTS timer_records_user_idx;
DROP TABLE IF EXISTS user_timer_records;
