-- 0018_xp_and_timers.sql
-- Unified XP, Timers, Bookmarks, and Learning State Persistence

PRAGMA foreign_keys = OFF;

-- 1. One-time permanent XP rewards (First bookmark, first note, first upload, etc.)
CREATE TABLE IF NOT EXISTS user_one_time_rewards (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reward_key TEXT NOT NULL,
  xp_awarded INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  UNIQUE(user_id, reward_key)
);
CREATE INDEX IF NOT EXISTS one_time_rewards_user_idx ON user_one_time_rewards(user_id, reward_key);

-- 2. Permanent Exercise persistence with exact earned XP & hint/solution state
CREATE TABLE IF NOT EXISTS user_exercise_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  exercise_id TEXT NOT NULL,
  status TEXT NOT NULL, -- 'solved' | 'solution_revealed'
  xp_awarded INTEGER NOT NULL DEFAULT 0,
  hints_used INTEGER NOT NULL DEFAULT 0,
  code TEXT,
  solved_at INTEGER,
  created_at INTEGER NOT NULL,
  UNIQUE(user_id, exercise_id)
);
CREATE INDEX IF NOT EXISTS exercise_records_user_idx ON user_exercise_records(user_id, exercise_id);

-- 3. Worked Example XP awards (+2 XP for modified, working code)
CREATE TABLE IF NOT EXISTS user_worked_example_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lesson_id TEXT NOT NULL,
  xp_awarded INTEGER NOT NULL DEFAULT 2,
  created_at INTEGER NOT NULL,
  UNIQUE(user_id, lesson_id)
);
CREATE INDEX IF NOT EXISTS worked_example_user_idx ON user_worked_example_records(user_id, lesson_id);

-- 4. Timer records (Cheat sheets, Docs, Lessons)
CREATE TABLE IF NOT EXISTS user_timer_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  timer_key TEXT NOT NULL,
  active_seconds INTEGER NOT NULL DEFAULT 0,
  completed INTEGER NOT NULL DEFAULT 0,
  xp_awarded INTEGER NOT NULL DEFAULT 0,
  completed_at INTEGER,
  updated_at INTEGER NOT NULL,
  UNIQUE(user_id, timer_key)
);
CREATE INDEX IF NOT EXISTS timer_records_user_idx ON user_timer_records(user_id, timer_key);

-- 5. Notification XP payouts (+2 XP per notification view)
CREATE TABLE IF NOT EXISTS user_notification_xp (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  notification_id INTEGER NOT NULL REFERENCES notifications(id) ON DELETE CASCADE,
  xp_awarded INTEGER NOT NULL DEFAULT 2,
  created_at INTEGER NOT NULL,
  UNIQUE(user_id, notification_id)
);
CREATE INDEX IF NOT EXISTS notification_xp_user_idx ON user_notification_xp(user_id, notification_id);

