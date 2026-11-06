import { readFileSync } from "node:fs";
import Database from "better-sqlite3";
import { describe, expect, it } from "vite-plus/test";
import { migrationFiles } from "../script/migrations";

describe("study timer removal migration", () => {
  it("drops populated timer tables while preserving earned XP, events and progress", () => {
    const db = new Database(":memory:");
    try {
      for (const file of migrationFiles()) {
        if (file >= "0029_") break;
        db.exec(readFileSync(`migrations/${file}`, "utf8"));
      }
      const stamp = Date.now();
      db.prepare(`INSERT INTO users(id,email,username,name,password_hash,role,active,created_at)
        VALUES(1,'learner@example.invalid','learner','Learner','test-hash','learner',1,?)`).run(stamp);
      db.prepare(`INSERT INTO lesson_progress(user_id,lesson_id,module_id,completed,viewed_at)
        VALUES(1,'syntax-comments','m1',1,?)`).run(stamp);
      db.prepare(`INSERT INTO user_timer_records(user_id,timer_key,active_seconds,completed,xp_awarded,completed_at,updated_at)
        VALUES(1,'docs',600,1,15,?,?)`).run(stamp, stamp);
      db.prepare(`INSERT INTO user_lesson_timer_off VALUES(1,'for-loop',?)`).run(stamp);
      const event = db.prepare(`INSERT INTO user_xp_events(user_id,amount,source,target_id,detail,created_at)
        VALUES(1,?,?,?,?,?)`);
      event.run(15, "docs_timer", "docs", "Historical docs award", stamp);
      event.run(5, "lesson_timer", "syntax-comments", "Historical lesson award", stamp);
      db.prepare("UPDATE user_learning_stats SET xp = xp + 20 WHERE user_id=1").run();
      const snapshot = () => ({
        stats: db.prepare("SELECT * FROM user_learning_stats WHERE user_id=1").get(),
        events: db.prepare("SELECT * FROM user_xp_events WHERE user_id=1 ORDER BY id").all(),
        progress: db.prepare("SELECT * FROM lesson_progress WHERE user_id=1").all(),
      });
      const before = snapshot();
      const migration = readFileSync("migrations/0029_drop_study_timers.sql", "utf8");
      db.exec(migration);
      expect(db.prepare("SELECT name FROM sqlite_master WHERE name IN ('user_timer_records','user_lesson_timer_off','timer_records_user_idx')").all()).toEqual([]);
      expect(snapshot()).toEqual(before);
      // Reapplying the idempotent drop cannot alter the surviving records.
      db.exec(migration);
      expect(snapshot()).toEqual(before);
      expect(db.pragma("foreign_key_check")).toEqual([]);
    } finally {
      db.close();
    }
  });
});
