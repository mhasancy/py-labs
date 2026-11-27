-- P1 audit §10: erase feedback before the legacy ON DELETE SET NULL runs.
CREATE TRIGGER feedback_erase_before_user_delete
BEFORE DELETE ON users BEGIN
  DELETE FROM feedback WHERE user_id = OLD.id;
 END ;

CREATE INDEX IF NOT EXISTS feedback_created_at_idx ON feedback(created_at);
CREATE INDEX IF NOT EXISTS feedback_user_id_idx ON feedback(user_id);

-- Existing diagnostics can contain IPs, URLs, location, EXIF and screenshots.
-- Retain the written issue while irreversibly removing legacy diagnostics.
UPDATE feedback SET message = substr(message, 1, instr(message, '<!--CLIENT_META-->') - 1)
 WHERE instr(message, '<!--CLIENT_META-->') > 0;
UPDATE feedback SET message = substr(message, 1, instr(message, '<!--SCREENSHOT-->') - 1)
 WHERE instr(message, '<!--SCREENSHOT-->') > 0;

CREATE TABLE feedback_daily_budget (
  day INTEGER PRIMARY KEY,
  submissions INTEGER NOT NULL DEFAULT 0 CHECK (submissions >= 0),
  bytes INTEGER NOT NULL DEFAULT 0 CHECK (bytes >= 0)
);

-- Atomic durable budget, including anonymous submissions. DELETE never refunds.
CREATE TRIGGER feedback_budget_guard BEFORE INSERT ON feedback BEGIN
  SELECT  CASE  WHEN length(CAST(NEW.message AS BLOB)) > 530000
    THEN RAISE(ABORT, 'feedback_size_limit')  END ;
  SELECT  CASE  WHEN COALESCE((SELECT submissions FROM feedback_daily_budget WHERE day = CAST(NEW.created_at / 86400000 AS INTEGER)), 0) >= 500
    OR COALESCE((SELECT bytes FROM feedback_daily_budget WHERE day = CAST(NEW.created_at / 86400000 AS INTEGER)), 0) + length(CAST(NEW.message AS BLOB)) > 33554432
    THEN RAISE(ABORT, 'feedback_daily_budget')  END ;
 END ;
CREATE TRIGGER feedback_budget_charge AFTER INSERT ON feedback BEGIN
  INSERT INTO feedback_daily_budget (day, submissions, bytes)
  VALUES (CAST(NEW.created_at / 86400000 AS INTEGER), 1, length(CAST(NEW.message AS BLOB)))
  ON CONFLICT(day) DO UPDATE SET submissions = submissions + 1, bytes = bytes + excluded.bytes;
 END ;
