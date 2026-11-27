-- v1.7.4 / audit assessment integrity: record the XP actually added by one
-- committed server-scored attempt. Existing history stays NULL: today's best
-- score cannot reconstruct the award at an old attempt's commit time.
-- Finalization computes the delta inside INSERT SELECT before the existing
-- learning_quiz_insert trigger updates learning_quiz_best/user_learning_stats.
-- Migration 0011's learning_verified_immutable trigger protects this column too.
-- Old hardened writers may omit the new nullable column during a code rollback.
ALTER TABLE quiz_attempts ADD COLUMN xp_earned INTEGER
  CHECK (xp_earned IS NULL OR (
    verified = 1 AND typeof(xp_earned) = 'integer'
    AND xp_earned >= 0
    AND xp_earned <= score * 5 + CASE WHEN score = total THEN 15 ELSE 0 END
  ));
