-- Rollback companion for 0036 (data-only; nothing to undo).
-- 0036 only shortened session expiries to 30 days from the deploy and marked
-- sessions idle for 30 to 90 days as used at the deploy. Code from before it
-- reads the same columns and keeps working: its 90-day idle check accepts these
-- rows, and a session that is used again simply lives on. Restoring the old
-- 3650-day expiries is neither needed nor recommended.
-- Keep the database migration tracking entry unless deliberately replaying a
-- reviewed forward migration; this script alone does not update migration history.
SELECT 1;
