-- =====================================================================
-- Cloudflare D1 Production Leaderboard Restore Script
-- Database: mahadi-labs
-- Backup Date: 2026-09-12T19:18:27.369Z
-- =====================================================================

-- 1. Restore User Learning Stats
UPDATE user_learning_stats SET xp = 1335, lessons_completed = 12, exercises_passed = 0, quiz_points = 185, quizzes_taken = 17, answered = 37, perfect_quizzes = 10 WHERE user_id = 22;
UPDATE user_learning_stats SET xp = 1095, lessons_completed = 12, exercises_passed = 0, quiz_points = 150, quizzes_taken = 14, answered = 30, perfect_quizzes = 9 WHERE user_id = 5;
UPDATE user_learning_stats SET xp = 884, lessons_completed = 10, exercises_passed = 0, quiz_points = 115, quizzes_taken = 11, answered = 23, perfect_quizzes = 7 WHERE user_id = 9;
UPDATE user_learning_stats SET xp = 655, lessons_completed = 11, exercises_passed = 0, quiz_points = 88, quizzes_taken = 9, answered = 18, perfect_quizzes = 5 WHERE user_id = 60;
UPDATE user_learning_stats SET xp = 451, lessons_completed = 12, exercises_passed = 0, quiz_points = 50, quizzes_taken = 5, answered = 10, perfect_quizzes = 3 WHERE user_id = 13;
UPDATE user_learning_stats SET xp = 290, lessons_completed = 29, exercises_passed = 0, quiz_points = 0, quizzes_taken = 0, answered = 0, perfect_quizzes = 0 WHERE user_id = 23;
UPDATE user_learning_stats SET xp = 290, lessons_completed = 29, exercises_passed = 0, quiz_points = 0, quizzes_taken = 0, answered = 0, perfect_quizzes = 0 WHERE user_id = 21;
UPDATE user_learning_stats SET xp = 290, lessons_completed = 29, exercises_passed = 0, quiz_points = 0, quizzes_taken = 0, answered = 0, perfect_quizzes = 0 WHERE user_id = 32;
UPDATE user_learning_stats SET xp = 290, lessons_completed = 29, exercises_passed = 0, quiz_points = 0, quizzes_taken = 0, answered = 0, perfect_quizzes = 0 WHERE user_id = 10;
UPDATE user_learning_stats SET xp = 290, lessons_completed = 29, exercises_passed = 0, quiz_points = 0, quizzes_taken = 0, answered = 0, perfect_quizzes = 0 WHERE user_id = 45;
UPDATE user_learning_stats SET xp = 290, lessons_completed = 29, exercises_passed = 0, quiz_points = 0, quizzes_taken = 0, answered = 0, perfect_quizzes = 0 WHERE user_id = 24;
UPDATE user_learning_stats SET xp = 290, lessons_completed = 29, exercises_passed = 0, quiz_points = 0, quizzes_taken = 0, answered = 0, perfect_quizzes = 0 WHERE user_id = 20;
UPDATE user_learning_stats SET xp = 140, lessons_completed = 14, exercises_passed = 0, quiz_points = 0, quizzes_taken = 0, answered = 0, perfect_quizzes = 0 WHERE user_id = 50;
UPDATE user_learning_stats SET xp = 130, lessons_completed = 13, exercises_passed = 0, quiz_points = 0, quizzes_taken = 0, answered = 0, perfect_quizzes = 0 WHERE user_id = 37;
UPDATE user_learning_stats SET xp = 120, lessons_completed = 12, exercises_passed = 0, quiz_points = 0, quizzes_taken = 0, answered = 0, perfect_quizzes = 0 WHERE user_id = 8;
UPDATE user_learning_stats SET xp = 100, lessons_completed = 10, exercises_passed = 0, quiz_points = 0, quizzes_taken = 0, answered = 0, perfect_quizzes = 0 WHERE user_id = 34;
UPDATE user_learning_stats SET xp = 100, lessons_completed = 10, exercises_passed = 0, quiz_points = 0, quizzes_taken = 0, answered = 0, perfect_quizzes = 0 WHERE user_id = 43;
UPDATE user_learning_stats SET xp = 100, lessons_completed = 10, exercises_passed = 0, quiz_points = 0, quizzes_taken = 0, answered = 0, perfect_quizzes = 0 WHERE user_id = 36;
UPDATE user_learning_stats SET xp = 95, lessons_completed = 9, exercises_passed = 0, quiz_points = 0, quizzes_taken = 0, answered = 0, perfect_quizzes = 0 WHERE user_id = 14;
UPDATE user_learning_stats SET xp = 90, lessons_completed = 9, exercises_passed = 0, quiz_points = 0, quizzes_taken = 0, answered = 0, perfect_quizzes = 0 WHERE user_id = 35;
UPDATE user_learning_stats SET xp = 80, lessons_completed = 8, exercises_passed = 0, quiz_points = 0, quizzes_taken = 0, answered = 0, perfect_quizzes = 0 WHERE user_id = 33;
UPDATE user_learning_stats SET xp = 60, lessons_completed = 6, exercises_passed = 0, quiz_points = 0, quizzes_taken = 0, answered = 0, perfect_quizzes = 0 WHERE user_id = 6;
UPDATE user_learning_stats SET xp = 60, lessons_completed = 6, exercises_passed = 0, quiz_points = 0, quizzes_taken = 0, answered = 0, perfect_quizzes = 0 WHERE user_id = 31;
UPDATE user_learning_stats SET xp = 60, lessons_completed = 6, exercises_passed = 0, quiz_points = 0, quizzes_taken = 0, answered = 0, perfect_quizzes = 0 WHERE user_id = 59;
UPDATE user_learning_stats SET xp = 50, lessons_completed = 5, exercises_passed = 0, quiz_points = 0, quizzes_taken = 0, answered = 0, perfect_quizzes = 0 WHERE user_id = 28;
UPDATE user_learning_stats SET xp = 30, lessons_completed = 3, exercises_passed = 0, quiz_points = 0, quizzes_taken = 0, answered = 0, perfect_quizzes = 0 WHERE user_id = 58;
UPDATE user_learning_stats SET xp = 25, lessons_completed = 0, exercises_passed = 0, quiz_points = 0, quizzes_taken = 0, answered = 0, perfect_quizzes = 0 WHERE user_id = 65;
UPDATE user_learning_stats SET xp = 20, lessons_completed = 2, exercises_passed = 0, quiz_points = 0, quizzes_taken = 0, answered = 0, perfect_quizzes = 0 WHERE user_id = 38;
UPDATE user_learning_stats SET xp = 10, lessons_completed = 1, exercises_passed = 0, quiz_points = 0, quizzes_taken = 0, answered = 0, perfect_quizzes = 0 WHERE user_id = 39;
UPDATE user_learning_stats SET xp = 10, lessons_completed = 1, exercises_passed = 0, quiz_points = 0, quizzes_taken = 0, answered = 0, perfect_quizzes = 0 WHERE user_id = 29;
UPDATE user_learning_stats SET xp = 1, lessons_completed = 0, exercises_passed = 0, quiz_points = 0, quizzes_taken = 0, answered = 0, perfect_quizzes = 0 WHERE user_id = 52;

