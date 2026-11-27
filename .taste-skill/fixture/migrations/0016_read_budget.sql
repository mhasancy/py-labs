-- v1.7.1: remove remaining avoidable activity/history scans.
-- Apply after 0015. Existing migrations are immutable. Backfill reads the existing
-- playground activity once; future events maintain the counter transactionally.
ALTER TABLE user_learning_stats ADD COLUMN playground_runs INTEGER NOT NULL DEFAULT 0 CHECK(playground_runs >= 0);
UPDATE user_learning_stats SET playground_runs=(
 SELECT COUNT(*) FROM activity WHERE activity.user_id=user_learning_stats.user_id AND activity.kind='playground'
);

CREATE TRIGGER learning_playground_insert AFTER INSERT ON activity
WHEN NEW.kind='playground' AND NEW.user_id IS NOT NULL BEGIN
 UPDATE user_learning_stats SET playground_runs=playground_runs+1 WHERE user_id=NEW.user_id;
END;
CREATE TRIGGER learning_playground_delete AFTER DELETE ON activity
WHEN OLD.kind='playground' AND OLD.user_id IS NOT NULL BEGIN
 UPDATE user_learning_stats SET playground_runs=playground_runs-1 WHERE user_id=OLD.user_id;
END;
CREATE TRIGGER learning_playground_update AFTER UPDATE OF user_id,kind ON activity
WHEN OLD.user_id IS NOT NEW.user_id OR OLD.kind IS NOT NEW.kind BEGIN
 UPDATE user_learning_stats SET playground_runs=playground_runs-1
  WHERE user_id=OLD.user_id AND OLD.kind='playground';
 UPDATE user_learning_stats SET playground_runs=playground_runs+1
  WHERE user_id=NEW.user_id AND NEW.kind='playground';
END;

-- History deliberately keeps unverified legacy results and finalized attempts.
-- These partial indexes ensure bounded recent/cleanup queries skip those rows.
CREATE INDEX quiz_verified_user_recent ON quiz_attempts(user_id,created_at DESC) WHERE verified=1;
CREATE INDEX issued_unfinished_expiry ON issued_assessment_attempts(expires_at) WHERE finalized_at IS NULL;
