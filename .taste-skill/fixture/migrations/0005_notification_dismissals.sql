-- 0005_notification_dismissals.sql
-- Supports "Clear" and "Clear All" notification options per user.

CREATE TABLE IF NOT EXISTS notification_dismissals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  notification_id INTEGER NOT NULL REFERENCES notifications(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  dismissed_at INTEGER NOT NULL,
  UNIQUE(notification_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_notification_dismissals_user
  ON notification_dismissals (user_id, notification_id);
