-- P0-5/P1: immutable object inventory, conservative reservations, durable outbox.
-- Counters include pending uploads and objects awaiting deletion. DELETE is free.
ALTER TABLE files ADD COLUMN version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE files ADD COLUMN quarantined INTEGER NOT NULL DEFAULT 0;
CREATE TABLE storage_policy_state (id INTEGER PRIMARY KEY CHECK(id=1), baseline_verified INTEGER NOT NULL DEFAULT 0);
INSERT INTO storage_policy_state(id,baseline_verified) SELECT 1, CASE  WHEN EXISTS(SELECT 1 FROM users) THEN 0 ELSE 1  END ;
CREATE TABLE storage_accounts (
 scope TEXT PRIMARY KEY, retained_bytes INTEGER NOT NULL DEFAULT 0 CHECK(retained_bytes >= 0)
);
INSERT INTO storage_accounts(scope) VALUES ('global');
CREATE TABLE storage_objects (
 object_key TEXT PRIMARY KEY, user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
 size_bytes INTEGER NOT NULL CHECK(size_bytes >= 0),
 state TEXT NOT NULL CHECK(state IN ('pending','live','deleting')),
 created_at INTEGER NOT NULL
);
CREATE INDEX storage_objects_user ON storage_objects(user_id);
CREATE TABLE storage_usage_ledger (
 id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
 operation TEXT NOT NULL, object_key TEXT NOT NULL, size_bytes INTEGER NOT NULL,
 operation_class TEXT NOT NULL CHECK(operation_class IN ('A','B','FREE')),
 created_at INTEGER NOT NULL, reservation_id TEXT UNIQUE
);
CREATE INDEX storage_ledger_user_time ON storage_usage_ledger(user_id, created_at);
CREATE INDEX storage_ledger_class_time ON storage_usage_ledger(operation_class, created_at);
CREATE TABLE storage_months (
 month TEXT PRIMARY KEY, class_a_ops INTEGER NOT NULL DEFAULT 0,
 class_b_ops INTEGER NOT NULL DEFAULT 0, upload_bytes INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE storage_reservations (
 reservation_id TEXT PRIMARY KEY, user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
 object_key TEXT NOT NULL UNIQUE, size_bytes INTEGER NOT NULL,
 file_id INTEGER, expected_version INTEGER,
 name TEXT NOT NULL, mime_type TEXT NOT NULL, kind TEXT NOT NULL,
 created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL,
 status TEXT NOT NULL DEFAULT 'reserved' CHECK(status IN ('reserved','complete','cleanup'))
);
CREATE INDEX storage_reservations_expiry ON storage_reservations(status, expires_at);
CREATE TABLE orphan_cleanup_queue (
 object_key TEXT PRIMARY KEY, retries INTEGER NOT NULL DEFAULT 0,
 next_retry_at INTEGER NOT NULL, reconciled INTEGER NOT NULL DEFAULT 0,
 failed INTEGER NOT NULL DEFAULT 0, cleaned_at INTEGER,
 lease_until INTEGER NOT NULL DEFAULT 0, lease_token TEXT,
 reason TEXT NOT NULL DEFAULT 'abandoned-upload'
);
CREATE INDEX orphan_cleanup_due ON orphan_cleanup_queue(reconciled, next_retry_at);
CREATE TABLE storage_reconciliation_state (id INTEGER PRIMARY KEY CHECK(id=1), cursor TEXT);
INSERT INTO storage_reconciliation_state(id) VALUES (1);
CREATE TABLE file_reports (
 id INTEGER PRIMARY KEY AUTOINCREMENT, file_id INTEGER NOT NULL REFERENCES files(id) ON DELETE CASCADE,
 reporter_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
 reason TEXT NOT NULL, created_at INTEGER NOT NULL, resolved_at INTEGER,
 UNIQUE(file_id, reporter_id)
);

CREATE TRIGGER storage_object_added AFTER INSERT ON storage_objects BEGIN
 UPDATE storage_accounts SET retained_bytes=retained_bytes+NEW.size_bytes WHERE scope='global';
 INSERT INTO storage_accounts(scope,retained_bytes) SELECT 'user:'||NEW.user_id,NEW.size_bytes WHERE NEW.user_id IS NOT NULL
 ON CONFLICT(scope) DO UPDATE SET retained_bytes=retained_bytes+excluded.retained_bytes;
 END ;
CREATE TRIGGER storage_object_removed AFTER DELETE ON storage_objects BEGIN
 UPDATE storage_accounts SET retained_bytes=retained_bytes-OLD.size_bytes WHERE scope='global';
 UPDATE storage_accounts SET retained_bytes=retained_bytes-OLD.size_bytes WHERE scope='user:'||OLD.user_id;
 END ;
-- An erasure anonymizes ledger/inventory, but never resets the global counter.
CREATE TRIGGER storage_object_anonymized AFTER UPDATE OF user_id ON storage_objects
WHEN OLD.user_id IS NOT NULL AND NEW.user_id IS NULL BEGIN
 UPDATE storage_accounts SET retained_bytes=retained_bytes-OLD.size_bytes WHERE scope='user:'||OLD.user_id;
 END ;
CREATE TRIGGER storage_ledger_meter AFTER INSERT ON storage_usage_ledger BEGIN
 INSERT INTO storage_months(month,class_a_ops,class_b_ops,upload_bytes)
 VALUES(strftime('%Y-%m',NEW.created_at/1000,'unixepoch'), CASE  WHEN NEW.operation_class='A' THEN 1 ELSE 0  END ,
  CASE  WHEN NEW.operation_class='B' THEN 1 ELSE 0  END , CASE  WHEN NEW.operation IN ('upload','overwrite') THEN NEW.size_bytes ELSE 0  END )
 ON CONFLICT(month) DO UPDATE SET class_a_ops=class_a_ops+excluded.class_a_ops,
 class_b_ops=class_b_ops+excluded.class_b_ops,upload_bytes=upload_bytes+excluded.upload_bytes;
 END ;
CREATE TRIGGER storage_ledger_no_delete BEFORE DELETE ON storage_usage_ledger BEGIN
 SELECT RAISE(ABORT,'storage_ledger_immutable');
 END ;
CREATE TRIGGER storage_ledger_immutable BEFORE UPDATE ON storage_usage_ledger
WHEN NEW.operation!=OLD.operation OR NEW.object_key!=OLD.object_key OR NEW.size_bytes!=OLD.size_bytes
 OR NEW.operation_class!=OLD.operation_class OR NEW.created_at!=OLD.created_at
 OR NEW.reservation_id IS NOT OLD.reservation_id OR (NEW.user_id IS NOT OLD.user_id AND NEW.user_id IS NOT NULL)
BEGIN SELECT RAISE(ABORT,'storage_ledger_immutable');  END ;

-- Backfill retained bytes exactly; legacy PUT counts are a minimum only. See deployment reconciliation gate.
INSERT INTO storage_objects(object_key,user_id,size_bytes,state,created_at)
 SELECT storage_key,user_id,size,'live',created_at FROM files;
INSERT INTO storage_usage_ledger(user_id,operation,object_key,size_bytes,operation_class,created_at,reservation_id)
 SELECT user_id,'upload',storage_key,size,'A',created_at,'legacy:'||id FROM files;

CREATE TRIGGER storage_reservation_admit BEFORE INSERT ON storage_reservations BEGIN
 SELECT  CASE  WHEN (SELECT baseline_verified FROM storage_policy_state WHERE id=1)!=1 THEN RAISE(ABORT,'storage_reconciliation_required')  END ;
 SELECT  CASE  WHEN NEW.user_id IS NULL OR NOT EXISTS(SELECT 1 FROM users WHERE id=NEW.user_id AND active=1)
 THEN RAISE(ABORT,'storage_owner_unavailable')  END ;
 SELECT  CASE  WHEN NEW.size_bytes<0 OR NEW.size_bytes>10485760 THEN RAISE(ABORT,'storage_file_limit')  END ;
 -- Charge the full new object during overwrite: old bytes are retained until deletion succeeds.
 SELECT  CASE  WHEN COALESCE((SELECT retained_bytes FROM storage_accounts WHERE scope='user:'||NEW.user_id),0)+NEW.size_bytes>104857600
 THEN RAISE(ABORT,'storage_user_quota')  END ;
 SELECT  CASE  WHEN (SELECT retained_bytes FROM storage_accounts WHERE scope='global')+NEW.size_bytes>9800000000
 THEN RAISE(ABORT,'storage_global_quota')  END ;
 SELECT  CASE  WHEN COALESCE((SELECT class_a_ops FROM storage_months WHERE month=strftime('%Y-%m',NEW.created_at/1000,'unixepoch')),0)>=900000
 THEN RAISE(ABORT,'storage_monthly_operations')  END ;
 SELECT  CASE  WHEN (SELECT COUNT(*) FROM storage_usage_ledger WHERE user_id=NEW.user_id AND operation IN ('upload','overwrite')
 AND created_at>NEW.created_at-3600000)>=30 THEN RAISE(ABORT,'storage_hourly_operations')  END ;
 SELECT  CASE  WHEN NEW.file_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM files WHERE id=NEW.file_id AND user_id=NEW.user_id
 AND version=NEW.expected_version AND quarantined=0) THEN RAISE(ABORT,'storage_version_conflict')  END ;
 END ;
