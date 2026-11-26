-- 0032_season_summaries.sql (XP_SEASONS_PLAN.md phase X3: seasons)
--
-- Season leaderboards read two summaries derived from the append-only XP
-- ledger (0030), never a second writable total:
--   * user_season_course_xp: one row per learner, season and course; the
--     per-course season board;
--   * user_season_xp: one row per learner and season, across every course
--     (and awards without a course); the overall season board.
--
-- Each row holds the season XP, the lessons completed that season (lesson
-- award rows; a lesson pays once ever, so it counts once, in the season it
-- first paid) and reached_at, the time of the learner's latest award in that
-- season, which is when they reached their current season XP. The boards rank
-- by xp DESC, lessons_completed DESC, reached_at ASC, then user_id.
--
-- season_id comes from the ledger's generated column (UTC, 1 Jan to 30 Apr =
-- S1, 1 May to 31 Aug = S2, 1 Sep to 31 Dec = S3); legacy rows have none and
-- belong to no season. src/lib/xp/seasons.ts computes the same ids in code.
--
-- Rules the schema enforces:
--   * only the ledger insert trigger changes a summary: rows are born empty,
--     and any update must leave xp, lessons_completed and reached_at equal to
--     the learner's ledger rows for that season (and course);
--   * rows are never deleted while the learner exists; account erasure removes
--     them through the users cascade, together with the ledger rows.
--
-- Existing ledger rows are summarised once below, before the guards exist.
-- The season archive, the seasons calendar table and the close job come with
-- X4. Rollback: leave installed (nothing reads it in older code) and repair
-- forward (see MIGRATION_RUNBOOK.md).

CREATE TABLE user_season_course_xp (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  season_id TEXT NOT NULL CHECK (length(season_id) = 7 AND season_id GLOB '[0-9][0-9][0-9][0-9]-S[1-3]'),
  course_id TEXT NOT NULL CHECK (length(course_id) BETWEEN 1 AND 100),
  xp INTEGER NOT NULL CHECK (typeof(xp) = 'integer' AND xp >= 0),
  lessons_completed INTEGER NOT NULL CHECK (typeof(lessons_completed) = 'integer' AND lessons_completed >= 0),
  reached_at INTEGER NOT NULL CHECK (typeof(reached_at) = 'integer' AND reached_at > 0),
  PRIMARY KEY (user_id, season_id, course_id)
) WITHOUT ROWID;

CREATE TABLE user_season_xp (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  season_id TEXT NOT NULL CHECK (length(season_id) = 7 AND season_id GLOB '[0-9][0-9][0-9][0-9]-S[1-3]'),
  xp INTEGER NOT NULL CHECK (typeof(xp) = 'integer' AND xp >= 0),
  lessons_completed INTEGER NOT NULL CHECK (typeof(lessons_completed) = 'integer' AND lessons_completed >= 0),
  reached_at INTEGER NOT NULL CHECK (typeof(reached_at) = 'integer' AND reached_at > 0),
  PRIMARY KEY (user_id, season_id)
) WITHOUT ROWID;

-- Board order: the leaderboard reads these in index order and stops at its
-- limit; rank lookups count the rows ahead of a learner in the same range.
CREATE INDEX season_course_rank ON user_season_course_xp(season_id, course_id, xp DESC, lessons_completed DESC, reached_at, user_id);
CREATE INDEX season_rank ON user_season_xp(season_id, xp DESC, lessons_completed DESC, reached_at, user_id);

-- Covers the guards' per-learner season (and course) aggregate, and the
-- backfill below. Legacy rows have no season and stay out of it.
CREATE INDEX xp_ledger_user_season ON xp_ledger(user_id, season_id, course_id, source, amount, created_at)
  WHERE season_id IS NOT NULL;

-- Ledger rows written so far (0030 bridges, X2 awards), summarised once.
INSERT INTO user_season_course_xp(user_id, season_id, course_id, xp, lessons_completed, reached_at)
SELECT user_id, season_id, course_id, SUM(amount), SUM(source = 'lesson'), MAX(created_at)
FROM xp_ledger
WHERE season_id IS NOT NULL AND course_id IS NOT NULL
GROUP BY user_id, season_id, course_id;

INSERT INTO user_season_xp(user_id, season_id, xp, lessons_completed, reached_at)
SELECT user_id, season_id, SUM(amount), SUM(source = 'lesson'), MAX(created_at)
FROM xp_ledger
WHERE season_id IS NOT NULL
GROUP BY user_id, season_id;

