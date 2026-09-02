-- 0001_initial_schema.sql
--
-- Consolidated schema for PyQuest / MahadiLabs.
--
-- This file replaces the previous boot-time DDL. Earlier versions executed a
-- `CREATE TABLE IF NOT EXISTS` block plus a list of conditional `ALTER TABLE`
-- statements on every server start (see the removed `DDL` constant in
-- src/db/schema.ts and `addMissingColumns()` in src/db/client.ts). That worked
-- for a single-file SQLite deployment but is not viable on Cloudflare D1:
--   * D1 is remote and async, so schema work on the request path costs latency
--     on every cold start;
--   * concurrent Workers isolates would race each other running DDL;
--   * there was no record of which changes had been applied, so the schema was
--     whatever the accumulated `IF NOT EXISTS` statements happened to produce.
--
-- The shape below is exactly what the old boot sequence converged to, verified
-- against a live database created by it (all 20 tables, every column added by a
-- later `ALTER`, and all 27 indexes). It is therefore a faithful consolidation,
-- not a redesign: no table, column, index, default, or constraint has been
-- added, widened, or dropped, with one deliberate exception recorded in 0003.
--
-- This migration targets an empty D1 database. `IF NOT EXISTS` makes retries
-- safe, but it does not add missing columns to an older in-place schema. The
-- supported legacy path is script/import-sqlite.ts: it upgrades a disposable
-- copy, then imports its rows into a freshly migrated D1 database.

-- Learners and administrators.
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL,
  username TEXT,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'learner',
  active INTEGER NOT NULL DEFAULT 1,
  image TEXT,
  school TEXT,
  phone TEXT,
  phone_verified_at INTEGER,
  daily_goal INTEGER NOT NULL DEFAULT 2,
  created_at INTEGER NOT NULL,
  last_seen_at INTEGER
);
CREATE UNIQUE INDEX IF NOT EXISTS users_email_unique ON users(email);

-- Previously created in client.ts after a runtime backfill guaranteed every row
-- had a username. The backfill now lives in the import tool (for legacy data)
-- and in application code (for new rows), so the constraint can be declared
-- here where it belongs.
CREATE UNIQUE INDEX IF NOT EXISTS users_username_unique ON users(username);

-- Several older builds accepted an unverified phone number. Those rows carry a
-- NULL verification timestamp and cannot be used for account recovery. This
-- partial index permits many unverified duplicates while preventing two
-- *verified* accounts from claiming the same number.
CREATE UNIQUE INDEX IF NOT EXISTS users_verified_phone_unique
  ON users(phone) WHERE phone_verified_at IS NOT NULL;

-- Server-side sessions. The cookie holds only an opaque token; revoking a
-- session means deleting the row, which a self-contained JWT cannot offer.
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions(user_id);

CREATE TABLE IF NOT EXISTS lesson_progress (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lesson_id TEXT NOT NULL,
  module_id TEXT NOT NULL,
  viewed_at INTEGER NOT NULL,
  completed INTEGER NOT NULL DEFAULT 0,
  completed_at INTEGER
);
CREATE UNIQUE INDEX IF NOT EXISTS lesson_progress_unique
  ON lesson_progress(user_id, lesson_id);

CREATE TABLE IF NOT EXISTS exercise_attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lesson_id TEXT NOT NULL,
  passed INTEGER NOT NULL,
  hints_used INTEGER NOT NULL DEFAULT 0,
  code TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS exercise_user_idx ON exercise_attempts(user_id);

CREATE TABLE IF NOT EXISTS quiz_attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  scope TEXT NOT NULL,
  target_id TEXT NOT NULL,
  score INTEGER NOT NULL,
  total INTEGER NOT NULL,
  seconds INTEGER NOT NULL DEFAULT 0,
  answers TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS quiz_user_idx
  ON quiz_attempts(user_id, scope, target_id);

