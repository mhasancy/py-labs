-- 0038_drop_leaderboard_cache.sql (Phase 8, S7: the unused leaderboard copy goes)
--
-- docs/NAVIGATION_AND_CLEANUP_PLAN.md, Phase 8. Existing migrations are
-- immutable; apply after 0037.
--
-- leaderboard_cache (0015) was a daily copy of the top 1,000 learners that no
-- page read: every board ranks user_learning_stats live on primary. Its daily
-- rebuild cost about 8,000 rows read and 3,000 written (TESTING_EVIDENCE.md,
-- Phase 8 baseline). The only other object that refers to it is the trigger
-- summary_leaderboard_visibility (last defined by 0018), whose one statement
-- deleted an excluded learner's cached row; without the table that trigger
-- would make every exclusion fail, so it goes first. No view, other trigger or
-- foreign key refers to the table. Its rows are a derived copy: dropping them
-- loses nothing that cannot be recomputed from user_learning_stats.
DROP TRIGGER IF EXISTS summary_leaderboard_visibility;
DROP TABLE IF EXISTS leaderboard_cache;
