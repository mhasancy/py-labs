-- 0008_storage_ledger_and_certificates.sql
-- Adds storage operations ledger for durable quota tracking,
-- certificate issuances for tamper-proof public verification,
-- and query performance indexes.

CREATE TABLE IF NOT EXISTS storage_operations_ledger (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  operation TEXT NOT NULL,
  bytes INTEGER NOT NULL DEFAULT 0,
  file_id INTEGER,
  storage_key TEXT,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS storage_ledger_created_idx ON storage_operations_ledger(created_at);
CREATE INDEX IF NOT EXISTS storage_ledger_user_idx ON storage_operations_ledger(user_id, created_at);

CREATE TABLE IF NOT EXISTS certificate_issuances (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_name TEXT NOT NULL,
  course_id TEXT NOT NULL DEFAULT 'pyquest-foundations',
  final_score INTEGER NOT NULL,
  passing_score INTEGER NOT NULL DEFAULT 80,
  issued_at INTEGER NOT NULL,
  revoked_at INTEGER
);

CREATE INDEX IF NOT EXISTS certificate_issuances_user_idx ON certificate_issuances(user_id);

CREATE INDEX IF NOT EXISTS sessions_expires_idx ON sessions(expires_at);
CREATE INDEX IF NOT EXISTS activity_user_kind_idx ON activity(user_id, kind);
CREATE INDEX IF NOT EXISTS exercise_attempts_user_created_idx ON exercise_attempts(user_id, created_at);
CREATE INDEX IF NOT EXISTS quiz_attempts_user_created_idx ON quiz_attempts(user_id, created_at);
