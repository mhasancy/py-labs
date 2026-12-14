-- Class assignments (feature showcase plan T8, 2026-12-14). A teacher points
-- the class at a lesson, a lesson quiz, a module exam, a course final or a
-- lesson Lab, with an optional short note and due date. Done state is read
-- from each learner's own progress at display time; nothing is stored per
-- learner. Rows go with their class.
CREATE TABLE IF NOT EXISTS class_assignments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('lesson', 'lesson_quiz', 'module_exam', 'final_exam', 'lab')),
  target_id TEXT NOT NULL CHECK (length(target_id) BETWEEN 1 AND 120),
  note TEXT CHECK (note IS NULL OR length(note) <= 280),
  due_on TEXT CHECK (due_on IS NULL OR due_on GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
  created_at INTEGER NOT NULL,
  UNIQUE (class_id, kind, target_id)
);
CREATE INDEX IF NOT EXISTS class_assignments_class_idx ON class_assignments(class_id, due_on);