-- 6. Name change penalty tracking (-20 XP on non-meaningful name, -5 XP/day ongoing)
CREATE TABLE IF NOT EXISTS user_name_penalties (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  is_meaningful INTEGER NOT NULL DEFAULT 0,
  meaningful_reward_granted INTEGER NOT NULL DEFAULT 0,
  penalty_applied INTEGER NOT NULL DEFAULT 0,
  non_meaningful_since INTEGER,
  last_penalized_day TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

-- 7. Unified XP Audit Events Ledger
CREATE TABLE IF NOT EXISTS user_xp_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount INTEGER NOT NULL,
  source TEXT NOT NULL,
  target_id TEXT,
  detail TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS xp_events_user_idx ON user_xp_events(user_id, created_at DESC);

-- 8. Rebuild user_learning_stats to have an explicit stored xp column updated by triggers
DROP VIEW IF EXISTS user_learning_totals;

DROP TRIGGER IF EXISTS learning_user_insert;
DROP TRIGGER IF EXISTS learning_user_update;
DROP TRIGGER IF EXISTS learning_visibility_insert;
DROP TRIGGER IF EXISTS learning_visibility_update;
DROP TRIGGER IF EXISTS learning_visibility_delete;
DROP TRIGGER IF EXISTS learning_lesson_insert;
DROP TRIGGER IF EXISTS learning_lesson_update;
DROP TRIGGER IF EXISTS learning_lesson_delete;
DROP TRIGGER IF EXISTS learning_best_insert;
DROP TRIGGER IF EXISTS learning_best_update;
DROP TRIGGER IF EXISTS learning_best_delete;
DROP TRIGGER IF EXISTS learning_playground_insert;
DROP TRIGGER IF EXISTS learning_playground_delete;
DROP TRIGGER IF EXISTS learning_playground_update;
DROP TRIGGER IF EXISTS summary_day_xp;
DROP TRIGGER IF EXISTS summary_leaderboard_visibility;

CREATE TABLE user_learning_stats_new (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  playground_runs INTEGER NOT NULL DEFAULT 0 CHECK(playground_runs >= 0),
  active INTEGER NOT NULL CHECK(active IN (0,1)),
  included INTEGER NOT NULL CHECK(included IN (0,1)),
  lessons_completed INTEGER NOT NULL DEFAULT 0 CHECK(lessons_completed >= 0),
  exercises_passed INTEGER NOT NULL DEFAULT 0 CHECK(exercises_passed >= 0),
  quiz_points INTEGER NOT NULL DEFAULT 0,
  quizzes_taken INTEGER NOT NULL DEFAULT 0 CHECK(quizzes_taken >= 0),
  answered INTEGER NOT NULL DEFAULT 0 CHECK(answered >= 0),
  perfect_quizzes INTEGER NOT NULL DEFAULT 0 CHECK(perfect_quizzes >= 0),
  xp INTEGER NOT NULL DEFAULT 0,
  eligible INTEGER GENERATED ALWAYS AS (active = 1 AND included = 1) STORED
);

INSERT INTO user_learning_stats_new (
  user_id, name, playground_runs, active, included,
  lessons_completed, exercises_passed, quiz_points, quizzes_taken, answered, perfect_quizzes, xp
)
SELECT
  user_id, name, playground_runs, active, included,
  lessons_completed, exercises_passed, quiz_points, quizzes_taken, answered, perfect_quizzes, xp
FROM user_learning_stats;

DROP TABLE user_learning_stats;
ALTER TABLE user_learning_stats_new RENAME TO user_learning_stats;

CREATE INDEX learning_rank ON user_learning_stats(eligible, xp DESC, lessons_completed DESC, name COLLATE NOCASE, user_id);

-- Restore user_learning_totals view
CREATE VIEW user_learning_totals AS
 SELECT s.user_id, s.xp total_xp, s.lessons_completed completed_lessons,
 COALESCE(p.completed_exercises, 0) completed_exercises, s.quizzes_taken completed_quizzes
 FROM user_learning_stats s LEFT JOIN user_practice_totals p ON p.user_id = s.user_id;

-- Recreate user triggers on user_learning_stats
CREATE TRIGGER learning_user_insert AFTER INSERT ON users BEGIN
 INSERT INTO user_learning_stats(user_id, name, active, included)
 VALUES(NEW.id, NEW.name, NEW.active, CASE WHEN NEW.role='admin' THEN 0 ELSE 1 END);
END;

CREATE TRIGGER learning_user_update AFTER UPDATE OF name, active, role ON users BEGIN
 UPDATE user_learning_stats SET name=NEW.name, active=NEW.active,
 included=COALESCE((SELECT included FROM leaderboard_overrides WHERE user_id=NEW.id), CASE WHEN NEW.role='admin' THEN 0 ELSE 1 END)
 WHERE user_id=NEW.id;
END;

CREATE TRIGGER learning_visibility_insert AFTER INSERT ON leaderboard_overrides BEGIN
 UPDATE user_learning_stats SET included=NEW.included WHERE user_id=NEW.user_id;
END;

CREATE TRIGGER learning_visibility_update AFTER UPDATE OF included ON leaderboard_overrides BEGIN
 UPDATE user_learning_stats SET included=NEW.included WHERE user_id=NEW.user_id;
END;

CREATE TRIGGER learning_visibility_delete AFTER DELETE ON leaderboard_overrides BEGIN
 UPDATE user_learning_stats SET included=CASE WHEN (SELECT role FROM users WHERE id=OLD.user_id)='admin' THEN 0 ELSE 1 END
 WHERE user_id=OLD.user_id;
END;

CREATE TRIGGER learning_lesson_insert AFTER INSERT ON lesson_progress WHEN NEW.completed=1 BEGIN
 UPDATE user_learning_stats SET lessons_completed=lessons_completed+1, xp=xp+10 WHERE user_id=NEW.user_id;
END;

CREATE TRIGGER learning_lesson_update AFTER UPDATE OF completed, user_id ON lesson_progress BEGIN
 UPDATE user_learning_stats SET lessons_completed=MAX(0, lessons_completed-OLD.completed), xp=MAX(0, xp-OLD.completed*10) WHERE user_id=OLD.user_id;
 UPDATE user_learning_stats SET lessons_completed=lessons_completed+NEW.completed, xp=xp+NEW.completed*10 WHERE user_id=NEW.user_id;
END;

CREATE TRIGGER learning_lesson_delete AFTER DELETE ON lesson_progress WHEN OLD.completed=1 BEGIN
 UPDATE user_learning_stats SET lessons_completed=MAX(0, lessons_completed-1), xp=MAX(0, xp-10) WHERE user_id=OLD.user_id;
END;

CREATE TRIGGER learning_best_insert AFTER INSERT ON learning_quiz_best BEGIN
 UPDATE user_learning_stats SET quiz_points=quiz_points+NEW.best_score, quizzes_taken=quizzes_taken+1,
 answered=answered+NEW.total, perfect_quizzes=perfect_quizzes+NEW.perfect,
 xp=xp+(NEW.best_score*5)+(NEW.perfect*15) WHERE user_id=NEW.user_id;
END;

CREATE TRIGGER learning_best_update AFTER UPDATE ON learning_quiz_best BEGIN
 UPDATE user_learning_stats SET quiz_points=quiz_points+NEW.best_score-OLD.best_score,
 answered=answered+NEW.total-OLD.total, perfect_quizzes=perfect_quizzes+NEW.perfect-OLD.perfect,
 xp=xp+((NEW.best_score-OLD.best_score)*5)+((NEW.perfect-OLD.perfect)*15) WHERE user_id=NEW.user_id;
END;

CREATE TRIGGER learning_best_delete AFTER DELETE ON learning_quiz_best BEGIN
 UPDATE user_learning_stats SET quiz_points=quiz_points-OLD.best_score, quizzes_taken=quizzes_taken-1,
 answered=answered-OLD.total, perfect_quizzes=perfect_quizzes-OLD.perfect,
 xp=MAX(0, xp-(OLD.best_score*5)-(OLD.perfect*15)) WHERE user_id=OLD.user_id;
END;

CREATE TRIGGER learning_playground_insert AFTER INSERT ON activity
WHEN NEW.kind='playground' AND NEW.user_id IS NOT NULL BEGIN
 UPDATE user_learning_stats SET playground_runs=playground_runs+1 WHERE user_id=NEW.user_id;
END;

CREATE TRIGGER learning_playground_delete AFTER DELETE ON activity
WHEN OLD.kind='playground' AND OLD.user_id IS NOT NULL BEGIN
 UPDATE user_learning_stats SET playground_runs=playground_runs-1 WHERE user_id=OLD.user_id;
END;

CREATE TRIGGER learning_playground_update AFTER UPDATE OF user_id,kind ON activity
WHEN OLD.user_id IS NOT NEW.user_id OR OLD.kind IS NOT NEW.kind BEGIN
 UPDATE user_learning_stats SET playground_runs=playground_runs-1
  WHERE user_id=OLD.user_id AND OLD.kind='playground';
 UPDATE user_learning_stats SET playground_runs=playground_runs+1
  WHERE user_id=NEW.user_id AND NEW.kind='playground';
END;

CREATE TRIGGER summary_leaderboard_visibility AFTER UPDATE OF active,included ON user_learning_stats WHEN NEW.eligible=0 BEGIN
 DELETE FROM leaderboard_cache WHERE user_id=NEW.user_id;
END;

-- Automatic trigger on user_xp_events to update canonical user_learning_stats.xp and daily activity
CREATE TRIGGER user_xp_event_apply AFTER INSERT ON user_xp_events BEGIN
 UPDATE user_learning_stats SET xp = MAX(0, xp + NEW.amount) WHERE user_id = NEW.user_id;
 INSERT INTO user_daily_activity(user_id, day, xp)
   VALUES(NEW.user_id, date(NEW.created_at/1000, 'unixepoch'), NEW.amount)
   ON CONFLICT(user_id, day) DO UPDATE SET xp = xp + excluded.xp;
END;

PRAGMA foreign_keys = ON;
