-- Audit sections 2, 7 and 11. Expand-only summaries; original migrations immutable.
-- user_learning_stats remains the single authority for XP and verified mastery.
-- Exercise counters below represent practice, never trusted execution or XP.
CREATE TABLE learning_exercise_summary (
 user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 lesson_id TEXT NOT NULL,
 attempts INTEGER NOT NULL CHECK(attempts>0),
 completions INTEGER NOT NULL CHECK(completions>=0 AND completions<=attempts),
 PRIMARY KEY(user_id,lesson_id)
);
INSERT INTO learning_exercise_summary SELECT user_id,lesson_id,COUNT(*),SUM(practice_completed)
 FROM exercise_attempts GROUP BY user_id,lesson_id;
CREATE TABLE user_practice_totals (
 user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 completed_exercises INTEGER NOT NULL DEFAULT 0 CHECK(completed_exercises>=0)
);
INSERT INTO user_practice_totals SELECT u.id,COUNT(e.lesson_id) FROM users u
 LEFT JOIN learning_exercise_summary e ON e.user_id=u.id AND e.completions>0 GROUP BY u.id;
CREATE TRIGGER summary_user_insert AFTER INSERT ON users BEGIN
 INSERT INTO user_practice_totals(user_id) VALUES(NEW.id);
 END ;
CREATE TRIGGER summary_practice_insert AFTER INSERT ON learning_exercise_summary WHEN NEW.completions>0 BEGIN
 UPDATE user_practice_totals SET completed_exercises=completed_exercises+1 WHERE user_id=NEW.user_id;
 END ;
CREATE TRIGGER summary_practice_update AFTER UPDATE OF completions ON learning_exercise_summary BEGIN
 UPDATE user_practice_totals SET completed_exercises=completed_exercises+(NEW.completions>0)-(OLD.completions>0) WHERE user_id=NEW.user_id;
 END ;
CREATE TRIGGER summary_practice_delete AFTER DELETE ON learning_exercise_summary WHEN OLD.completions>0 BEGIN
 UPDATE user_practice_totals SET completed_exercises=completed_exercises-1 WHERE user_id=OLD.user_id;
 END ;
CREATE TRIGGER summary_exercise_insert AFTER INSERT ON exercise_attempts BEGIN
 INSERT INTO learning_exercise_summary VALUES(NEW.user_id,NEW.lesson_id,1,NEW.practice_completed)
 ON CONFLICT(user_id,lesson_id) DO UPDATE SET attempts=attempts+1,completions=completions+excluded.completions;
 END ;
CREATE TRIGGER summary_exercise_delete AFTER DELETE ON exercise_attempts BEGIN
 DELETE FROM learning_exercise_summary WHERE user_id=OLD.user_id AND lesson_id=OLD.lesson_id AND attempts=1;
 UPDATE learning_exercise_summary SET attempts=attempts-1,completions=completions-OLD.practice_completed
 WHERE user_id=OLD.user_id AND lesson_id=OLD.lesson_id;
 END ;
-- Practice records, like issued assessments, are immutable; erase by deletion.
CREATE TRIGGER summary_exercise_immutable BEFORE UPDATE ON exercise_attempts BEGIN
 SELECT RAISE(ABORT,'practice_attempt_is_immutable');
 END ;
CREATE TABLE user_daily_activity (
 user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 day TEXT NOT NULL CHECK(length(day)=10),
 lesson_views INTEGER NOT NULL DEFAULT 0,
 lessons INTEGER NOT NULL DEFAULT 0,
 exercises INTEGER NOT NULL DEFAULT 0,
 practice_completions INTEGER NOT NULL DEFAULT 0,
 quizzes INTEGER NOT NULL DEFAULT 0,
 xp INTEGER NOT NULL DEFAULT 0,
 new_users INTEGER NOT NULL DEFAULT 0,
 files INTEGER NOT NULL DEFAULT 0,
 PRIMARY KEY(user_id,day)
);
CREATE INDEX daily_activity_day_user ON user_daily_activity(day,user_id);
-- Separate backfill statements also respect native D1 compound-SELECT limits.
INSERT INTO user_daily_activity(user_id,day,lesson_views)
 SELECT user_id,date(viewed_at/1000,'unixepoch'),COUNT(*) FROM lesson_progress WHERE viewed_at IS NOT NULL GROUP BY user_id,date(viewed_at/1000,'unixepoch')
 ON CONFLICT(user_id,day) DO UPDATE SET lesson_views=lesson_views+excluded.lesson_views;
