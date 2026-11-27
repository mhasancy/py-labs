-- P0/P1 audit §4. This intentionally revokes every old bearer and recovery proof.
DELETE FROM sessions;
DELETE FROM recovery_codes;
DELETE FROM phone_verification_codes;
UPDATE admin_recovery_requests SET status = 'expired', request_token_hash = NULL,
  closed_at = CAST(strftime('%s','now') AS INTEGER) * 1000
  WHERE status IN ('pending', 'approved');
ALTER TABLE sessions ADD COLUMN last_seen_at INTEGER NOT NULL DEFAULT 0;
CREATE INDEX sessions_idle_idx ON sessions(last_seen_at);
CREATE UNIQUE INDEX recovery_codes_user_unique ON recovery_codes(user_id);
CREATE UNIQUE INDEX phone_verification_user_unique ON phone_verification_codes(user_id);
CREATE UNIQUE INDEX admin_recovery_active_unique ON admin_recovery_requests(user_id)
  WHERE status IN ('pending', 'approved');
CREATE TABLE rate_limit_buckets (
  key TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL CHECK(attempts >= 1),
  reset_at INTEGER NOT NULL
);
CREATE INDEX rate_limit_expiry_idx ON rate_limit_buckets(reset_at);
-- Only unlinked synthetic addresses are migrated. A verified OAuth address is real.
UPDATE users SET email = 'unlinked-' || id || '@accounts.invalid'
WHERE (email = lower(username) || '@mahadi.net' OR email LIKE '%@pylabs.local')
  AND NOT EXISTS (SELECT 1 FROM oauth_accounts o WHERE o.user_id = users.id);
-- One statement changes credentials and revokes all competing bearer capabilities.
CREATE TRIGGER auth_password_revocation AFTER UPDATE OF password_hash ON users
WHEN NEW.password_hash <> OLD.password_hash
BEGIN
  DELETE FROM sessions WHERE user_id = NEW.id;
  DELETE FROM recovery_codes WHERE user_id = NEW.id;
  DELETE FROM phone_verification_codes WHERE user_id = NEW.id;
  UPDATE admin_recovery_requests SET status = 'expired', request_token_hash = NULL,
    closed_at = CAST(strftime('%s','now') AS INTEGER) * 1000
    WHERE user_id = NEW.id AND status IN ('pending', 'approved');
 END ;
CREATE TRIGGER auth_channel_revocation AFTER UPDATE OF phone, phone_verified_at, email ON users
WHEN NEW.phone IS NOT OLD.phone OR NEW.phone_verified_at IS NOT OLD.phone_verified_at OR NEW.email IS NOT OLD.email
BEGIN
  DELETE FROM recovery_codes WHERE user_id = NEW.id;
  DELETE FROM phone_verification_codes WHERE user_id = NEW.id;
  UPDATE admin_recovery_requests SET status = 'expired', request_token_hash = NULL,
    closed_at = CAST(strftime('%s','now') AS INTEGER) * 1000
    WHERE user_id = NEW.id AND status IN ('pending', 'approved');
 END ;
