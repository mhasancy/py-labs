-- Optional after code rollback; keeping harmless indexes avoids rebuild work.
DROP INDEX IF EXISTS activity_user_recent;
DROP INDEX IF EXISTS users_created_recent;
DROP INDEX IF EXISTS notification_reads_user_notification;
DROP INDEX IF EXISTS file_shares_recipient_file;
DROP INDEX IF EXISTS lesson_user_completion_time;
