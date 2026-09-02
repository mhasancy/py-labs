-- Migration 0006: Add leaderboard_overrides table for admin leaderboard visibility toggles
CREATE TABLE IF NOT EXISTS leaderboard_overrides (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  included INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
