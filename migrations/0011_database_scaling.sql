-- Audit §6: bounded, transactionally maintained learning aggregates.
-- A one-time migration backfill replaces whole-history request-time sweeps.
CREATE TABLE user_learning_stats (
 user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 name TEXT NOT NULL,
 active INTEGER NOT NULL CHECK(active IN (0,1)),
 included INTEGER NOT NULL CHECK(included IN (0,1)),
 lessons_completed INTEGER NOT NULL DEFAULT 0 CHECK(lessons_completed >= 0),
 exercises_passed INTEGER NOT NULL DEFAULT 0 CHECK(exercises_passed >= 0),
 quiz_points INTEGER NOT NULL DEFAULT 0 CHECK(quiz_points >= 0),
 quizzes_taken INTEGER NOT NULL DEFAULT 0 CHECK(quizzes_taken >= 0),
 answered INTEGER NOT NULL DEFAULT 0 CHECK(answered >= 0),
 perfect_quizzes INTEGER NOT NULL DEFAULT 0 CHECK(perfect_quizzes >= 0),
 xp INTEGER GENERATED ALWAYS AS (lessons_completed * 10 + quiz_points * 5 + perfect_quizzes * 15) STORED,
 eligible INTEGER GENERATED ALWAYS AS (active = 1 AND included = 1) STORED
);
CREATE INDEX learning_rank ON user_learning_stats(eligible, xp DESC, lessons_completed DESC, name COLLATE NOCASE, user_id);
CREATE TABLE learning_quiz_best (
 user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 scope TEXT NOT NULL,
 target_id TEXT NOT NULL,
 best_score INTEGER NOT NULL,
 total INTEGER NOT NULL,
 perfect INTEGER NOT NULL CHECK(perfect IN (0,1)),
 attempts INTEGER NOT NULL,
 PRIMARY KEY(user_id, scope, target_id),
 CHECK(best_score >= 0 AND best_score <= total AND total > 0 AND attempts > 0)
);
INSERT INTO learning_quiz_best(user_id,scope,target_id,best_score,total,perfect,attempts)
 SELECT user_id,scope,target_id,MAX(score),MAX(total),MAX(score=total),COUNT(*)
 FROM quiz_attempts WHERE verified=1 GROUP BY user_id,scope,target_id;
INSERT INTO user_learning_stats(user_id,name,active,included,lessons_completed,quiz_points,quizzes_taken,answered,perfect_quizzes)
 SELECT u.id,u.name,u.active,COALESCE(lo.included, CASE  WHEN u.role='admin' THEN 0 ELSE 1  END ),
  (SELECT COUNT(*) FROM lesson_progress lp WHERE lp.user_id=u.id AND lp.completed=1),
  COALESCE(q.points,0),COALESCE(q.taken,0),COALESCE(q.answered,0),COALESCE(q.perfect,0)
 FROM users u LEFT JOIN leaderboard_overrides lo ON lo.user_id=u.id
 LEFT JOIN (SELECT user_id,SUM(best_score) points,COUNT(*) taken,SUM(total) answered,SUM(perfect) perfect
  FROM learning_quiz_best GROUP BY user_id) q ON q.user_id=u.id;

CREATE TRIGGER learning_user_insert AFTER INSERT ON users BEGIN
 INSERT INTO user_learning_stats(user_id,name,active,included)
 VALUES(NEW.id,NEW.name,NEW.active, CASE  WHEN NEW.role='admin' THEN 0 ELSE 1  END );
 END ;
CREATE TRIGGER learning_user_update AFTER UPDATE OF name,active,role ON users BEGIN
 UPDATE user_learning_stats SET name=NEW.name,active=NEW.active,
 included=COALESCE((SELECT included FROM leaderboard_overrides WHERE user_id=NEW.id), CASE  WHEN NEW.role='admin' THEN 0 ELSE 1  END )
 WHERE user_id=NEW.id;
 END ;
CREATE TRIGGER learning_visibility_insert AFTER INSERT ON leaderboard_overrides BEGIN
 UPDATE user_learning_stats SET included=NEW.included WHERE user_id=NEW.user_id;
 END ;
CREATE TRIGGER learning_visibility_update AFTER UPDATE ON leaderboard_overrides BEGIN
 UPDATE user_learning_stats SET included=NEW.included WHERE user_id=NEW.user_id;
 END ;
CREATE TRIGGER learning_visibility_delete AFTER DELETE ON leaderboard_overrides BEGIN
 UPDATE user_learning_stats SET included= CASE  WHEN (SELECT role FROM users WHERE id=OLD.user_id)='admin' THEN 0 ELSE 1  END 
 WHERE user_id=OLD.user_id;
 END ;
