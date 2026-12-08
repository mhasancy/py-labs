-- 0040_board_snapshot.sql (Phase 8, S13: stored leaderboard snapshots)
--
-- docs/NAVIGATION_AND_CLEANUP_PLAN.md, Phase 8. Existing migrations are
-- immutable; apply after 0039. Expand only: older code ignores it.
--
-- Counting the learners ahead of a viewer reads one row per learner ahead, so
-- a low-ranked viewer on a large board paid tens of thousands of rows a visit.
-- Instead each board keeps one row: its top 100 (BOARD_DEPTH in
-- src/db/queries/analytics.ts) as a JSON array, rebuilt by the first visit of
-- each hour. A visit reads that one row and places the viewer against it;
-- beyond 100 there is no rank number.
--
-- board: 'all-time', 'season:<id>' (every course) or 'season:<id>:<course>'.
-- entries: one object per learner with the board's sort keys and display
-- columns; the reader sorts them, so the array order carries no meaning.
-- built_window: the hour bucket the entries were built for (-1 before the
-- first build). built_full: 1 when the build filled all 100 places, so
-- learners exist below the stored ones; a viewer behind every stored learner
-- of a full board gets no rank number, even after removals shortened it.
CREATE TABLE IF NOT EXISTS board_snapshot (
  board TEXT PRIMARY KEY,
  built_window INTEGER NOT NULL,
  built_at INTEGER NOT NULL,
  built_full INTEGER NOT NULL DEFAULT 0 CHECK (built_full IN (0, 1)),
  entries TEXT NOT NULL CHECK (json_valid(entries) AND json_type(entries) = 'array')
);

-- A learner who leaves the boards (hidden, deactivated) or is erased leaves
-- every stored snapshot in the same write, so nobody is shown or counted
-- after it; learners below move up at once. A learner who comes back appears
-- at the next hourly rebuild.
CREATE TRIGGER IF NOT EXISTS board_snapshot_leave AFTER UPDATE OF active, included ON user_learning_stats
WHEN OLD.eligible = 1 AND NEW.eligible = 0 BEGIN
  UPDATE board_snapshot
  SET entries = json_remove(entries, (SELECT e.fullkey FROM json_each(board_snapshot.entries) e WHERE json_extract(e.value, '$.userId') = NEW.user_id))
  WHERE EXISTS (SELECT 1 FROM json_each(board_snapshot.entries) e WHERE json_extract(e.value, '$.userId') = NEW.user_id);
END;

CREATE TRIGGER IF NOT EXISTS board_snapshot_erasure AFTER DELETE ON user_learning_stats BEGIN
  UPDATE board_snapshot
  SET entries = json_remove(entries, (SELECT e.fullkey FROM json_each(board_snapshot.entries) e WHERE json_extract(e.value, '$.userId') = OLD.user_id))
  WHERE EXISTS (SELECT 1 FROM json_each(board_snapshot.entries) e WHERE json_extract(e.value, '$.userId') = OLD.user_id);
END;

-- Names are stored for display, so a rename reaches every snapshot at once.
CREATE TRIGGER IF NOT EXISTS board_snapshot_rename AFTER UPDATE OF name ON user_learning_stats
WHEN OLD.name IS NOT NEW.name BEGIN
  UPDATE board_snapshot
  SET entries = json_set(entries, (SELECT e.fullkey FROM json_each(board_snapshot.entries) e WHERE json_extract(e.value, '$.userId') = NEW.user_id) || '.name', NEW.name)
  WHERE EXISTS (SELECT 1 FROM json_each(board_snapshot.entries) e WHERE json_extract(e.value, '$.userId') = NEW.user_id);
END;
