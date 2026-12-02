-- 0034_season_badge_indexes.sql (XP_SEASONS_PLAN.md phase X5: season badges)
--
-- Index-only addition: no tables, columns, triggers or data change, so older
-- code runs unchanged with or without it. Existing migrations are immutable;
-- apply after 0033.
--
-- Season badges are read from the X4 archives at display time (one learner's
-- final ranks across every closed season). 0033 keys both archives by season
-- first, so a learner-first lookup scanned the whole archive. These indexes
-- make it one seek per learner; the users ON DELETE CASCADE on erasure uses
-- them too instead of scanning every archived season.
CREATE INDEX IF NOT EXISTS season_course_archive_user ON season_course_archive(user_id, season_id, course_id, rank);
CREATE INDEX IF NOT EXISTS season_archive_user ON season_archive(user_id, season_id, rank);
