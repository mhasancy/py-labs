-- Production Leaderboard Restore Script
-- Generated at: 2026-09-12T19:17:09.366Z
-- Database: mahadi-labs

-- 1. Restore user_learning_stats
UPDATE user_learning_stats SET xp = undefined, lessons_completed = undefined, exercises_passed = undefined, quiz_points = undefined, quizzes_taken = undefined, answered = undefined, perfect_quizzes = undefined, playground_runs = undefined, active = undefined, included = undefined WHERE user_id = undefined;

-- 2. Restore leaderboard_cache
INSERT OR REPLACE INTO leaderboard_cache (rank, user_id, total_xp, updated_at) VALUES (undefined, undefined, undefined, undefined);

-- 3. Restore user_daily_activity
INSERT OR REPLACE INTO user_daily_activity (user_id, day, xp) VALUES (undefined, 'undefined', undefined);

-- 4. Restore user_xp_events
INSERT OR REPLACE INTO user_xp_events (id, user_id, amount, source, ref_id, idempotency_key, created_at) VALUES (undefined, undefined, undefined, 'undefined', NULL, NULL, undefined);

-- 5. Restore user_one_time_rewards
INSERT OR REPLACE INTO user_one_time_rewards (user_id, reward_key, xp, awarded_at) VALUES (undefined, 'undefined', undefined, undefined);

-- 6. Restore user_worked_example_records
INSERT OR REPLACE INTO user_worked_example_records (user_id, example_id, xp, completed_at) VALUES (undefined, 'undefined', undefined, undefined);

-- 7. Restore user_timer_records
INSERT OR REPLACE INTO user_timer_records (user_id, lesson_id, seconds_read, completed, updated_at) VALUES (undefined, 'undefined', undefined, undefined, undefined);

-- 8. Restore user_name_penalties
INSERT OR REPLACE INTO user_name_penalties (user_id, penalty_count, last_penalty_at, total_penalty_xp) VALUES (undefined, undefined, undefined, undefined);
