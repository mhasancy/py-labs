-- 0040_board_generation.sql (Phase 8, S13: rank cache invalidation)
--
-- docs/NAVIGATION_AND_CLEANUP_PLAN.md, Phase 8. Existing migrations are
-- immutable; apply after 0039. Expand only: older code ignores it.
--
-- A viewer's own rank is kept per Worker isolate for the board's 4-hour
-- window, so a repeat visit does not count every learner ahead again. A rank
-- must never outlive a name change, exclusion or erasure (AGENTS.md), and
-- those change other viewers' ranks too. This one-row counter moves whenever
-- any learner's eligibility, name or existence changes; the rank cache keys on
-- it and reads it with the viewer's own eligibility, so any such change makes
-- every cached rank miss at once, in every isolate.
CREATE TABLE IF NOT EXISTS board_generation (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  generation INTEGER NOT NULL DEFAULT 0 CHECK (typeof(generation) = 'integer' AND generation >= 0)
);
INSERT OR IGNORE INTO board_generation(id, generation) VALUES (1, 0);

CREATE TRIGGER IF NOT EXISTS board_generation_eligibility AFTER UPDATE OF active, included ON user_learning_stats
WHEN OLD.eligible <> NEW.eligible BEGIN
  UPDATE board_generation SET generation = generation + 1 WHERE id = 1;
END;

CREATE TRIGGER IF NOT EXISTS board_generation_name AFTER UPDATE OF name ON user_learning_stats
WHEN OLD.name IS NOT NEW.name BEGIN
  UPDATE board_generation SET generation = generation + 1 WHERE id = 1;
END;

CREATE TRIGGER IF NOT EXISTS board_generation_erasure AFTER DELETE ON user_learning_stats BEGIN
  UPDATE board_generation SET generation = generation + 1 WHERE id = 1;
END;
