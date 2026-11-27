-- 0024_first_attempt_quiz_xp.sql
-- Quiz XP policy: +2 XP per correct answer, -2 XP per incorrect answer
-- (floored at zero), plus a +10 XP bonus when the attempt is perfect —
-- awarded once, on the learner's FIRST completed (verified) attempt for each
-- scope/target. Later attempts, including improved or perfect retakes, earn
-- nothing. Existing learners keep their already-earned XP totals: no backfill
-- re-scores or re-dates history.
--
-- The award itself is still computed and stored atomically inside assessment
-- finalization as quiz_attempts.xp_earned (0017). This migration redirects the
-- summary triggers: best-score rows remain leaderboard statistics but no
-- longer rescore XP, and the committed receipt becomes the XP contribution.
-- The 0017 CHECK (nonnegative, <= score*5 + first-perfect 15) still bounds
-- every value the new formula can produce:
--   max(4*score - 2*total, 0) + perfect 10 <= 5*score + 15 for 0 <= score <= total.

PRAGMA foreign_keys = OFF;

-- 1. Best-score rows no longer move XP; they stay quiz statistics.
DROP TRIGGER IF EXISTS learning_best_insert;
DROP TRIGGER IF EXISTS learning_best_update;
DROP TRIGGER IF EXISTS learning_best_delete;

CREATE TRIGGER learning_best_insert AFTER INSERT ON learning_quiz_best BEGIN
 UPDATE user_learning_stats SET quiz_points=quiz_points+NEW.best_score,quizzes_taken=quizzes_taken+1,
 answered=answered+NEW.total,perfect_quizzes=perfect_quizzes+NEW.perfect WHERE user_id=NEW.user_id;
 END ;
CREATE TRIGGER learning_best_update AFTER UPDATE ON learning_quiz_best BEGIN
 UPDATE user_learning_stats SET quiz_points=quiz_points+NEW.best_score-OLD.best_score,
 answered=answered+NEW.total-OLD.total,perfect_quizzes=perfect_quizzes+NEW.perfect-OLD.perfect WHERE user_id=NEW.user_id;
 END ;
CREATE TRIGGER learning_best_delete AFTER DELETE ON learning_quiz_best BEGIN
 UPDATE user_learning_stats SET quiz_points=quiz_points-OLD.best_score,quizzes_taken=quizzes_taken-1,
 answered=answered-OLD.total,perfect_quizzes=perfect_quizzes-OLD.perfect WHERE user_id=OLD.user_id;
 END ;

-- 2. The committed receipt is the XP. Historical NULL receipts stay unknown:
-- their pre-policy XP is already part of each user's current xp total.
CREATE TRIGGER learning_quiz_xp_insert AFTER INSERT ON quiz_attempts
WHEN NEW.verified=1 AND NEW.xp_earned IS NOT NULL BEGIN
 UPDATE user_learning_stats SET xp=MAX(0,xp+NEW.xp_earned) WHERE user_id=NEW.user_id;
 END ;

-- 3. Deleting a verified attempt also removes the XP its receipt added.
-- Historical rows (NULL receipt) keep their grandfathered contribution.
DROP TRIGGER IF EXISTS learning_quiz_delete;
CREATE TRIGGER learning_quiz_delete AFTER DELETE ON quiz_attempts WHEN OLD.verified=1 BEGIN
 UPDATE user_learning_stats SET xp=MAX(0,xp-COALESCE(OLD.xp_earned,0)) WHERE user_id=OLD.user_id;
 DELETE FROM learning_quiz_best WHERE user_id=OLD.user_id AND scope=OLD.scope AND target_id=OLD.target_id
 AND NOT EXISTS(SELECT 1 FROM quiz_attempts WHERE user_id=OLD.user_id AND scope=OLD.scope AND target_id=OLD.target_id AND verified=1);
 UPDATE learning_quiz_best SET
 (best_score,total)=(SELECT score,total FROM quiz_attempts WHERE user_id=OLD.user_id AND scope=OLD.scope AND target_id=OLD.target_id AND verified=1 ORDER BY score DESC,total DESC LIMIT 1),
 (perfect,attempts)=(SELECT MAX(score=total),COUNT(*) FROM quiz_attempts WHERE user_id=OLD.user_id AND scope=OLD.scope AND target_id=OLD.target_id AND verified=1)
 WHERE user_id=OLD.user_id AND scope=OLD.scope AND target_id=OLD.target_id;
 END ;

PRAGMA foreign_keys = ON;
