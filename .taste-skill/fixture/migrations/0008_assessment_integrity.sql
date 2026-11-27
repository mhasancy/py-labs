-- P0 / audit §10: historical client-supplied marks are not verified assessments.
CREATE TABLE assessment_question_snapshots (
  curriculum_revision TEXT NOT NULL,
  question_id TEXT NOT NULL,
  question_json TEXT NOT NULL CHECK(json_valid(question_json)),
  PRIMARY KEY(curriculum_revision,question_id)
);
CREATE TABLE issued_assessment_attempts (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  scope TEXT NOT NULL CHECK(scope IN ('lesson','module','final')),
  target_id TEXT NOT NULL,
  curriculum_revision TEXT NOT NULL,
  questions_json TEXT NOT NULL CHECK(json_valid(questions_json)),
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  finalized_at INTEGER,
  CHECK(expires_at > created_at)
);
CREATE INDEX issued_assessment_user_time ON issued_assessment_attempts(user_id, created_at);
CREATE INDEX issued_assessment_expiry ON issued_assessment_attempts(expires_at);
ALTER TABLE quiz_attempts ADD COLUMN verified INTEGER NOT NULL DEFAULT 0 CHECK(verified IN (0,1));
ALTER TABLE quiz_attempts ADD COLUMN issued_attempt_id TEXT REFERENCES issued_assessment_attempts(id) ON DELETE CASCADE;
CREATE UNIQUE INDEX quiz_attempts_issued_unique ON quiz_attempts(issued_attempt_id);
CREATE INDEX quiz_verified_user ON quiz_attempts(user_id, verified, scope, target_id, score);
ALTER TABLE exercise_attempts ADD COLUMN practice_only INTEGER NOT NULL DEFAULT 1 CHECK(practice_only IN (0,1));
ALTER TABLE exercise_attempts ADD COLUMN practice_completed INTEGER NOT NULL DEFAULT 0 CHECK(practice_completed IN (0,1));
ALTER TABLE exercise_attempts ADD COLUMN reported_output TEXT;
-- Do not present old untrusted execution flags as verified mastery.
UPDATE exercise_attempts SET practice_completed = passed, passed = 0;
ALTER TABLE review_items ADD COLUMN question_id TEXT;
ALTER TABLE review_items ADD COLUMN curriculum_revision TEXT;
ALTER TABLE review_items ADD COLUMN revision INTEGER NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX review_stable_question ON review_items(user_id, lesson_id, question_id);

-- The insert, finalization and review queue write form one SQLite/D1 statement.
-- A duplicate request cannot award a second result even across Worker isolates.
CREATE TRIGGER verified_quiz_guard BEFORE INSERT ON quiz_attempts WHEN NEW.verified = 1
BEGIN
 SELECT  CASE  WHEN NEW.score < 0 OR NEW.total < 1 OR NEW.score > NEW.total
   OR NOT EXISTS (SELECT 1 FROM issued_assessment_attempts a
     WHERE a.id = NEW.issued_attempt_id AND a.user_id = NEW.user_id
       AND a.scope = NEW.scope AND a.target_id = NEW.target_id
       AND a.finalized_at IS NULL AND a.expires_at > NEW.created_at
       AND json_array_length(a.questions_json) = NEW.total)
 THEN RAISE(ABORT, 'invalid_verified_attempt')  END ;
 END ;
CREATE TRIGGER verified_quiz_finalize AFTER INSERT ON quiz_attempts WHEN NEW.verified = 1
BEGIN
 UPDATE issued_assessment_attempts SET finalized_at = NEW.created_at
 WHERE id = NEW.issued_attempt_id AND finalized_at IS NULL;
 DELETE FROM review_items WHERE NEW.scope='lesson' AND user_id=NEW.user_id AND lesson_id=NEW.target_id
   AND (question_id IS NULL OR curriculum_revision IS NULL OR curriculum_revision<>(SELECT curriculum_revision FROM issued_assessment_attempts WHERE id=NEW.issued_attempt_id));
 INSERT INTO review_items(user_id,lesson_id,question_index,question_id,curriculum_revision,box,due_at,lapses,reviews,last_result,created_at,updated_at,revision)
 SELECT NEW.user_id, NEW.target_id, CAST(a.key AS INTEGER),
   json_extract(a.value,'$.questionId'),
   (SELECT curriculum_revision FROM issued_assessment_attempts WHERE id = NEW.issued_attempt_id),
   0, NEW.created_at, 0, 0, 0, NEW.created_at, NEW.created_at, 0
 FROM json_each(NEW.answers) a
 WHERE NEW.scope = 'lesson' AND json_extract(a.value,'$.correct') = 0
 ON CONFLICT(user_id,lesson_id,question_index) DO UPDATE SET
   question_id=excluded.question_id,curriculum_revision=excluded.curriculum_revision,
   box=0,due_at=excluded.due_at,updated_at=excluded.updated_at,revision=review_items.revision+1;
 END ;

CREATE TABLE certificate_issuance (
 id TEXT PRIMARY KEY,
 user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 course_id TEXT NOT NULL,
 qualifying_attempt_id INTEGER NOT NULL REFERENCES quiz_attempts(id) ON DELETE CASCADE,
 issued_at INTEGER NOT NULL,
 recipient_name TEXT NOT NULL,
 verification_hash TEXT NOT NULL,
 revoked INTEGER NOT NULL DEFAULT 0 CHECK(revoked IN (0,1)),
 UNIQUE(user_id,course_id)
);
CREATE INDEX certificate_user ON certificate_issuance(user_id);

-- These awards depended on client-supplied scores/booleans. Re-earn against trusted records.
DELETE FROM achievements WHERE code IN ('first-quiz','perfect-quiz','five-perfect','final-exam','reviews-25','xp-500','xp-2000');
