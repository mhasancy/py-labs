-- 0021_clear_previous_notifications.sql
-- Remove all previous legacy/test notifications and associated read/dismissal logs

DELETE FROM notification_reads;
DELETE FROM notification_dismissals;
DELETE FROM notifications;
