-- 0033_season_close.sql (XP_SEASONS_PLAN.md phase X4: season close)
--
-- After a season ends, the close job (src/jobs/season-close.ts) writes its
-- final standings once and marks the season closed:
--   * seasons: one row per season the job has seen. starts_at and ends_at
--     must match the season id (UTC calendar of 0030 and src/lib/xp/seasons.ts);
--     closed_at is set once, never before the season has ended, and never
--     changed or cleared afterwards. archived_rows records how many archive
--     rows the close wrote (erasure can lower the live count later).
--   * season_archive: final standings of the overall season board.
--   * season_course_archive: final standings of each course board.
--
-- Archives hold ids, rank and XP only, never names: names, leaderboard
-- exclusion and deactivation are read at display time, and account erasure
-- removes a learner's archive rows through the users cascade. Ranks below an
-- erased or excluded learner are not renumbered.
--
-- Rules the schema enforces:
--   * archive rows are written only for a season that has ended and is not yet
--     closed, and each row's XP must equal the learner's season summary (0032);
--   * archive rows never change; they are deleted only before the close (the
--     job clears its own unfinished rows) or by the users cascade;
--   * once a season is closed, no ledger award can land in it, so the archive,
--     the summaries and the ledger keep agreeing. Award times are the request
--     time, and the job waits an hour after the season end before closing, so
--     only a clock more than an hour behind can meet this guard; the award's
--     whole batch then fails instead of changing a closed season.
--
-- The close itself is one atomic batch per season (both archives and closed_at
-- together, or nothing), so a partial archive is never published as final.
-- Rollback: leave installed (older code never reads or writes these tables)
-- and repair forward (see MIGRATION_RUNBOOK.md).

CREATE TABLE seasons (
  season_id TEXT PRIMARY KEY CHECK (
    length(season_id) = 7 AND season_id GLOB '[0-9][0-9][0-9][0-9]-S[1-3]' AND substr(season_id, 1, 4) >= '1970'
  ),
  starts_at INTEGER NOT NULL CHECK (typeof(starts_at) = 'integer' AND starts_at =
    CAST(strftime('%s', substr(season_id, 1, 4) || '-' ||
      CASE substr(season_id, 7, 1) WHEN '1' THEN '01' WHEN '2' THEN '05' ELSE '09' END || '-01') AS INTEGER) * 1000),
  ends_at INTEGER NOT NULL CHECK (typeof(ends_at) = 'integer' AND ends_at =
    CAST(strftime('%s', substr(season_id, 1, 4) || '-' ||
      CASE substr(season_id, 7, 1) WHEN '1' THEN '01' WHEN '2' THEN '05' ELSE '09' END || '-01', '+4 months') AS INTEGER) * 1000),
  closed_at INTEGER CHECK (closed_at IS NULL OR (typeof(closed_at) = 'integer' AND closed_at >= ends_at)),
  archived_rows INTEGER NOT NULL DEFAULT 0 CHECK (typeof(archived_rows) = 'integer' AND archived_rows >= 0),
  CHECK (closed_at IS NOT NULL OR archived_rows = 0)
) WITHOUT ROWID;

CREATE TABLE season_archive (
  season_id TEXT NOT NULL REFERENCES seasons(season_id),
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rank INTEGER NOT NULL CHECK (typeof(rank) = 'integer' AND rank > 0),
  xp INTEGER NOT NULL CHECK (typeof(xp) = 'integer' AND xp > 0),
  PRIMARY KEY (season_id, user_id)
) WITHOUT ROWID;

CREATE TABLE season_course_archive (
  season_id TEXT NOT NULL REFERENCES seasons(season_id),
  course_id TEXT NOT NULL CHECK (length(course_id) BETWEEN 1 AND 100),
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rank INTEGER NOT NULL CHECK (typeof(rank) = 'integer' AND rank > 0),
  xp INTEGER NOT NULL CHECK (typeof(xp) = 'integer' AND xp > 0),
  PRIMARY KEY (season_id, course_id, user_id)
) WITHOUT ROWID;

-- Final standings read in rank order; one learner per rank on each board.
CREATE UNIQUE INDEX season_archive_rank ON season_archive(season_id, rank);
CREATE UNIQUE INDEX season_course_archive_rank ON season_course_archive(season_id, course_id, rank);

