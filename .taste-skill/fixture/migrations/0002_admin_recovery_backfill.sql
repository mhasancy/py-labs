-- 0002_admin_recovery_backfill.sql
--
-- Historical data repair for `admin_recovery_requests`, carried over verbatim
-- from the boot-time code that used to run it on every server start
-- (`addMissingColumns()` in src/db/client.ts). Preserving it as a migration is
-- what makes removing the boot-time DDL safe for existing databases.
--
-- Two separate concerns, both one-time:
--
-- 1. `closed_at` was added after the fact. The exponential cooldown between
--    recovery attempts is measured from it, so rows that reached a terminal
--    state before the column existed need a sensible close time or the cooldown
--    silently reads as "never closed". The CASE picks the most accurate
--    timestamp already on the row and falls back to `created_at`.
--
-- 2. Builds before the browser-bound grant issued a recovery code at approval
--    time, with no `request_token_hash` tying it to the requesting browser.
--    Such pending/approved rows cannot be converted into the new form, because
--    the browser token they would need never existed. They are expired rather
--    than upgraded, so the learner submits a fresh request after the normal
--    cooldown. This deliberately invalidates no *usable* grant: without a
--    token hash the row could not have been redeemed under the current code
--    path anyway.
--
-- On a fresh database both statements match zero rows.
--
-- `strftime('%s','now') * 1000` is used instead of a bound parameter because
-- migrations are plain SQL. It is second-, not millisecond-, precision, which
-- is far finer than the multi-hour cooldown it feeds.

UPDATE admin_recovery_requests
SET closed_at = CASE
  WHEN status = 'used' AND used_at IS NOT NULL THEN used_at
  WHEN status = 'rejected' AND reviewed_at IS NOT NULL THEN reviewed_at
  WHEN status = 'expired' AND expires_at IS NOT NULL
    AND expires_at <= CAST(strftime('%s', 'now') AS INTEGER) * 1000
    THEN expires_at
  ELSE created_at
END
WHERE status IN ('used', 'rejected', 'expired') AND closed_at IS NULL;

UPDATE admin_recovery_requests
SET status = 'expired',
    closed_at = CAST(strftime('%s', 'now') AS INTEGER) * 1000
WHERE status IN ('pending', 'approved') AND request_token_hash IS NULL;
