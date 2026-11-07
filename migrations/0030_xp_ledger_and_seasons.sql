-- 0030_xp_ledger_and_seasons.sql (XP_SEASONS_PLAN X1 to X3)
-- One append-only ledger records every XP award. A ledger insert is the only
-- thing that changes user_learning_stats.xp, daily XP and the season boards.
-- Awards are positive and carry a globally unique idempotency key, so a replay
-- or a concurrent double submit can never award twice.

CREATE TABLE xp_ledger (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount INTEGER NOT NULL CHECK(typeof(amount) = 'integer' AND amount > 0),
  source TEXT NOT NULL CHECK(source IN ('legacy','lesson','quiz_score','quiz_perfect','exam_pass','exam_perfect','final_pass')),
  target_id TEXT,
  course_id TEXT,
  season_id TEXT,
  attempt_id TEXT,
  idempotency_key TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL,
  CHECK((season_id IS NULL) = (course_id IS NULL))
);
CREATE INDEX xp_ledger_user_recent ON xp_ledger(user_id, created_at DESC);
CREATE INDEX xp_ledger_attempt ON xp_ledger(attempt_id) WHERE attempt_id IS NOT NULL;

-- Lifetime XP stays as it is: one legacy row per learner records today's total,
-- so the ledger and user_learning_stats.xp agree from day one. Inserted before
-- the apply trigger exists, so it does not add the total a second time.
INSERT INTO xp_ledger(user_id, amount, source, idempotency_key, created_at)
SELECT user_id, xp, 'legacy', 'legacy:' || user_id, CAST(strftime('%s', 'now') AS INTEGER) * 1000
FROM user_learning_stats WHERE xp > 0;

-- Season XP per course. course_id '*' is the overall "All courses" board.
-- Derived from the ledger only; never written directly.
CREATE TABLE user_season_course_xp (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  season_id TEXT NOT NULL,
  course_id TEXT NOT NULL,
  xp INTEGER NOT NULL CHECK(xp >= 0),
  lessons_completed INTEGER NOT NULL DEFAULT 0 CHECK(lessons_completed >= 0),
  reached_at INTEGER NOT NULL,
  PRIMARY KEY(user_id, season_id, course_id)
);
CREATE INDEX user_season_course_rank ON user_season_course_xp(season_id, course_id, xp DESC, lessons_completed DESC, reached_at, user_id);

CREATE TRIGGER xp_ledger_apply AFTER INSERT ON xp_ledger BEGIN
 UPDATE user_learning_stats SET xp = xp + NEW.amount WHERE user_id = NEW.user_id;
 INSERT INTO user_daily_activity(user_id, day, xp)
   VALUES(NEW.user_id, date(NEW.created_at/1000, 'unixepoch'), NEW.amount)
   ON CONFLICT(user_id, day) DO UPDATE SET xp = xp + excluded.xp;
 INSERT INTO user_season_course_xp(user_id, season_id, course_id, xp, lessons_completed, reached_at)
   SELECT NEW.user_id, NEW.season_id, c.value, NEW.amount, NEW.source = 'lesson', NEW.created_at
   FROM json_each(json_array(NEW.course_id, '*')) c WHERE NEW.season_id IS NOT NULL
   ON CONFLICT(user_id, season_id, course_id) DO UPDATE SET
     xp = xp + excluded.xp,
     lessons_completed = lessons_completed + excluded.lessons_completed,
     reached_at = excluded.reached_at;
END;

-- Retire every other XP writer, so the ledger is the single path. Lesson and
-- quiz statistics keep their counters; only the XP side effects go. Removing
-- progress or a quiz attempt no longer takes XP away (no negative XP).
DROP TRIGGER IF EXISTS learning_quiz_xp_insert;
DROP TRIGGER IF EXISTS user_xp_event_apply;
DROP TRIGGER IF EXISTS xp_ledger_lesson_insert;
DROP TRIGGER IF EXISTS xp_ledger_lesson_update;
DROP TRIGGER IF EXISTS xp_ledger_lesson_delete;
DROP TRIGGER IF EXISTS xp_ledger_quiz_insert;
DROP TRIGGER IF EXISTS xp_ledger_quiz_delete;

DROP TRIGGER IF EXISTS learning_lesson_insert;
CREATE TRIGGER learning_lesson_insert AFTER INSERT ON lesson_progress WHEN NEW.completed=1 BEGIN
 UPDATE user_learning_stats SET lessons_completed=lessons_completed+1 WHERE user_id=NEW.user_id;
END;
DROP TRIGGER IF EXISTS learning_lesson_update;
CREATE TRIGGER learning_lesson_update AFTER UPDATE OF completed, user_id ON lesson_progress BEGIN
 UPDATE user_learning_stats SET lessons_completed=MAX(0, lessons_completed-OLD.completed) WHERE user_id=OLD.user_id;
 UPDATE user_learning_stats SET lessons_completed=lessons_completed+NEW.completed WHERE user_id=NEW.user_id;
END;
DROP TRIGGER IF EXISTS learning_lesson_delete;
CREATE TRIGGER learning_lesson_delete AFTER DELETE ON lesson_progress WHEN OLD.completed=1 BEGIN
 UPDATE user_learning_stats SET lessons_completed=MAX(0, lessons_completed-1) WHERE user_id=OLD.user_id;
END;

DROP TRIGGER IF EXISTS learning_quiz_delete;
CREATE TRIGGER learning_quiz_delete AFTER DELETE ON quiz_attempts WHEN OLD.verified=1 BEGIN
 DELETE FROM learning_quiz_best WHERE user_id=OLD.user_id AND scope=OLD.scope AND target_id=OLD.target_id
 AND NOT EXISTS(SELECT 1 FROM quiz_attempts WHERE user_id=OLD.user_id AND scope=OLD.scope AND target_id=OLD.target_id AND verified=1);
 UPDATE learning_quiz_best SET
 (best_score,total)=(SELECT score,total FROM quiz_attempts WHERE user_id=OLD.user_id AND scope=OLD.scope AND target_id=OLD.target_id AND verified=1 ORDER BY score DESC,total DESC LIMIT 1),
 (perfect,attempts)=(SELECT MAX(score=total),COUNT(*) FROM quiz_attempts WHERE user_id=OLD.user_id AND scope=OLD.scope AND target_id=OLD.target_id AND verified=1)
 WHERE user_id=OLD.user_id AND scope=OLD.scope AND target_id=OLD.target_id;
END;