-- Every award adds to its season once. A row is first created empty, then
-- raised; the guards below check the raised row against the ledger, which
-- already holds NEW at this point. Amounts are positive, so every award moves
-- reached_at to its own time (MAX keeps it monotonic if clocks disagree). An
-- empty row takes the award's time outright, so a stray empty row can never
-- carry a reached_at that blocks the next award.
CREATE TRIGGER xp_ledger_season_apply AFTER INSERT ON xp_ledger WHEN NEW.season_id IS NOT NULL BEGIN
 INSERT INTO user_season_xp(user_id, season_id, xp, lessons_completed, reached_at)
   VALUES(NEW.user_id, NEW.season_id, 0, 0, NEW.created_at)
   ON CONFLICT(user_id, season_id) DO NOTHING;
 UPDATE user_season_xp SET
   xp = xp + NEW.amount,
   lessons_completed = lessons_completed + (NEW.source = 'lesson'),
   reached_at = CASE WHEN xp = 0 THEN NEW.created_at ELSE MAX(reached_at, NEW.created_at) END
 WHERE user_id = NEW.user_id AND season_id = NEW.season_id;

 INSERT INTO user_season_course_xp(user_id, season_id, course_id, xp, lessons_completed, reached_at)
   SELECT NEW.user_id, NEW.season_id, NEW.course_id, 0, 0, NEW.created_at
   WHERE NEW.course_id IS NOT NULL
   ON CONFLICT(user_id, season_id, course_id) DO NOTHING;
 UPDATE user_season_course_xp SET
   xp = xp + NEW.amount,
   lessons_completed = lessons_completed + (NEW.source = 'lesson'),
   reached_at = CASE WHEN xp = 0 THEN NEW.created_at ELSE MAX(reached_at, NEW.created_at) END
 WHERE NEW.course_id IS NOT NULL
   AND user_id = NEW.user_id AND season_id = NEW.season_id AND course_id = NEW.course_id;
END;

-- Guards: a summary row is born empty and only ever equals its ledger rows.
CREATE TRIGGER season_xp_born_empty BEFORE INSERT ON user_season_xp
WHEN NEW.xp <> 0 OR NEW.lessons_completed <> 0 BEGIN
 SELECT RAISE(ABORT, 'season_xp_changes_only_through_ledger');
END;

CREATE TRIGGER season_course_xp_born_empty BEFORE INSERT ON user_season_course_xp
WHEN NEW.xp <> 0 OR NEW.lessons_completed <> 0 BEGIN
 SELECT RAISE(ABORT, 'season_xp_changes_only_through_ledger');
END;

CREATE TRIGGER season_xp_guard BEFORE UPDATE ON user_season_xp
WHEN NEW.user_id IS NOT OLD.user_id OR NEW.season_id IS NOT OLD.season_id
 OR NOT EXISTS (
  SELECT 1 FROM (
    SELECT COALESCE(SUM(amount), 0) AS xp, COALESCE(SUM(source = 'lesson'), 0) AS lessons, MAX(created_at) AS reached
    FROM xp_ledger WHERE user_id = NEW.user_id AND season_id = NEW.season_id
  ) l WHERE l.xp = NEW.xp AND l.lessons = NEW.lessons_completed AND l.reached IS NEW.reached_at
 ) BEGIN
 SELECT RAISE(ABORT, 'season_xp_changes_only_through_ledger');
END;

CREATE TRIGGER season_course_xp_guard BEFORE UPDATE ON user_season_course_xp
WHEN NEW.user_id IS NOT OLD.user_id OR NEW.season_id IS NOT OLD.season_id OR NEW.course_id IS NOT OLD.course_id
 OR NOT EXISTS (
  SELECT 1 FROM (
    SELECT COALESCE(SUM(amount), 0) AS xp, COALESCE(SUM(source = 'lesson'), 0) AS lessons, MAX(created_at) AS reached
    FROM xp_ledger WHERE user_id = NEW.user_id AND season_id = NEW.season_id AND course_id = NEW.course_id
  ) l WHERE l.xp = NEW.xp AND l.lessons = NEW.lessons_completed AND l.reached IS NEW.reached_at
 ) BEGIN
 SELECT RAISE(ABORT, 'season_xp_changes_only_through_ledger');
END;

-- The users cascade removes the parent first, so erasure passes these.
CREATE TRIGGER season_xp_no_delete BEFORE DELETE ON user_season_xp
WHEN EXISTS (SELECT 1 FROM users WHERE id = OLD.user_id) BEGIN
 SELECT RAISE(ABORT, 'season_xp_changes_only_through_ledger');
END;

CREATE TRIGGER season_course_xp_no_delete BEFORE DELETE ON user_season_course_xp
WHEN EXISTS (SELECT 1 FROM users WHERE id = OLD.user_id) BEGIN
 SELECT RAISE(ABORT, 'season_xp_changes_only_through_ledger');
END;