-- `user_id` is intentionally nullable: activity from a signed-out visitor is
-- still worth recording.
CREATE TABLE IF NOT EXISTS activity (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  detail TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS activity_created_idx ON activity(created_at);

CREATE TABLE IF NOT EXISTS oauth_accounts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,
  provider_account_id TEXT NOT NULL,
  email TEXT,
  created_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS oauth_provider_account_unique
  ON oauth_accounts(provider, provider_account_id);
CREATE INDEX IF NOT EXISTS oauth_user_idx ON oauth_accounts(user_id);

CREATE TABLE IF NOT EXISTS notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lesson_id TEXT NOT NULL,
  body TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS notes_unique ON notes(user_id, lesson_id);

CREATE TABLE IF NOT EXISTS bookmarks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  target_id TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS bookmarks_unique
  ON bookmarks(user_id, kind, target_id);

-- Leitner-box spaced repetition state.
CREATE TABLE IF NOT EXISTS review_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lesson_id TEXT NOT NULL,
  question_index INTEGER NOT NULL,
  box INTEGER NOT NULL DEFAULT 0,
  due_at INTEGER NOT NULL,
  lapses INTEGER NOT NULL DEFAULT 0,
  reviews INTEGER NOT NULL DEFAULT 0,
  last_result INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS review_unique
  ON review_items(user_id, lesson_id, question_index);
CREATE INDEX IF NOT EXISTS review_due_idx ON review_items(user_id, due_at);

CREATE TABLE IF NOT EXISTS achievements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  earned_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS achievements_unique
  ON achievements(user_id, code);

-- File metadata. The bytes live in R2 (or on local disk in development); only
-- `storage_key` links the two, and it is a random opaque id.
CREATE TABLE IF NOT EXISTS files (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size INTEGER NOT NULL,
  storage_key TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'other',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS files_user_idx ON files(user_id, created_at);
CREATE UNIQUE INDEX IF NOT EXISTS files_storage_key_unique
  ON files(storage_key);

-- A share is either with every administrator (`share_key = 'admin'`, no
-- recipient) or with one named learner (`share_key = 'user:<id>'`). The CHECK
-- makes the two forms mutually exclusive at the storage layer rather than
-- trusting application code to keep them consistent.
CREATE TABLE IF NOT EXISTS file_shares (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  file_id INTEGER NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  recipient_user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  share_key TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  CHECK (
    (share_key = 'admin' AND recipient_user_id IS NULL) OR
    (share_key LIKE 'user:%' AND recipient_user_id IS NOT NULL)
  )
);
CREATE UNIQUE INDEX IF NOT EXISTS file_shares_unique
  ON file_shares(file_id, share_key);
CREATE INDEX IF NOT EXISTS file_shares_recipient_idx
  ON file_shares(recipient_user_id, created_at);
CREATE INDEX IF NOT EXISTS file_shares_key_idx
  ON file_shares(share_key, created_at);

-- Single-use account-recovery codes. Only the hash is stored.
CREATE TABLE IF NOT EXISTS recovery_codes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code_hash TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  used_at INTEGER
);
CREATE INDEX IF NOT EXISTS recovery_user_idx
  ON recovery_codes(user_id, created_at);

CREATE TABLE IF NOT EXISTS phone_verification_codes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  phone TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  used_at INTEGER
);
CREATE INDEX IF NOT EXISTS phone_verification_user_idx
  ON phone_verification_codes(user_id, created_at);

CREATE TABLE IF NOT EXISTS security_questions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  question_key TEXT NOT NULL,
  answer_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS security_questions_unique
  ON security_questions(user_id, question_key);
CREATE INDEX IF NOT EXISTS security_questions_user_idx
  ON security_questions(user_id);

CREATE TABLE IF NOT EXISTS security_recovery_limits (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  attempts INTEGER NOT NULL DEFAULT 0,
  window_started_at INTEGER NOT NULL,
  locked_until INTEGER
);

CREATE TABLE IF NOT EXISTS admin_recovery_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending',
  code_hash TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  request_token_hash TEXT,
  created_at INTEGER NOT NULL,
  reviewed_at INTEGER,
  reviewed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  expires_at INTEGER,
  used_at INTEGER,
  closed_at INTEGER
);
CREATE INDEX IF NOT EXISTS admin_recovery_user_idx
  ON admin_recovery_requests(user_id, created_at);
CREATE INDEX IF NOT EXISTS admin_recovery_status_idx
  ON admin_recovery_requests(status, created_at);

CREATE TABLE IF NOT EXISTS feedback (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  message TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS feedback_created_idx ON feedback(created_at);
