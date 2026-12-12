-- 0045_classes.sql (WI-9b: class codes for teachers)
--
-- PyLabs Improvement Implementation Guide v6, WI-9b. Existing migrations are
-- immutable; apply after 0040 (0041 to 0044 are on other open branches and do
-- not touch these tables). Expand only: older code ignores both tables.
--
-- A signed-in learner creates a class and shares its code; another learner
-- joins with the code, and the class owner (the teacher) then sees each
-- member's name, username, completed lessons and quiz bests. A member can
-- leave and the teacher can remove a member or delete the class at any time.
-- Both tables cascade from users, so account erasure removes a teacher's
-- classes and a learner's memberships. Limits (classes per teacher, members
-- per class, classes per learner) live in src/db/queries/classes.ts and are
-- enforced by conditional inserts.
CREATE TABLE IF NOT EXISTS classes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 80),
  code TEXT NOT NULL CHECK (length(code) = 8),
  created_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS classes_code_unique ON classes(code);
CREATE INDEX IF NOT EXISTS classes_teacher_idx ON classes(teacher_id);

CREATE TABLE IF NOT EXISTS class_members (
  class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  joined_at INTEGER NOT NULL,
  PRIMARY KEY (class_id, user_id)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS class_members_user_idx ON class_members(user_id);
