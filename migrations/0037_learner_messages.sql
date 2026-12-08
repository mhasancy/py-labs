-- 0037_learner_messages.sql (one-time messages; notifications and pre-ledger XP tables dropped)
--
-- Plan Phase 6 (docs/NAVIGATION_AND_CLEANUP_PLAN.md), owner decisions D9 to D11.
-- Existing migrations are immutable; apply after 0036.
--
-- 1. One-time messages. The operator sends a learner a short plain-text
--    message, usually as a reply to their feedback. It is shown once, in a
--    dialog after the learner's next page load, and claimed atomically when it
--    is shown (shown_at). users.pending_messages is a counter kept by the two
--    writers (send and claim) so every page learns "there is something to
--    show" from the users row it already reads, with no extra query.
--    Rows leave with the learner (ON DELETE CASCADE); deleting the feedback
--    keeps the message and clears the link.
CREATE TABLE IF NOT EXISTS user_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 2000),
  feedback_id INTEGER REFERENCES feedback(id) ON DELETE SET NULL,
  created_at INTEGER NOT NULL,
  shown_at INTEGER
);
CREATE INDEX IF NOT EXISTS user_messages_pending ON user_messages(user_id, id) WHERE shown_at IS NULL;
CREATE INDEX IF NOT EXISTS user_messages_feedback ON user_messages(feedback_id) WHERE feedback_id IS NOT NULL;
ALTER TABLE users ADD COLUMN pending_messages INTEGER NOT NULL DEFAULT 0 CHECK (pending_messages >= 0);

-- 2. Owner decision 2026-12-07 (D11): notifications and every pre-ledger XP
--    table go. Lifetime XP lives in xp_ledger and user_learning_stats, and
--    xp_award_baseline keeps the frozen pre-switch credit; none of them reads
--    these tables. 0031 removed every trigger that wrote to them, and no
--    view, trigger or foreign key outside them refers to them. Children before
--    parents; their indexes and own triggers go with them. These drops are
--    permanent: recovery is a D1 Time Travel restore into new resources from
--    the bookmark recorded before the deploy (migrations/rollback/0037).
DROP TABLE IF EXISTS notification_dismissals;
DROP TABLE IF EXISTS notification_reads;
DROP TABLE IF EXISTS user_notification_xp;
DROP TABLE IF EXISTS notifications;
DROP TABLE IF EXISTS user_xp_events;
DROP TABLE IF EXISTS user_one_time_rewards;
DROP TABLE IF EXISTS user_worked_example_records;
DROP TABLE IF EXISTS user_name_penalties;
