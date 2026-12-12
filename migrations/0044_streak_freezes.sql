-- 0044_streak_freezes.sql (WI-23: one streak freeze, earned by learning)
--
-- Existing migrations are immutable; apply after 0043 (0041 to 0043 belong to
-- other open changes; the number only has to be unique and later). Expand
-- only: older code never reads this table.
--
-- A learner earns one freeze each time their run reaches 7, 14, 21 ... days,
-- holding at most 2. A freeze covers one missed day by itself, and the covered
-- day counts toward the streak and its badges. Freezes are never bought and
-- pay no XP. src/lib/streak.ts replays complete UTC days from checked_day on
-- the first streak read of each day, so a learner costs at most one row write
-- a day here, and only once they have been active.
--
-- available: freezes held now (0 to 2).
-- used_dates: JSON array of covered UTC days, oldest first, the last 10 only.
-- checked_day: last complete UTC day already replayed.
-- run_days: run length through checked_day, covered days included.
-- The row goes with the account (ON DELETE CASCADE).
CREATE TABLE IF NOT EXISTS streak_freezes (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  available INTEGER NOT NULL DEFAULT 0 CHECK (available BETWEEN 0 AND 2),
  used_dates TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(used_dates) AND json_type(used_dates) = 'array'),
  checked_day TEXT NOT NULL,
  run_days INTEGER NOT NULL DEFAULT 0 CHECK (run_days >= 0),
  updated_at INTEGER NOT NULL
);