CREATE TRIGGER storage_reservation_created AFTER INSERT ON storage_reservations BEGIN
 INSERT INTO storage_objects(object_key,user_id,size_bytes,state,created_at) VALUES(NEW.object_key,NEW.user_id,NEW.size_bytes,'pending',NEW.created_at);
 INSERT INTO storage_usage_ledger(user_id,operation,object_key,size_bytes,operation_class,created_at,reservation_id)
 VALUES(NEW.user_id, CASE  WHEN NEW.file_id IS NULL THEN 'upload' ELSE 'overwrite'  END ,NEW.object_key,NEW.size_bytes,'A',NEW.created_at,NEW.reservation_id);
 INSERT INTO orphan_cleanup_queue(object_key,next_retry_at) VALUES(NEW.object_key,NEW.expires_at+3600000);
 END ;
CREATE TRIGGER storage_reservation_validate BEFORE UPDATE OF status ON storage_reservations
WHEN NEW.status='complete' BEGIN
 SELECT  CASE  WHEN OLD.status!='reserved' OR NEW.user_id IS NULL OR NEW.expires_at<=CAST(strftime('%s','now') AS INTEGER)*1000
 THEN RAISE(ABORT,'storage_reservation_expired')  END ;
 SELECT  CASE  WHEN NEW.file_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM files WHERE id=NEW.file_id AND user_id=NEW.user_id
 AND version=NEW.expected_version AND quarantined=0) THEN RAISE(ABORT,'storage_version_conflict')  END ;
 END ;
