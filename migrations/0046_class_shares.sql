-- 0046_class_shares.sql (owner request 2026-12-12: share with a class)
--
-- Existing migrations are immutable; apply after 0045. Expand only: older
-- code ignores both tables and their triggers.
--
-- A class's teacher, or a learner in the class, can share one of their own
-- Drive files (Playground programs are Drive files) or one of their own notes
-- with the whole class. Everyone in the class and its teacher can then see
-- the item on the class page; a shared file can be downloaded, and a shared
-- Python file opened read-only in the Playground. A share always points at
-- the live file or note, so an edit shows at once and a delete removes it.
--
-- Rows cascade from the class, the item and the person who shared it, so
-- deleting a class, a file, a note or an account removes its shares. When a
-- learner leaves a class or the teacher removes them, the triggers below
-- remove the shares that learner made in that class in the same statement.
-- The share limits per class live in src/db/queries/classes.ts and are
-- checked in the conditional INSERT.
CREATE TABLE IF NOT EXISTS class_file_shares (
  class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  file_id INTEGER NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  shared_by INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (class_id, file_id)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS class_file_shares_file_idx ON class_file_shares(file_id);
CREATE INDEX IF NOT EXISTS class_file_shares_sharer_idx ON class_file_shares(shared_by, class_id);

CREATE TABLE IF NOT EXISTS class_note_shares (
  class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  note_id INTEGER NOT NULL REFERENCES notes(id) ON DELETE CASCADE,
  shared_by INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (class_id, note_id)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS class_note_shares_note_idx ON class_note_shares(note_id);
CREATE INDEX IF NOT EXISTS class_note_shares_sharer_idx ON class_note_shares(shared_by, class_id);

CREATE TRIGGER IF NOT EXISTS class_members_leave_shares
AFTER DELETE ON class_members
BEGIN
  DELETE FROM class_file_shares WHERE class_id = OLD.class_id AND shared_by = OLD.user_id;
  DELETE FROM class_note_shares WHERE class_id = OLD.class_id AND shared_by = OLD.user_id;
END;
