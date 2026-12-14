-- 0048_class_share_comments.sql (feature showcase plan T9, owner answer Q8, 2026-12-14)
--
-- Existing migrations are immutable; apply after 0047. Expand only: older
-- code ignores this table.
--
-- A class's teacher can write one private comment on a file a learner shared
-- with the class. Only that teacher and the learner who shared the file can
-- read it. The comment belongs to the share: unsharing the file, deleting it,
-- the learner leaving the class (trigger class_members_leave_shares) or the
-- class being deleted removes the share and, through the cascade, the comment.
CREATE TABLE IF NOT EXISTS class_share_comments (
  class_id INTEGER NOT NULL,
  file_id INTEGER NOT NULL,
  body TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 1000),
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (class_id, file_id),
  FOREIGN KEY (class_id, file_id) REFERENCES class_file_shares(class_id, file_id) ON DELETE CASCADE
) WITHOUT ROWID;
