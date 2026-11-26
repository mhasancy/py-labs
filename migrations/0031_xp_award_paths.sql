-- 0031_xp_award_paths.sql (XP_SEASONS_PLAN.md phase X2: award paths)
--
-- From here on every XP award is written by the TypeScript ledger writer
-- (src/lib/xp/ledger.ts) in the request that earns it, under the XP table in
-- XP_SEASONS_PLAN.md section 3. This migration removes the 0030 bridges that
-- turned old award rows into ledger rows, and the 0027 user_xp_events history
-- mirrors, so no SQL path pays XP any more.
--
-- Pre-switch history is credited as if the new rules had applied to it: a
-- retake pays only the improvement over the learner's best before the switch,
-- a pass or perfect bonus already earned is never paid again, and nothing that
-- was paid is taken back. xp_award_baseline freezes that credit once, net of
-- the ledger rows the 0030 bridges already wrote for the same award, so
-- "credited = baseline + ledger rows" for every learner, source and target.
--
-- Lesson completion keeps its 0030 key shape ('lesson:<user>:<lesson>'): the
-- zero-amount legacy markers and the bridged rows already reserve every lesson
-- completed before this migration. Quiz receipts keep 'attempt:<user>:<attempt>'.
--
-- Rollback: leave installed and repair forward (see MIGRATION_RUNBOOK.md).

-- 1. Bridges and mirrors stop. Old XP tables keep their rows as history.
DROP TRIGGER IF EXISTS learning_quiz_xp_insert;
DROP TRIGGER IF EXISTS user_xp_event_apply;
DROP TRIGGER IF EXISTS xp_ledger_quiz_insert;
DROP TRIGGER IF EXISTS xp_ledger_quiz_delete;
DROP TRIGGER IF EXISTS xp_ledger_lesson_insert;
DROP TRIGGER IF EXISTS xp_ledger_lesson_update;
DROP TRIGGER IF EXISTS xp_ledger_lesson_delete;

-- lessons_completed still follows the completion flag; the +5 award is now
-- written by the completion request, once per learner and lesson.
DROP TRIGGER IF EXISTS learning_lesson_insert;
DROP TRIGGER IF EXISTS learning_lesson_update;
DROP TRIGGER IF EXISTS learning_lesson_delete;

CREATE TRIGGER learning_lesson_insert AFTER INSERT ON lesson_progress WHEN NEW.completed = 1 BEGIN
 UPDATE user_learning_stats SET lessons_completed = lessons_completed + 1 WHERE user_id = NEW.user_id;
END;

CREATE TRIGGER learning_lesson_update AFTER UPDATE OF completed, user_id ON lesson_progress BEGIN
 UPDATE user_learning_stats SET lessons_completed = MAX(0, lessons_completed - OLD.completed) WHERE user_id = OLD.user_id;
 UPDATE user_learning_stats SET lessons_completed = lessons_completed + NEW.completed WHERE user_id = NEW.user_id;
END;

CREATE TRIGGER learning_lesson_delete AFTER DELETE ON lesson_progress WHEN OLD.completed = 1 BEGIN
 UPDATE user_learning_stats SET lessons_completed = MAX(0, lessons_completed - 1) WHERE user_id = OLD.user_id;
END;

-- 2. 'event' was the bridge source; close it like 'legacy'.
DROP TRIGGER IF EXISTS xp_ledger_legacy_closed;
CREATE TRIGGER xp_ledger_source_closed BEFORE INSERT ON xp_ledger
WHEN NEW.source IN ('legacy', 'event') BEGIN
 SELECT RAISE(ABORT, 'xp_ledger_source_closed');
END;

-- 3. The quiz receipt moves to the ledger. 0017's CHECK bounds xp_earned by
-- 5 per correct answer plus 15, which a 150 XP final pass at 24/30 exceeds, so
-- new attempts store xp_earned NULL and xp_in_ledger = 1: their award is the
-- sum of the ledger rows keyed by the attempt ('attempt:<user>:<attempt>' and
-- 'attempt:<user>:<attempt>:perfect'). Earlier rows keep xp_earned as written
-- (NULL there still means unknown).
ALTER TABLE quiz_attempts ADD COLUMN xp_in_ledger INTEGER NOT NULL DEFAULT 0
  CHECK (xp_in_ledger IN (0, 1) AND (xp_in_ledger = 0 OR (verified = 1 AND xp_earned IS NULL)));