-- Admin user restore
UPDATE user_learning_stats SET xp = 66, lessons_completed = 4 WHERE user_id = 2;

-- 2. Restore Leaderboard Cache
INSERT OR REPLACE INTO leaderboard_cache (rank, user_id, total_xp, updated_at) VALUES (1, 22, 1335, 1789240707369);
INSERT OR REPLACE INTO leaderboard_cache (rank, user_id, total_xp, updated_at) VALUES (2, 5, 1095, 1789240707369);
INSERT OR REPLACE INTO leaderboard_cache (rank, user_id, total_xp, updated_at) VALUES (3, 9, 884, 1789240707369);
INSERT OR REPLACE INTO leaderboard_cache (rank, user_id, total_xp, updated_at) VALUES (4, 60, 655, 1789240707369);
INSERT OR REPLACE INTO leaderboard_cache (rank, user_id, total_xp, updated_at) VALUES (5, 13, 451, 1789240707369);
INSERT OR REPLACE INTO leaderboard_cache (rank, user_id, total_xp, updated_at) VALUES (6, 23, 290, 1789240707369);
INSERT OR REPLACE INTO leaderboard_cache (rank, user_id, total_xp, updated_at) VALUES (7, 21, 290, 1789240707369);
INSERT OR REPLACE INTO leaderboard_cache (rank, user_id, total_xp, updated_at) VALUES (8, 32, 290, 1789240707369);
INSERT OR REPLACE INTO leaderboard_cache (rank, user_id, total_xp, updated_at) VALUES (9, 10, 290, 1789240707369);
INSERT OR REPLACE INTO leaderboard_cache (rank, user_id, total_xp, updated_at) VALUES (10, 45, 290, 1789240707369);
INSERT OR REPLACE INTO leaderboard_cache (rank, user_id, total_xp, updated_at) VALUES (11, 24, 290, 1789240707369);
INSERT OR REPLACE INTO leaderboard_cache (rank, user_id, total_xp, updated_at) VALUES (12, 20, 290, 1789240707369);
INSERT OR REPLACE INTO leaderboard_cache (rank, user_id, total_xp, updated_at) VALUES (13, 50, 140, 1789240707369);
INSERT OR REPLACE INTO leaderboard_cache (rank, user_id, total_xp, updated_at) VALUES (14, 37, 130, 1789240707369);
INSERT OR REPLACE INTO leaderboard_cache (rank, user_id, total_xp, updated_at) VALUES (15, 8, 120, 1789240707369);
INSERT OR REPLACE INTO leaderboard_cache (rank, user_id, total_xp, updated_at) VALUES (16, 34, 100, 1789240707369);
INSERT OR REPLACE INTO leaderboard_cache (rank, user_id, total_xp, updated_at) VALUES (17, 43, 100, 1789240707369);
INSERT OR REPLACE INTO leaderboard_cache (rank, user_id, total_xp, updated_at) VALUES (18, 36, 100, 1789240707369);
INSERT OR REPLACE INTO leaderboard_cache (rank, user_id, total_xp, updated_at) VALUES (19, 14, 95, 1789240707369);
INSERT OR REPLACE INTO leaderboard_cache (rank, user_id, total_xp, updated_at) VALUES (20, 35, 90, 1789240707369);
INSERT OR REPLACE INTO leaderboard_cache (rank, user_id, total_xp, updated_at) VALUES (21, 33, 80, 1789240707369);
INSERT OR REPLACE INTO leaderboard_cache (rank, user_id, total_xp, updated_at) VALUES (22, 6, 60, 1789240707369);
INSERT OR REPLACE INTO leaderboard_cache (rank, user_id, total_xp, updated_at) VALUES (23, 31, 60, 1789240707369);
INSERT OR REPLACE INTO leaderboard_cache (rank, user_id, total_xp, updated_at) VALUES (24, 59, 60, 1789240707369);
INSERT OR REPLACE INTO leaderboard_cache (rank, user_id, total_xp, updated_at) VALUES (25, 28, 50, 1789240707369);
INSERT OR REPLACE INTO leaderboard_cache (rank, user_id, total_xp, updated_at) VALUES (26, 58, 30, 1789240707369);
INSERT OR REPLACE INTO leaderboard_cache (rank, user_id, total_xp, updated_at) VALUES (27, 65, 25, 1789240707369);
INSERT OR REPLACE INTO leaderboard_cache (rank, user_id, total_xp, updated_at) VALUES (28, 38, 20, 1789240707369);
INSERT OR REPLACE INTO leaderboard_cache (rank, user_id, total_xp, updated_at) VALUES (29, 39, 10, 1789240707369);
INSERT OR REPLACE INTO leaderboard_cache (rank, user_id, total_xp, updated_at) VALUES (30, 29, 10, 1789240707369);
INSERT OR REPLACE INTO leaderboard_cache (rank, user_id, total_xp, updated_at) VALUES (31, 52, 1, 1789240707369);
