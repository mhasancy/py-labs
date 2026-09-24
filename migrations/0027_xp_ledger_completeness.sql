-- 0027_xp_ledger_completeness.sql (audit F016)
-- Lesson completion (+10) and quiz receipts change user_learning_stats.xp
-- through their own triggers, so they never reached user_xp_events or daily
-- XP (0018's table rebuild also dropped 0015's summary_day_xp trigger). And
-- the leaderboard summed each learner's whole event history on every load.
--
-- 1. Per-learner "other" XP (every event except quiz, lesson and exercise) is
--    kept as a counter instead of a per-row SUM. Backfilled once from events.
ALTER TABLE user_learning_stats ADD COLUMN other_xp INTEGER NOT NULL DEFAULT 0;
UPDATE user_learning_stats SET other_xp = COALESCE((
  SELECT SUM(amount) FROM user_xp_events e
  WHERE e.user_id = user_learning_stats.user_id AND e.source NOT IN ('quiz', 'lesson', 'exercise')), 0);

-- 2. 'quiz' and 'lesson' events are ledger entries for XP their own triggers
--    already applied, so they must not change xp again. Every event still
--    counts toward daily XP. No code writes those two sources directly.
DROP TRIGGER IF EXISTS user_xp_event_apply;
CREATE TRIGGER user_xp_event_apply AFTER INSERT ON user_xp_events BEGIN
 UPDATE user_learning_stats SET
   xp = CASE WHEN NEW.source IN ('quiz', 'lesson') THEN xp ELSE MAX(0, xp + NEW.amount) END,
   other_xp = other_xp + CASE WHEN NEW.source IN ('quiz', 'lesson', 'exercise') THEN 0 ELSE NEW.amount END
 WHERE user_id = NEW.user_id;
 INSERT INTO user_daily_activity(user_id, day, xp)
   VALUES(NEW.user_id, date(NEW.created_at/1000, 'unixepoch'), NEW.amount)
   ON CONFLICT(user_id, day) DO UPDATE SET xp = xp + excluded.xp;
END;

-- 3. Ledger rows mirror each XP change those triggers make, from now on.
--    Earlier awards are not backfilled: their dates were never recorded as
--    XP events, and historical daily totals must not be invented.
--    Delete-side rows are skipped while the account itself is being erased.
CREATE TRIGGER xp_ledger_quiz_insert AFTER INSERT ON quiz_attempts
WHEN NEW.verified = 1 AND NEW.xp_earned IS NOT NULL AND NEW.xp_earned <> 0 BEGIN
 INSERT INTO user_xp_events(user_id, amount, source, target_id, detail, created_at)
 VALUES(NEW.user_id, NEW.xp_earned, 'quiz', NEW.scope || ':' || NEW.target_id, 'Quiz attempt', NEW.created_at);
END;
CREATE TRIGGER xp_ledger_quiz_delete AFTER DELETE ON quiz_attempts
WHEN OLD.verified = 1 AND OLD.xp_earned IS NOT NULL AND OLD.xp_earned <> 0
 AND EXISTS (SELECT 1 FROM users WHERE id = OLD.user_id) BEGIN
 INSERT INTO user_xp_events(user_id, amount, source, target_id, detail, created_at)
 VALUES(OLD.user_id, -OLD.xp_earned, 'quiz', OLD.scope || ':' || OLD.target_id, 'Quiz attempt removed', CAST(strftime('%s', 'now') AS INTEGER) * 1000);
END;
CREATE TRIGGER xp_ledger_lesson_insert AFTER INSERT ON lesson_progress WHEN NEW.completed = 1 BEGIN
 INSERT INTO user_xp_events(user_id, amount, source, target_id, detail, created_at)
 VALUES(NEW.user_id, 10, 'lesson', NEW.lesson_id, 'Lesson completed', COALESCE(NEW.completed_at, CAST(strftime('%s', 'now') AS INTEGER) * 1000));
END;
CREATE TRIGGER xp_ledger_lesson_update AFTER UPDATE OF completed, user_id ON lesson_progress
WHEN OLD.completed IS NOT NEW.completed OR OLD.user_id IS NOT NEW.user_id BEGIN
 INSERT INTO user_xp_events(user_id, amount, source, target_id, detail, created_at)
 SELECT OLD.user_id, -10, 'lesson', OLD.lesson_id, 'Lesson marked incomplete', CAST(strftime('%s', 'now') AS INTEGER) * 1000
 WHERE OLD.completed = 1;
 INSERT INTO user_xp_events(user_id, amount, source, target_id, detail, created_at)
 SELECT NEW.user_id, 10, 'lesson', NEW.lesson_id, 'Lesson completed', COALESCE(NEW.completed_at, CAST(strftime('%s', 'now') AS INTEGER) * 1000)
 WHERE NEW.completed = 1;
END;
CREATE TRIGGER xp_ledger_lesson_delete AFTER DELETE ON lesson_progress
WHEN OLD.completed = 1 AND EXISTS (SELECT 1 FROM users WHERE id = OLD.user_id) BEGIN
 INSERT INTO user_xp_events(user_id, amount, source, target_id, detail, created_at)
 VALUES(OLD.user_id, -10, 'lesson', OLD.lesson_id, 'Lesson progress removed', CAST(strftime('%s', 'now') AS INTEGER) * 1000);
END;