CREATE TRIGGER learning_lesson_insert AFTER INSERT ON lesson_progress WHEN NEW.completed=1 BEGIN
 UPDATE user_learning_stats SET lessons_completed=lessons_completed+1 WHERE user_id=NEW.user_id;
 END ;
CREATE TRIGGER learning_lesson_update AFTER UPDATE OF completed,user_id ON lesson_progress BEGIN
 UPDATE user_learning_stats SET lessons_completed=lessons_completed-OLD.completed WHERE user_id=OLD.user_id;
 UPDATE user_learning_stats SET lessons_completed=lessons_completed+NEW.completed WHERE user_id=NEW.user_id;
 END ;
CREATE TRIGGER learning_lesson_delete AFTER DELETE ON lesson_progress WHEN OLD.completed=1 BEGIN
 UPDATE user_learning_stats SET lessons_completed=lessons_completed-1 WHERE user_id=OLD.user_id;
 END ;
CREATE TRIGGER learning_best_insert AFTER INSERT ON learning_quiz_best BEGIN
 UPDATE user_learning_stats SET quiz_points=quiz_points+NEW.best_score,quizzes_taken=quizzes_taken+1,
 answered=answered+NEW.total,perfect_quizzes=perfect_quizzes+NEW.perfect WHERE user_id=NEW.user_id;
 END ;
CREATE TRIGGER learning_best_update AFTER UPDATE ON learning_quiz_best BEGIN
 UPDATE user_learning_stats SET quiz_points=quiz_points+NEW.best_score-OLD.best_score,
 answered=answered+NEW.total-OLD.total,perfect_quizzes=perfect_quizzes+NEW.perfect-OLD.perfect WHERE user_id=NEW.user_id;
 END ;
CREATE TRIGGER learning_best_delete AFTER DELETE ON learning_quiz_best BEGIN
 UPDATE user_learning_stats SET quiz_points=quiz_points-OLD.best_score,quizzes_taken=quizzes_taken-1,
 answered=answered-OLD.total,perfect_quizzes=perfect_quizzes-OLD.perfect WHERE user_id=OLD.user_id;
 END ;
CREATE TRIGGER learning_quiz_insert AFTER INSERT ON quiz_attempts WHEN NEW.verified=1 BEGIN
 INSERT INTO learning_quiz_best(user_id,scope,target_id,best_score,total,perfect,attempts)
 VALUES(NEW.user_id,NEW.scope,NEW.target_id,NEW.score,NEW.total,NEW.score=NEW.total,1)
 ON CONFLICT(user_id,scope,target_id) DO UPDATE SET
 total= CASE  WHEN excluded.best_score>learning_quiz_best.best_score THEN excluded.total ELSE learning_quiz_best.total  END ,
 best_score=MAX(learning_quiz_best.best_score,excluded.best_score),perfect=MAX(learning_quiz_best.perfect,excluded.perfect),
 attempts=learning_quiz_best.attempts+1;
 END ;
CREATE TRIGGER learning_verified_immutable BEFORE UPDATE ON quiz_attempts WHEN OLD.verified=1 OR NEW.verified=1 BEGIN
 SELECT RAISE(ABORT,'verified_assessment_is_immutable');
 END ;
CREATE TRIGGER learning_quiz_delete AFTER DELETE ON quiz_attempts WHEN OLD.verified=1 BEGIN
 DELETE FROM learning_quiz_best WHERE user_id=OLD.user_id AND scope=OLD.scope AND target_id=OLD.target_id
 AND NOT EXISTS(SELECT 1 FROM quiz_attempts WHERE user_id=OLD.user_id AND scope=OLD.scope AND target_id=OLD.target_id AND verified=1);
 UPDATE learning_quiz_best SET
 (best_score,total)=(SELECT score,total FROM quiz_attempts WHERE user_id=OLD.user_id AND scope=OLD.scope AND target_id=OLD.target_id AND verified=1 ORDER BY score DESC,total DESC LIMIT 1),
 (perfect,attempts)=(SELECT MAX(score=total),COUNT(*) FROM quiz_attempts WHERE user_id=OLD.user_id AND scope=OLD.scope AND target_id=OLD.target_id AND verified=1)
 WHERE user_id=OLD.user_id AND scope=OLD.scope AND target_id=OLD.target_id;
 END ;
CREATE INDEX IF NOT EXISTS activity_user_kind_time ON activity(user_id,kind,created_at DESC);
CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);
CREATE INDEX IF NOT EXISTS quiz_attempts_user_recent ON quiz_attempts(user_id,created_at DESC);
CREATE INDEX IF NOT EXISTS users_admin_recent ON users(last_seen_at DESC,id DESC);
CREATE INDEX IF NOT EXISTS lesson_user_completed ON lesson_progress(user_id,completed);
CREATE INDEX IF NOT EXISTS exercise_user_recent ON exercise_attempts(user_id,created_at DESC);
