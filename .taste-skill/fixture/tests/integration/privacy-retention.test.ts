import { describe, expect, it, vi } from "vite-plus/test";
import Database from "better-sqlite3";
import { applyLocalMigrations } from "../../script/migrations";
vi.mock("server-only", () => ({}));

describe("feedback durable retention and quotas", () => {
  it("erases account feedback before SET NULL, while anonymous feedback expires through the bounded job", async () => {
    const db = new Database(":memory:"); db.pragma("foreign_keys = ON"); applyLocalMigrations(db);
    const now = Date.now();
    db.prepare("INSERT INTO users (id,email,username,name,password_hash,created_at) VALUES (1,'a@example.test','learner','Learner','hash',?)").run(now);
    const insert = db.prepare("INSERT INTO feedback (user_id,message,created_at) VALUES (?,?,?)");
    insert.run(1, "identifying text and screenshot", now); insert.run(null, "expired anonymous", now - 31 * 86400000); insert.run(null, "recent anonymous", now);
    db.prepare("DELETE FROM users WHERE id=1").run();
    expect(db.prepare("SELECT COUNT(*) AS count FROM feedback WHERE message LIKE 'identifying%'").get()).toEqual({ count: 0 });
    const { purgeExpiredFeedback } = await import("../../src/jobs/privacy-retention");
    const binding = { prepare: (sql: string) => ({ bind: (...values: unknown[]) => ({ run: async () => ({ meta: { changes: db.prepare(sql).run(...values).changes } }) }) }) };
    expect(await purgeExpiredFeedback(binding, now)).toEqual({ deleted: 1 });
    expect(db.prepare("SELECT message FROM feedback").all()).toEqual([{ message: "recent anonymous" }]);
    db.close();
  });
  it("daily storage and attempt charges survive deletion; denied inserts do not overcharge", () => {
    const db = new Database(":memory:"); applyLocalMigrations(db); const now = Date.now();
    const insert = db.prepare("INSERT INTO feedback (message,created_at) VALUES (?,?)");
    const day = Math.floor(now / 86400000);
    insert.run("one", now); db.prepare("DELETE FROM feedback").run();
    expect(db.prepare("SELECT submissions,bytes FROM feedback_daily_budget WHERE day=?").get(day)).toEqual({ submissions: 1, bytes: 3 });
    db.prepare("UPDATE feedback_daily_budget SET submissions=500 WHERE day=?").run(day);
    expect(() => insert.run("denied", now)).toThrow("feedback_daily_budget");
    db.prepare("UPDATE feedback_daily_budget SET submissions=1, bytes=33554430 WHERE day=?").run(day);
    expect(() => insert.run("abc", now)).toThrow("feedback_daily_budget");
    expect(db.prepare("SELECT COUNT(*) AS count FROM feedback").get()).toEqual({ count: 0 });
    db.close();
  });
});