-- Calendar rows: a closed season never changes and no season row is deleted.
CREATE TRIGGER seasons_closed_final BEFORE UPDATE ON seasons
WHEN OLD.closed_at IS NOT NULL OR NEW.season_id IS NOT OLD.season_id
  OR NEW.starts_at IS NOT OLD.starts_at OR NEW.ends_at IS NOT OLD.ends_at BEGIN
 SELECT RAISE(ABORT, 'season_closed_is_final');
END;

-- The database clock, not only the job's, must agree that the season ended.
CREATE TRIGGER seasons_close_after_end BEFORE UPDATE OF closed_at ON seasons
WHEN NEW.closed_at IS NOT NULL AND OLD.ends_at > CAST(strftime('%s', 'now') AS INTEGER) * 1000 BEGIN
 SELECT RAISE(ABORT, 'season_not_ended');
END;

CREATE TRIGGER seasons_no_delete BEFORE DELETE ON seasons BEGIN
 SELECT RAISE(ABORT, 'season_closed_is_final');
END;

-- Archive rows come only from the close: an ended, unclosed season, and XP
-- equal to the learner's season summary.
CREATE TRIGGER season_archive_from_close BEFORE INSERT ON season_archive
WHEN NOT EXISTS (
    SELECT 1 FROM seasons WHERE season_id = NEW.season_id AND closed_at IS NULL
      AND ends_at <= CAST(strftime('%s', 'now') AS INTEGER) * 1000)
  OR NOT EXISTS (
    SELECT 1 FROM user_season_xp WHERE user_id = NEW.user_id AND season_id = NEW.season_id AND xp = NEW.xp) BEGIN
 SELECT RAISE(ABORT, 'season_archive_only_from_close');
END;

CREATE TRIGGER season_course_archive_from_close BEFORE INSERT ON season_course_archive
WHEN NOT EXISTS (
    SELECT 1 FROM seasons WHERE season_id = NEW.season_id AND closed_at IS NULL
      AND ends_at <= CAST(strftime('%s', 'now') AS INTEGER) * 1000)
  OR NOT EXISTS (
    SELECT 1 FROM user_season_course_xp WHERE user_id = NEW.user_id AND season_id = NEW.season_id
      AND course_id = NEW.course_id AND xp = NEW.xp) BEGIN
 SELECT RAISE(ABORT, 'season_archive_only_from_close');
END;

CREATE TRIGGER season_archive_no_update BEFORE UPDATE ON season_archive BEGIN
 SELECT RAISE(ABORT, 'season_archive_only_from_close');
END;

CREATE TRIGGER season_course_archive_no_update BEFORE UPDATE ON season_course_archive BEGIN
 SELECT RAISE(ABORT, 'season_archive_only_from_close');
END;

-- The users cascade removes the parent first, so erasure passes these.
CREATE TRIGGER season_archive_no_delete BEFORE DELETE ON season_archive
WHEN EXISTS (SELECT 1 FROM users WHERE id = OLD.user_id)
  AND EXISTS (SELECT 1 FROM seasons WHERE season_id = OLD.season_id AND closed_at IS NOT NULL) BEGIN
 SELECT RAISE(ABORT, 'season_archive_only_from_close');
END;

CREATE TRIGGER season_course_archive_no_delete BEFORE DELETE ON season_course_archive
WHEN EXISTS (SELECT 1 FROM users WHERE id = OLD.user_id)
  AND EXISTS (SELECT 1 FROM seasons WHERE season_id = OLD.season_id AND closed_at IS NOT NULL) BEGIN
 SELECT RAISE(ABORT, 'season_archive_only_from_close');
END;

-- A closed season takes no more awards (see the header). Whatever order the
-- ledger's AFTER INSERT triggers run in, the abort rolls back the statement,
-- the 0032 summary update included.
CREATE TRIGGER xp_ledger_closed_season AFTER INSERT ON xp_ledger
WHEN NEW.season_id IS NOT NULL
  AND EXISTS (SELECT 1 FROM seasons WHERE season_id = NEW.season_id AND closed_at IS NOT NULL) BEGIN
 SELECT RAISE(ABORT, 'season_closed_no_awards');
END;
