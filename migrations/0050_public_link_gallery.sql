-- 0050_public_link_gallery.sql (plan T12, owner answer Q5, 2026-12-14)
--
-- Existing migrations are immutable; apply after 0049. Expand only: older code
-- ignores the new columns.
--
-- A learner may ask for one of their public links (0042) to appear in the
-- "Made by learners" gallery on the Playground. Nothing is listed until the
-- exact administrator approves it. gallery_state is NULL (never asked),
-- 'requested', 'approved' or 'rejected'. gallery_title is the learner's short
-- title; the gallery shows no names or usernames.
--
-- gallery_file_version holds the files.version the administrator approved. The
-- gallery lists a link only while the file is still at that version, so an
-- edit after approval takes the program out of the gallery until it is
-- approved again. Turning the link off (revoked_at) removes it at once, and
-- rows still leave with the file or the learner (ON DELETE CASCADE from 0042).
ALTER TABLE public_code_links ADD COLUMN gallery_state TEXT CHECK (gallery_state IS NULL OR gallery_state IN ('requested', 'approved', 'rejected'));
ALTER TABLE public_code_links ADD COLUMN gallery_title TEXT CHECK (gallery_title IS NULL OR length(gallery_title) BETWEEN 1 AND 80);
ALTER TABLE public_code_links ADD COLUMN gallery_at INTEGER;
ALTER TABLE public_code_links ADD COLUMN gallery_file_version INTEGER;
CREATE INDEX IF NOT EXISTS public_code_links_gallery ON public_code_links(gallery_state, gallery_at) WHERE revoked_at IS NULL;
