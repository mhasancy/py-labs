-- 0042_public_code_links.sql (improvement guide WI-19 step 2: public read-only code links)
--
-- Existing migrations are immutable; apply after 0041 (0041_ai_hints.sql is on
-- its own branch; the numbers do not depend on each other). Expand only: older
-- code ignores the table.
--
-- A learner may publish one of their own Python files at /p/<id>, read-only,
-- for anyone with the link. The link exists only after the learner presses
-- "Make a public link"; it is unlisted (the id is 22 random URL-safe
-- characters from crypto.getRandomValues), served with noindex, and the owner
-- or an administrator can turn it off at any time (revoked_at). The page reads
-- the file as it is now, so the owner's edits show and a file that is
-- quarantined, too large or no longer Python stops being shown.
--
-- One active link per file, at most 20 active links per learner (enforced by
-- the conditional insert in src/db/queries/files.ts). Rows leave with the file
-- or the learner (ON DELETE CASCADE), so erasure removes every link.
CREATE TABLE IF NOT EXISTS public_code_links (
  id TEXT PRIMARY KEY CHECK (length(id) >= 16),
  file_id INTEGER NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  revoked_at INTEGER
);

CREATE UNIQUE INDEX IF NOT EXISTS public_code_links_file_active
  ON public_code_links(file_id) WHERE revoked_at IS NULL;
CREATE INDEX IF NOT EXISTS public_code_links_user_active
  ON public_code_links(user_id) WHERE revoked_at IS NULL;
