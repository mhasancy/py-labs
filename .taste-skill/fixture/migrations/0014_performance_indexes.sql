-- Audit sections 2 and 7: fill measured gaps; preserve existing 0011 indexes.
-- sessions_expiry, exercise_user_recent, quiz_attempts_user_recent,
-- activity_user_kind_time, notification recipient/time and rate-limit expiry
-- indexes already exist. Do not duplicate their write amplification.
CREATE INDEX IF NOT EXISTS activity_user_recent ON activity(user_id,created_at DESC);
CREATE INDEX IF NOT EXISTS users_created_recent ON users(created_at DESC);
CREATE INDEX IF NOT EXISTS notification_reads_user_notification ON notification_reads(user_id,notification_id);
CREATE INDEX IF NOT EXISTS file_shares_recipient_file ON file_shares(recipient_user_id,file_id);
CREATE INDEX IF NOT EXISTS lesson_user_completion_time ON lesson_progress(user_id,completed_at DESC) WHERE completed=1;