INSERT INTO user_daily_activity(user_id,day,lessons)
 SELECT user_id,date(completed_at/1000,'unixepoch'),COUNT(*) FROM lesson_progress WHERE completed=1 AND completed_at IS NOT NULL GROUP BY user_id,date(completed_at/1000,'unixepoch')
 ON CONFLICT(user_id,day) DO UPDATE SET lessons=lessons+excluded.lessons;
INSERT INTO user_daily_activity(user_id,day,exercises,practice_completions)
 SELECT user_id,date(created_at/1000,'unixepoch'),COUNT(*),SUM(practice_completed) FROM exercise_attempts WHERE created_at IS NOT NULL GROUP BY user_id,date(created_at/1000,'unixepoch')
 ON CONFLICT(user_id,day) DO UPDATE SET exercises=exercises+excluded.exercises,practice_completions=practice_completions+excluded.practice_completions;
INSERT INTO user_daily_activity(user_id,day,quizzes)
 SELECT user_id,date(created_at/1000,'unixepoch'),COUNT(*) FROM quiz_attempts WHERE verified=1 GROUP BY user_id,date(created_at/1000,'unixepoch')
 ON CONFLICT(user_id,day) DO UPDATE SET quizzes=quizzes+excluded.quizzes;
INSERT INTO user_daily_activity(user_id,day,new_users)
 SELECT id,date(created_at/1000,'unixepoch'),1 FROM users WHERE created_at IS NOT NULL
 ON CONFLICT(user_id,day) DO UPDATE SET new_users=new_users+excluded.new_users;
INSERT INTO user_daily_activity(user_id,day,files)
 SELECT user_id,date(created_at/1000,'unixepoch'),COUNT(*) FROM files WHERE created_at IS NOT NULL GROUP BY user_id,date(created_at/1000,'unixepoch')
 ON CONFLICT(user_id,day) DO UPDATE SET files=files+excluded.files;
-- Historical best-score XP lacks an award-time ledger. It is deliberately NOT
-- assigned to invented dates. Daily XP begins when this migration is applied.
CREATE VIEW user_learning_totals AS
 SELECT s.user_id,s.xp total_xp,s.lessons_completed completed_lessons,
 COALESCE(p.completed_exercises,0) completed_exercises,s.quizzes_taken completed_quizzes
 FROM user_learning_stats s LEFT JOIN user_practice_totals p ON p.user_id=s.user_id;
CREATE TABLE daily_activity_stats (
 date TEXT PRIMARY KEY,
 active_users INTEGER NOT NULL,
 new_users INTEGER NOT NULL,
 completions INTEGER NOT NULL,
 total_xp INTEGER NOT NULL,
 files INTEGER NOT NULL,
 lessons INTEGER NOT NULL,
 quizzes INTEGER NOT NULL,
 exercises INTEGER NOT NULL,
 updated_at INTEGER NOT NULL
);
CREATE TABLE leaderboard_cache (
 rank INTEGER PRIMARY KEY CHECK(rank BETWEEN 1 AND 1000),
 user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
 total_xp INTEGER NOT NULL,
 updated_at INTEGER NOT NULL
);
CREATE TABLE summary_job_leases (
 name TEXT PRIMARY KEY,
 holder TEXT NOT NULL,
 expires_at INTEGER NOT NULL,
 completed_at INTEGER
);
CREATE TRIGGER summary_day_user AFTER INSERT ON users BEGIN
 INSERT INTO user_daily_activity(user_id,day,new_users)
 VALUES(NEW.id,date(NEW.created_at/1000,'unixepoch'),1)
 ON CONFLICT(user_id,day) DO UPDATE SET new_users=new_users+excluded.new_users;
 END ;
