-- 0019_quiz_indexes_and_rewards.sql
-- Ensure idempotent quiz attempt uniqueness and fast query paths

CREATE UNIQUE INDEX IF NOT EXISTS quiz_attempts_issued_unique ON quiz_attempts(issued_attempt_id);
CREATE INDEX IF NOT EXISTS quiz_verified_user ON quiz_attempts(user_id, verified, scope, target_id, score);
CREATE INDEX IF NOT EXISTS quiz_verified_user_recent ON quiz_attempts(user_id, created_at DESC) WHERE verified = 1;
