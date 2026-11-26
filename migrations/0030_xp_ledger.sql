-- 0030_xp_ledger.sql (XP_SEASONS_PLAN.md phase X1: ledger and authority)
--
-- One append-only ledger records every XP award. user_learning_stats.xp stays
-- the single lifetime XP authority, but from here on only a ledger insert may
-- change it: an AFTER INSERT trigger adds the amount, and a guard refuses any
-- other update whose xp differs from the learner's ledger sum.
--
-- Rules the schema enforces:
--   * award amounts are positive integers (no penalties, no negative XP);
--     only a legacy key marker carries 0;
--   * each award carries a globally unique idempotency key, so a replay or a
--     double submit inserts nothing (writers use ON CONFLICT DO NOTHING);
--   * rows are never updated, and are deleted only by the users cascade
--     during account erasure;
--   * season_id is generated from created_at in UTC (1 Jan to 30 Apr = S1,
--     1 May to 31 Aug = S2, 1 Sep to 31 Dec = S3), so every page agrees on
--     which season an award belongs to.
--
-- Existing learners: each current xp total is recorded once as a 'legacy' row,
-- so the ledger and user_learning_stats.xp agree from the first deploy and no
-- one loses XP. Zero-amount legacy markers reserve the award keys of lessons
-- already completed. The legacy source is closed straight after.
--
-- Bridges until phase X2: today's award paths keep their amounts but now
-- reach xp only through the ledger. Verified quiz receipts (0017/0024),
-- lesson completion (+10, once per learner and lesson) and positive
-- user_xp_events rows become ledger rows. Deleting an attempt, un-completing a
-- lesson and negative events (name penalties) no longer subtract XP, and
-- 'exercise' events never count (practice earns no XP). X2 replaces these
-- bridges with TypeScript award writes and the new XP table.
--
-- Season summaries, archives and the calendar table are added by X3/X4 in
-- later migrations, derived from this ledger.

CREATE TABLE xp_ledger (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  -- Zero only for a legacy key marker (see the backfill below).
  amount INTEGER NOT NULL CHECK (typeof(amount) = 'integer' AND (amount > 0 OR (source = 'legacy' AND amount = 0))),
  source TEXT NOT NULL CHECK (source IN (
    'legacy', 'event', 'lesson', 'quiz', 'quiz_perfect',
    'module_exam', 'module_exam_perfect', 'course_final'
  )),
  target_id TEXT CHECK (target_id IS NULL OR length(target_id) BETWEEN 1 AND 200),
  course_id TEXT CHECK (course_id IS NULL OR length(course_id) BETWEEN 1 AND 100),
  idempotency_key TEXT NOT NULL UNIQUE CHECK (length(idempotency_key) BETWEEN 1 AND 300),
  created_at INTEGER NOT NULL CHECK (typeof(created_at) = 'integer' AND created_at > 0),
  season_id TEXT GENERATED ALWAYS AS (
    CASE WHEN source = 'legacy' THEN NULL ELSE
      strftime('%Y', created_at / 1000, 'unixepoch') || '-S' ||
      ((CAST(strftime('%m', created_at / 1000, 'unixepoch') AS INTEGER) + 3) / 4)
    END
  ) STORED,
  -- A legacy row is a lifetime total (no target) or a zero key marker.
  CHECK (source <> 'legacy' OR (course_id IS NULL AND (target_id IS NULL) = (amount > 0))),
  -- One award is never larger than a course final plus its bonuses.
  CHECK (source = 'legacy' OR amount <= 1000)
);

-- History reads, newest first.
CREATE INDEX xp_ledger_user_time ON xp_ledger(user_id, created_at DESC);
-- Covers the per-target improvement sum and the per-learner authority sum.
CREATE INDEX xp_ledger_user_target ON xp_ledger(user_id, source, target_id, amount);

