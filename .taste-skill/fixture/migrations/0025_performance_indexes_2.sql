-- 0025: cover the remaining hot orderings (admin directory, leaderboard rank,
-- owned file listings). Index-only addition: no tables, columns, triggers or
-- data change, so old code runs unchanged with or without it. Existing
-- migrations are immutable; apply after 0024.
-- Admin directory ORDER BY variants (users + joined stats).
CREATE INDEX IF NOT EXISTS admin_users_last_seen ON users(last_seen_at, id);
CREATE INDEX IF NOT EXISTS admin_users_name ON users(name, id);
CREATE INDEX IF NOT EXISTS learning_stats_lessons ON user_learning_stats(lessons_completed, user_id);
-- Leaderboard rank scan: eligible set ordered by XP, lessons, identity.
CREATE INDEX IF NOT EXISTS learning_stats_rank ON user_learning_stats(eligible, xp DESC, lessons_completed DESC, user_id);
-- Owned file listings and quarantine review, newest first.
CREATE INDEX IF NOT EXISTS files_owner_created ON files(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS files_quarantined_created ON files(quarantined, created_at DESC);
