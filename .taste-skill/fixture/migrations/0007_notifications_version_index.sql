-- 0007_notifications_version_index.sql
-- Adds an index on notifications(version) to optimize release announcement lookups
-- and prevent full table scans when checking if a version notification was dispatched.

CREATE UNIQUE INDEX IF NOT EXISTS notifications_version_unique
  ON notifications(version)
  WHERE version IS NOT NULL;