-- Existing XP, recorded once before the authority trigger exists so it is not
-- added a second time.
INSERT INTO xp_ledger(user_id, amount, source, idempotency_key, created_at)
SELECT user_id, xp, 'legacy', 'legacy:' || user_id,
       CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER)
FROM user_learning_stats WHERE xp > 0;

-- Lessons completed before this migration already paid their +10 inside that
-- total. A zero-amount legacy marker takes each one's award key, so
-- un-completing and completing it again cannot pay it a second time.
INSERT INTO xp_ledger(user_id, amount, source, target_id, idempotency_key, created_at)
SELECT user_id, 0, 'legacy', lesson_id, 'lesson:' || user_id || ':' || lesson_id,
       CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER)
FROM lesson_progress WHERE completed = 1
ON CONFLICT(idempotency_key) DO NOTHING;

CREATE TRIGGER xp_ledger_legacy_closed BEFORE INSERT ON xp_ledger WHEN NEW.source = 'legacy' BEGIN
 SELECT RAISE(ABORT, 'xp_ledger_legacy_closed');
END;

CREATE TRIGGER xp_ledger_append_only BEFORE UPDATE ON xp_ledger BEGIN
 SELECT RAISE(ABORT, 'xp_ledger_is_append_only');
END;

-- The users cascade removes the parent first, so erasure passes this guard.
CREATE TRIGGER xp_ledger_no_delete BEFORE DELETE ON xp_ledger
WHEN EXISTS (SELECT 1 FROM users WHERE id = OLD.user_id) BEGIN
 SELECT RAISE(ABORT, 'xp_ledger_is_append_only');
END;

-- The authority: every award moves lifetime XP and that day's XP once.
CREATE TRIGGER xp_ledger_apply AFTER INSERT ON xp_ledger BEGIN
 UPDATE user_learning_stats SET xp = xp + NEW.amount WHERE user_id = NEW.user_id;
 INSERT INTO user_daily_activity(user_id, day, xp)
   VALUES(NEW.user_id, date(NEW.created_at / 1000, 'unixepoch'), NEW.amount)
   ON CONFLICT(user_id, day) DO UPDATE SET xp = xp + excluded.xp;
END;

-- No other path may change xp: it must always equal the ledger sum.
CREATE TRIGGER xp_authority_guard BEFORE UPDATE OF xp ON user_learning_stats
WHEN NEW.xp IS NOT OLD.xp
 AND NEW.xp IS NOT (SELECT COALESCE(SUM(amount), 0) FROM xp_ledger WHERE user_id = NEW.user_id) BEGIN
 SELECT RAISE(ABORT, 'xp_changes_only_through_ledger');
END;

-- Bridge: lesson completion. lessons_completed still follows the flag; the
-- +10 is paid once per learner and lesson and never taken back.
DROP TRIGGER IF EXISTS learning_lesson_insert;
DROP TRIGGER IF EXISTS learning_lesson_update;
DROP TRIGGER IF EXISTS learning_lesson_delete;

CREATE TRIGGER learning_lesson_insert AFTER INSERT ON lesson_progress WHEN NEW.completed = 1 BEGIN
 UPDATE user_learning_stats SET lessons_completed = lessons_completed + 1 WHERE user_id = NEW.user_id;
 INSERT INTO xp_ledger(user_id, amount, source, target_id, idempotency_key, created_at)
   VALUES(NEW.user_id, 10, 'lesson', NEW.lesson_id, 'lesson:' || NEW.user_id || ':' || NEW.lesson_id,
          CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER))
   ON CONFLICT(idempotency_key) DO NOTHING;
END;

CREATE TRIGGER learning_lesson_update AFTER UPDATE OF completed, user_id ON lesson_progress BEGIN
 UPDATE user_learning_stats SET lessons_completed = MAX(0, lessons_completed - OLD.completed) WHERE user_id = OLD.user_id;
 UPDATE user_learning_stats SET lessons_completed = lessons_completed + NEW.completed WHERE user_id = NEW.user_id;
 INSERT INTO xp_ledger(user_id, amount, source, target_id, idempotency_key, created_at)
   SELECT NEW.user_id, 10, 'lesson', NEW.lesson_id, 'lesson:' || NEW.user_id || ':' || NEW.lesson_id,
          CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER)
   WHERE NEW.completed = 1
   ON CONFLICT(idempotency_key) DO NOTHING;
