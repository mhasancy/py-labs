-- 0028_lesson_timer_off.sql
-- Admin-controlled per-learner, per-lesson study timer switch. A row means the
-- timer is OFF for that learner and lesson: the study requirement is skipped
-- and completing the lesson earns no lesson XP. No row = timer on (default).
CREATE TABLE user_lesson_timer_off (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lesson_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, lesson_id)
);