-- 4. Frozen pre-switch credit per learner, source and target. credit is the
-- XP the new rules treat as already paid, minus what 0030 bridge rows already
-- hold for that award, so it is negative where a bridge paid more (for
-- example a first-attempt perfect bonus under the 0024 rules).
CREATE TABLE xp_award_baseline (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  source TEXT NOT NULL CHECK (source IN ('quiz', 'quiz_perfect', 'module_exam', 'module_exam_perfect', 'course_final')),
  target_id TEXT NOT NULL CHECK (length(target_id) BETWEEN 1 AND 200),
  credit INTEGER NOT NULL CHECK (typeof(credit) = 'integer' AND credit BETWEEN -1000 AND 1000),
  PRIMARY KEY (user_id, source, target_id)
) WITHOUT ROWID;

-- Best verified results before the switch (learning_quiz_best), as the new
-- rules would credit them: 2 per correct answer of the best lesson quiz score,
-- +6 for a perfect lesson quiz, 40 for a module exam passed at 80% or more and
-- +20 for a perfect one, 150 for a passed course final. Placement exams earn
-- nothing. Each credit is net of the bridged ledger rows for the same award.
INSERT INTO xp_award_baseline(user_id, source, target_id, credit)
SELECT user_id, source, target_id, credit FROM (
  SELECT c.user_id, c.source, c.target_id,
    c.credited - COALESCE((
      SELECT SUM(l.amount) FROM xp_ledger l
      WHERE l.user_id = c.user_id AND l.source = c.source AND l.target_id = c.target_id
    ), 0) AS credit
  FROM (
    SELECT b.user_id, s.source, b.target_id,
      CASE s.source
        WHEN 'quiz' THEN 2 * MIN(b.best_score, b.total)
        WHEN 'quiz_perfect' THEN CASE WHEN b.perfect = 1 THEN 6 ELSE 0 END
        WHEN 'module_exam' THEN CASE WHEN b.total > 0 AND b.best_score * 5 >= b.total * 4 THEN 40 ELSE 0 END
        WHEN 'module_exam_perfect' THEN CASE WHEN b.perfect = 1 THEN 20 ELSE 0 END
        ELSE CASE WHEN b.total > 0 AND b.best_score * 5 >= b.total * 4 THEN 150 ELSE 0 END
      END AS credited
    FROM learning_quiz_best b
    JOIN (
      SELECT 'lesson' AS scope, 'quiz' AS source UNION ALL
      SELECT 'lesson', 'quiz_perfect' UNION ALL
      SELECT 'module', 'module_exam' UNION ALL
      SELECT 'module', 'module_exam_perfect' UNION ALL
      SELECT 'final', 'course_final'
    ) s ON s.scope = b.scope
    WHERE b.attempts > 0
      -- Placement exams pay nothing, so they need no credit.
      AND NOT (b.scope = 'final' AND b.target_id LIKE '%:placement')
  ) c
) WHERE credit <> 0;

-- The baseline is frozen: no inserts, updates or deletes after this point,
-- except the users cascade during account erasure.
CREATE TRIGGER xp_award_baseline_closed BEFORE INSERT ON xp_award_baseline BEGIN
 SELECT RAISE(ABORT, 'xp_award_baseline_is_frozen');
END;
CREATE TRIGGER xp_award_baseline_immutable BEFORE UPDATE ON xp_award_baseline BEGIN
 SELECT RAISE(ABORT, 'xp_award_baseline_is_frozen');
END;
CREATE TRIGGER xp_award_baseline_no_delete BEFORE DELETE ON xp_award_baseline
WHEN EXISTS (SELECT 1 FROM users WHERE id = OLD.user_id) BEGIN
 SELECT RAISE(ABORT, 'xp_award_baseline_is_frozen');
END;
