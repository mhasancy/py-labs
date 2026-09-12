-- 0020_user_font_preferences.sql
-- Store learner global and per-page font size preferences

CREATE TABLE IF NOT EXISTS user_font_preferences (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  global_scale REAL NOT NULL DEFAULT 1.0,
  local_scales TEXT NOT NULL DEFAULT '{}',
  updated_at INTEGER NOT NULL
);
