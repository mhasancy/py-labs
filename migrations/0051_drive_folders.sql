-- 0051_drive_folders.sql (owner request, 2026-12-19: folders in the Drive)
--
-- Existing migrations are immutable; apply after 0050. Expand only: older code
-- ignores the new column and table, and still sees every file (at the top).
--
-- files.folder is the folder a file sits in, as a relative path with "/"
-- between folder names ('' is the top of the Drive, 'data/2022' a folder
-- inside 'data'). The app normalizes it (src/lib/drive-folders.ts); the CHECK
-- refuses a leading or trailing slash and an over-long path.
--
-- file_folders keeps folders the learner made that may still be empty. A
-- folder that holds a file exists whether or not it has a row here. Rows leave
-- with the learner (ON DELETE CASCADE).
--
-- storage_reservations.folder carries the folder of a new upload to the
-- completion trigger, which is recreated to insert it. An overwrite keeps the
-- file where it is. The erasure trigger below blanks reservation folders, as
-- 0010 blanks their names.
ALTER TABLE files ADD COLUMN folder TEXT NOT NULL DEFAULT '' CHECK (length(folder) <= 400 AND folder NOT LIKE '/%' AND folder NOT LIKE '%/');
ALTER TABLE storage_reservations ADD COLUMN folder TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS files_owner_folder ON files(user_id, folder, name);
CREATE TABLE IF NOT EXISTS file_folders (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  path TEXT NOT NULL CHECK (length(path) BETWEEN 1 AND 400 AND path NOT LIKE '/%' AND path NOT LIKE '%/'),
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, path)
);
DROP TRIGGER storage_reservation_complete;
CREATE TRIGGER storage_reservation_complete AFTER UPDATE OF status ON storage_reservations
WHEN NEW.status='complete' BEGIN
 INSERT INTO files(user_id,name,mime_type,size,storage_key,kind,created_at,folder)
 SELECT NEW.user_id,NEW.name,NEW.mime_type,NEW.size_bytes,NEW.object_key,NEW.kind,NEW.created_at,NEW.folder WHERE NEW.file_id IS NULL;
 UPDATE files SET storage_key=NEW.object_key,size=NEW.size_bytes,name=NEW.name,version=version+1
 WHERE id=NEW.file_id AND user_id=NEW.user_id AND version=NEW.expected_version;
 UPDATE storage_reservations SET file_id=(SELECT id FROM files WHERE storage_key=NEW.object_key) WHERE reservation_id=NEW.reservation_id;
 UPDATE storage_objects SET state='live' WHERE object_key=NEW.object_key;
 DELETE FROM orphan_cleanup_queue WHERE object_key=NEW.object_key;
 END ;
CREATE TRIGGER storage_reservation_folder_erasure BEFORE DELETE ON users BEGIN
 UPDATE storage_reservations SET folder='' WHERE user_id=OLD.id;
 END ;
