-- Run after 0004/0005 and before 0007 only when upgrading a pre-index database.
-- Preserve every notification and its read/dismissal state; the earliest row
-- keeps the release marker and duplicate markers become ordinary notices.
UPDATE notifications SET version = NULL
WHERE version IS NOT NULL AND id NOT IN (
 SELECT MIN(id) FROM notifications WHERE version IS NOT NULL GROUP BY version
);
