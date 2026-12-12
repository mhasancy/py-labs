-- 0043_leaderboard_preferences.sql (improvement guide WI-22: leaderboard privacy)
--
-- Existing migrations are immutable; apply after 0042. Expand only: older code
-- ignores the table, and the triggers keep `included` correct for it too.
--
-- A learner may leave the leaderboards themselves ("Show me on the
-- leaderboard" on the account page). `leaderboard_overrides` stays the
-- administrator's word: an administrator's hide always wins, and a learner who
-- hid themselves stays hidden whatever an administrator includes.
--
--   included = 0 when the learner hid themselves,
--              else the administrator's override when there is one,
--              else 1 for learners and 0 for administrators.
--
-- `user_learning_stats.included` stays the one column the boards read, so the
-- 0040 snapshot trigger removes a learner from every stored board in the same
-- write. A learner who rejoins appears at the next hourly rebuild.
CREATE TABLE IF NOT EXISTS leaderboard_preferences (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  hidden INTEGER NOT NULL DEFAULT 0 CHECK (hidden IN (0, 1)),
  updated_at INTEGER NOT NULL
);

DROP TRIGGER IF EXISTS learning_user_update;
CREATE TRIGGER learning_user_update AFTER UPDATE OF name, active, role ON users BEGIN
 UPDATE user_learning_stats SET name=NEW.name, active=NEW.active,
 included=CASE
   WHEN EXISTS (SELECT 1 FROM leaderboard_preferences WHERE user_id=NEW.id AND hidden=1) THEN 0
   ELSE COALESCE((SELECT included FROM leaderboard_overrides WHERE user_id=NEW.id), CASE WHEN NEW.role='admin' THEN 0 ELSE 1 END)
 END
 WHERE user_id=NEW.id;
END;

DROP TRIGGER IF EXISTS learning_visibility_insert;
CREATE TRIGGER learning_visibility_insert AFTER INSERT ON leaderboard_overrides BEGIN
 UPDATE user_learning_stats SET included=CASE
   WHEN EXISTS (SELECT 1 FROM leaderboard_preferences WHERE user_id=NEW.user_id AND hidden=1) THEN 0 ELSE NEW.included END
 WHERE user_id=NEW.user_id;
END;

DROP TRIGGER IF EXISTS learning_visibility_update;
CREATE TRIGGER learning_visibility_update AFTER UPDATE OF included ON leaderboard_overrides BEGIN
 UPDATE user_learning_stats SET included=CASE
   WHEN EXISTS (SELECT 1 FROM leaderboard_preferences WHERE user_id=NEW.user_id AND hidden=1) THEN 0 ELSE NEW.included END
 WHERE user_id=NEW.user_id;
END;

DROP TRIGGER IF EXISTS learning_visibility_delete;
CREATE TRIGGER learning_visibility_delete AFTER DELETE ON leaderboard_overrides BEGIN
 UPDATE user_learning_stats SET included=CASE
   WHEN EXISTS (SELECT 1 FROM leaderboard_preferences WHERE user_id=OLD.user_id AND hidden=1) THEN 0
   WHEN (SELECT role FROM users WHERE id=OLD.user_id)='admin' THEN 0 ELSE 1 END
 WHERE user_id=OLD.user_id;
END;

CREATE TRIGGER IF NOT EXISTS leaderboard_preference_insert AFTER INSERT ON leaderboard_preferences BEGIN
 UPDATE user_learning_stats SET included=CASE
   WHEN NEW.hidden=1 THEN 0
   ELSE COALESCE((SELECT included FROM leaderboard_overrides WHERE user_id=NEW.user_id),
     CASE WHEN (SELECT role FROM users WHERE id=NEW.user_id)='admin' THEN 0 ELSE 1 END)
 END
 WHERE user_id=NEW.user_id;
END;

CREATE TRIGGER IF NOT EXISTS leaderboard_preference_update AFTER UPDATE OF hidden ON leaderboard_preferences BEGIN
 UPDATE user_learning_stats SET included=CASE
   WHEN NEW.hidden=1 THEN 0
   ELSE COALESCE((SELECT included FROM leaderboard_overrides WHERE user_id=NEW.user_id),
     CASE WHEN (SELECT role FROM users WHERE id=NEW.user_id)='admin' THEN 0 ELSE 1 END)
 END
 WHERE user_id=NEW.user_id;
END;
