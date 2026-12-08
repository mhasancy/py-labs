-- 0036_session_thirty_days.sql (30-day sliding sessions, plan Phase 2, owner decision D6)
--
-- Sessions used to last 3650 days with a 90-day idle limit. From this release a
-- learner session lasts 30 days from its last use: getSessionUser slides
-- expires_at on its throttled activity write, and the idle limit is 30 days.
-- Existing migrations are immutable; apply after 0035.
--
-- No one is signed out by the deploy. Every live session keeps at least 30
-- days from now:
-- 1. A live session idle for more than 30 days (it was valid under the old
--    90-day idle limit) is treated as last used now, so the new 30-day idle
--    check does not drop it at once. An operator session that old is already
--    dead by its 8-hour absolute limit, which this does not touch.
-- 2. Every expiry further away than 30 days is cut to 30 days from now. The
--    8-hour operator expiries are already shorter and do not change.
-- Rows that had already expired stay expired.
UPDATE sessions
SET last_seen_at = CAST(strftime('%s', 'now') AS INTEGER) * 1000
WHERE expires_at > CAST(strftime('%s', 'now') AS INTEGER) * 1000
  AND last_seen_at <= CAST(strftime('%s', 'now') AS INTEGER) * 1000 - 30 * 86400000
  AND last_seen_at > CAST(strftime('%s', 'now') AS INTEGER) * 1000 - 90 * 86400000;

UPDATE sessions
SET expires_at = CAST(strftime('%s', 'now') AS INTEGER) * 1000 + 30 * 86400000
WHERE expires_at > CAST(strftime('%s', 'now') AS INTEGER) * 1000 + 30 * 86400000;