END;

CREATE TRIGGER learning_lesson_delete AFTER DELETE ON lesson_progress WHEN OLD.completed = 1 BEGIN
 UPDATE user_learning_stats SET lessons_completed = MAX(0, lessons_completed - 1) WHERE user_id = OLD.user_id;
END;

-- Bridge: the immutable verified receipt (quiz_attempts.xp_earned) is the
-- award, keyed by its issued attempt so a replay cannot pay twice.
DROP TRIGGER IF EXISTS learning_quiz_xp_insert;
CREATE TRIGGER learning_quiz_xp_insert AFTER INSERT ON quiz_attempts
WHEN NEW.verified = 1 AND NEW.xp_earned > 0 BEGIN
 INSERT INTO xp_ledger(user_id, amount, source, target_id, idempotency_key, created_at)
   VALUES(NEW.user_id, NEW.xp_earned,
          CASE NEW.scope WHEN 'module' THEN 'module_exam' WHEN 'final' THEN 'course_final' ELSE 'quiz' END,
          NEW.target_id,
          'attempt:' || NEW.user_id || ':' || COALESCE(NEW.issued_attempt_id, 'row-' || NEW.id),
          CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER))
   ON CONFLICT(idempotency_key) DO NOTHING;
END;

-- Deleting a verified attempt keeps best-score statistics right but no
-- longer takes XP back (from 0024, without its xp update).
DROP TRIGGER IF EXISTS learning_quiz_delete;
CREATE TRIGGER learning_quiz_delete AFTER DELETE ON quiz_attempts WHEN OLD.verified = 1 BEGIN
 DELETE FROM learning_quiz_best WHERE user_id=OLD.user_id AND scope=OLD.scope AND target_id=OLD.target_id
 AND NOT EXISTS(SELECT 1 FROM quiz_attempts WHERE user_id=OLD.user_id AND scope=OLD.scope AND target_id=OLD.target_id AND verified=1);
 UPDATE learning_quiz_best SET
 (best_score,total)=(SELECT score,total FROM quiz_attempts WHERE user_id=OLD.user_id AND scope=OLD.scope AND target_id=OLD.target_id AND verified=1 ORDER BY score DESC,total DESC LIMIT 1),
 (perfect,attempts)=(SELECT MAX(score=total),COUNT(*) FROM quiz_attempts WHERE user_id=OLD.user_id AND scope=OLD.scope AND target_id=OLD.target_id AND verified=1)
 WHERE user_id=OLD.user_id AND scope=OLD.scope AND target_id=OLD.target_id;
END;

-- Bridge: positive user_xp_events rows (one-time rewards, notification views,
-- name reward, lesson completion bonus) become 'event' ledger rows. The
-- 'quiz' and 'lesson' sources are 0027's history mirrors of awards the
-- bridges above already paid, and 'exercise' is practice, which earns no XP.
-- The event row stays as history; daily XP now comes from the ledger.
DROP TRIGGER IF EXISTS user_xp_event_apply;
CREATE TRIGGER user_xp_event_apply AFTER INSERT ON user_xp_events
WHEN NEW.amount > 0 AND NEW.source NOT IN ('quiz', 'lesson', 'exercise') BEGIN
 UPDATE user_learning_stats SET other_xp = other_xp + NEW.amount WHERE user_id = NEW.user_id;
 INSERT INTO xp_ledger(user_id, amount, source, target_id, idempotency_key, created_at)
   VALUES(NEW.user_id, NEW.amount, 'event', substr(NEW.source || COALESCE(':' || NEW.target_id, ''), 1, 200),
          'event:' || NEW.id, CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER));
END;