CREATE TRIGGER storage_reservation_complete AFTER UPDATE OF status ON storage_reservations
WHEN NEW.status='complete' BEGIN
 INSERT INTO files(user_id,name,mime_type,size,storage_key,kind,created_at)
 SELECT NEW.user_id,NEW.name,NEW.mime_type,NEW.size_bytes,NEW.object_key,NEW.kind,NEW.created_at WHERE NEW.file_id IS NULL;
 UPDATE files SET storage_key=NEW.object_key,size=NEW.size_bytes,name=NEW.name,version=version+1
 WHERE id=NEW.file_id AND user_id=NEW.user_id AND version=NEW.expected_version;
 UPDATE storage_reservations SET file_id=(SELECT id FROM files WHERE storage_key=NEW.object_key) WHERE reservation_id=NEW.reservation_id;
 UPDATE storage_objects SET state='live' WHERE object_key=NEW.object_key;
 DELETE FROM orphan_cleanup_queue WHERE object_key=NEW.object_key;
 END ;
-- These triggers also cover direct metadata/admin/account deletion and migration imports.
CREATE TRIGGER storage_file_insert AFTER INSERT ON files BEGIN
 INSERT OR IGNORE INTO storage_objects(object_key,user_id,size_bytes,state,created_at)
 VALUES(NEW.storage_key,NEW.user_id,NEW.size,'live',NEW.created_at);
 END ;
CREATE TRIGGER storage_file_delete BEFORE DELETE ON files BEGIN
 UPDATE storage_objects SET state='deleting' WHERE object_key=OLD.storage_key;
 INSERT INTO orphan_cleanup_queue(object_key,next_retry_at,reason) VALUES(OLD.storage_key,CAST(strftime('%s','now') AS INTEGER)*1000,'file-deleted')
 ON CONFLICT(object_key) DO UPDATE SET reconciled=0,next_retry_at=excluded.next_retry_at,reason=excluded.reason;
 INSERT INTO storage_usage_ledger(user_id,operation,object_key,size_bytes,operation_class,created_at)
 VALUES(OLD.user_id,'delete',OLD.storage_key,0,'FREE',CAST(strftime('%s','now') AS INTEGER)*1000);
 END ;
CREATE TRIGGER storage_file_overwrite BEFORE UPDATE OF storage_key ON files WHEN OLD.storage_key!=NEW.storage_key BEGIN
 UPDATE storage_objects SET state='deleting' WHERE object_key=OLD.storage_key;
 INSERT INTO orphan_cleanup_queue(object_key,next_retry_at,reason) VALUES(OLD.storage_key,CAST(strftime('%s','now') AS INTEGER)*1000,'overwritten')
 ON CONFLICT(object_key) DO UPDATE SET reconciled=0,next_retry_at=excluded.next_retry_at,reason=excluded.reason;
 END ;
CREATE TRIGGER storage_user_erasure BEFORE DELETE ON users BEGIN
 -- Delete children while the parent still exists so the deletion ledger can reference it.
 DELETE FROM files WHERE user_id=OLD.id;
 UPDATE storage_reservations SET status='cleanup' WHERE user_id=OLD.id AND status='reserved';
 UPDATE storage_reservations SET name='[erased]',file_id=NULL,expected_version=NULL WHERE user_id=OLD.id;
 DELETE FROM file_reports WHERE reporter_id=OLD.id;
 END ;

-- Existing binary/active documents await a genuine scanning policy before sharing resumes.
UPDATE files SET quarantined=1 WHERE NOT (
 lower(name) LIKE '%.py' OR lower(name) LIKE '%.txt' OR lower(name) LIKE '%.md' OR lower(name) LIKE '%.csv'
 OR lower(name) LIKE '%.tsv' OR lower(name) LIKE '%.json' OR lower(name) LIKE '%.ipynb' OR lower(name) LIKE '%.yaml'
 OR lower(name) LIKE '%.yml' OR lower(name) LIKE '%.toml' OR lower(name) LIKE '%.sql' OR lower(name) LIKE '%.log'
 OR lower(name) LIKE '%.css' OR lower(name) LIKE '%.scss' OR lower(name) LIKE '%.sass' OR lower(name) LIKE '%.less');