CREATE TRIGGER summary_day_lesson_insert AFTER INSERT ON lesson_progress BEGIN
 INSERT INTO user_daily_activity(user_id,day,lesson_views)
 VALUES(NEW.user_id,date(NEW.viewed_at/1000,'unixepoch'),1)
 ON CONFLICT(user_id,day) DO UPDATE SET lesson_views=lesson_views+excluded.lesson_views;
 END ;
CREATE TRIGGER summary_day_lesson_view AFTER UPDATE OF viewed_at ON lesson_progress WHEN NEW.viewed_at>OLD.viewed_at BEGIN
 INSERT INTO user_daily_activity(user_id,day,lesson_views)
 VALUES(NEW.user_id,date(NEW.viewed_at/1000,'unixepoch'),1)
 ON CONFLICT(user_id,day) DO UPDATE SET lesson_views=lesson_views+excluded.lesson_views;
 END ;
CREATE TRIGGER summary_day_completion_insert AFTER INSERT ON lesson_progress WHEN NEW.completed=1 AND NEW.completed_at IS NOT NULL BEGIN
 INSERT INTO user_daily_activity(user_id,day,lessons)
 VALUES(NEW.user_id,date(NEW.completed_at/1000,'unixepoch'),1)
 ON CONFLICT(user_id,day) DO UPDATE SET lessons=lessons+excluded.lessons;
 END ;
CREATE TRIGGER summary_day_completion_update AFTER UPDATE OF completed ON lesson_progress WHEN OLD.completed=0 AND NEW.completed=1 AND NEW.completed_at IS NOT NULL BEGIN
 INSERT INTO user_daily_activity(user_id,day,lessons)
 VALUES(NEW.user_id,date(NEW.completed_at/1000,'unixepoch'),1)
 ON CONFLICT(user_id,day) DO UPDATE SET lessons=lessons+excluded.lessons;
 END ;
CREATE TRIGGER summary_day_exercise AFTER INSERT ON exercise_attempts BEGIN
 INSERT INTO user_daily_activity(user_id,day,exercises,practice_completions)
 VALUES(NEW.user_id,date(NEW.created_at/1000,'unixepoch'),1,NEW.practice_completed)
 ON CONFLICT(user_id,day) DO UPDATE SET exercises=exercises+excluded.exercises,practice_completions=practice_completions+excluded.practice_completions;
 END ;
CREATE TRIGGER summary_day_quiz AFTER INSERT ON quiz_attempts WHEN NEW.verified=1 BEGIN
 INSERT INTO user_daily_activity(user_id,day,quizzes)
 VALUES(NEW.user_id,date(NEW.created_at/1000,'unixepoch'),1)
 ON CONFLICT(user_id,day) DO UPDATE SET quizzes=quizzes+excluded.quizzes;
 END ;
CREATE TRIGGER summary_day_file AFTER INSERT ON files BEGIN
 INSERT INTO user_daily_activity(user_id,day,files)
 VALUES(NEW.user_id,date(NEW.created_at/1000,'unixepoch'),1)
 ON CONFLICT(user_id,day) DO UPDATE SET files=files+excluded.files;
 END ;
CREATE TRIGGER summary_day_xp AFTER UPDATE OF lessons_completed,quiz_points,perfect_quizzes ON user_learning_stats WHEN NEW.xp<>OLD.xp AND EXISTS(SELECT 1 FROM users WHERE id=NEW.user_id) BEGIN
 INSERT INTO user_daily_activity(user_id,day,xp)
 VALUES(NEW.user_id,date((CAST(strftime('%s','now') AS INTEGER)*1000)/1000,'unixepoch'),NEW.xp-OLD.xp)
 ON CONFLICT(user_id,day) DO UPDATE SET xp=xp+excluded.xp;
 END ;
