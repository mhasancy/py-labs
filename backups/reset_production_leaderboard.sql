
UPDATE user_learning_stats SET
  xp = 0,
  lessons_completed = 0,
  exercises_passed = 0,
  quiz_points = 0,
  quizzes_taken = 0,
  answered = 0,
  perfect_quizzes = 0,
  playground_runs = 0;

DELETE FROM leaderboard_cache;
DELETE FROM user_xp_events;
DELETE FROM user_daily_activity;
DELETE FROM user_one_time_rewards;
DELETE FROM user_worked_example_records;
DELETE FROM user_timer_records;
DELETE FROM user_name_penalties;
