-- 0035_session_device.sql (Active Logins & Sessions: device name, type and OS)
--
-- Adds four nullable display columns to sessions. They hold coarse labels
-- derived from the User-Agent at sign-in (for example "iPhone", "Mobile",
-- "iOS 17.4", "Safari"), never the raw header. Older code ignores them; sessions created
-- before this migration show as an unknown device. Existing migrations are
-- immutable; apply after 0034. Rows leave with their session (sign-out,
-- revocation, expiry sweep and the users ON DELETE CASCADE on erasure).
ALTER TABLE sessions ADD COLUMN device_name TEXT;
ALTER TABLE sessions ADD COLUMN device_type TEXT;
ALTER TABLE sessions ADD COLUMN device_os TEXT;
ALTER TABLE sessions ADD COLUMN device_browser TEXT;