CREATE TRIGGER summary_leaderboard_visibility AFTER UPDATE OF active,included ON user_learning_stats WHEN NEW.eligible=0 BEGIN
 DELETE FROM leaderboard_cache WHERE user_id=NEW.user_id;
 END ;
-- Constant-cardinality curriculum summaries replace admin attempt-history GROUP BY.
CREATE TABLE learning_target_analytics (
 kind TEXT NOT NULL CHECK(kind IN ('lesson','exercise','quiz')),
 scope TEXT NOT NULL,
 target_id TEXT NOT NULL,
 attempts INTEGER NOT NULL DEFAULT 0,
 completions INTEGER NOT NULL DEFAULT 0,
 percentage_sum REAL NOT NULL DEFAULT 0,
 PRIMARY KEY(kind,scope,target_id)
);
INSERT INTO learning_target_analytics
 SELECT 'lesson','',lesson_id,COUNT(*),SUM(completed),0 FROM lesson_progress GROUP BY lesson_id;
INSERT INTO learning_target_analytics
 SELECT 'exercise','',lesson_id,COUNT(*),SUM(practice_completed),0 FROM exercise_attempts GROUP BY lesson_id;
INSERT INTO learning_target_analytics
 SELECT 'quiz',scope,target_id,COUNT(*),SUM(score=total),SUM(score*100.0/total)
 FROM quiz_attempts WHERE verified=1 GROUP BY scope,target_id;
CREATE TRIGGER summary_target_lesson_insert AFTER INSERT ON lesson_progress BEGIN
 INSERT INTO learning_target_analytics VALUES('lesson','',NEW.lesson_id,1,NEW.completed,0)
 ON CONFLICT(kind,scope,target_id) DO UPDATE SET attempts=attempts+1,completions=completions+excluded.completions;
 END ;
CREATE TRIGGER summary_target_lesson_update AFTER UPDATE OF completed ON lesson_progress BEGIN
 UPDATE learning_target_analytics SET completions=completions+NEW.completed-OLD.completed
 WHERE kind='lesson' AND scope='' AND target_id=NEW.lesson_id;
 END ;
CREATE TRIGGER summary_target_lesson_delete AFTER DELETE ON lesson_progress BEGIN
 UPDATE learning_target_analytics SET attempts=attempts-1,completions=completions-OLD.completed
 WHERE kind='lesson' AND scope='' AND target_id=OLD.lesson_id;
 END ;
CREATE TRIGGER summary_target_exercise_insert AFTER INSERT ON exercise_attempts BEGIN
 INSERT INTO learning_target_analytics VALUES('exercise','',NEW.lesson_id,1,NEW.practice_completed,0)
 ON CONFLICT(kind,scope,target_id) DO UPDATE SET attempts=attempts+1,completions=completions+excluded.completions;
 END ;
CREATE TRIGGER summary_target_exercise_delete AFTER DELETE ON exercise_attempts BEGIN
 UPDATE learning_target_analytics SET attempts=attempts-1,completions=completions-OLD.practice_completed
 WHERE kind='exercise' AND scope='' AND target_id=OLD.lesson_id;
 END ;
CREATE TRIGGER summary_target_quiz_insert AFTER INSERT ON quiz_attempts WHEN NEW.verified=1 BEGIN
 INSERT INTO learning_target_analytics VALUES('quiz',NEW.scope,NEW.target_id,1,NEW.score=NEW.total,NEW.score*100.0/NEW.total)
 ON CONFLICT(kind,scope,target_id) DO UPDATE SET attempts=attempts+1,completions=completions+excluded.completions,
 percentage_sum=percentage_sum+excluded.percentage_sum;
 END ;
CREATE TRIGGER summary_target_quiz_delete AFTER DELETE ON quiz_attempts WHEN OLD.verified=1 BEGIN
 UPDATE learning_target_analytics SET attempts=attempts-1,completions=completions-(OLD.score=OLD.total),
 percentage_sum=percentage_sum-OLD.score*100.0/OLD.total
 WHERE kind='quiz' AND scope=OLD.scope AND target_id=OLD.target_id;
 END ;
