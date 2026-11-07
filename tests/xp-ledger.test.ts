/** Migration 0030: the xp_ledger is the only XP writer; one positive row applies once to lifetime, daily and season XP. */
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { beforeEach, describe, expect, it } from "vite-plus/test";
import { applyLocalMigrations } from "../script/migrations";

let db: Database.Database;
const NOW = Date.UTC(2026, 8, 24, 12);
const DAY = "2026-09-24";

const stats = (id: number) =>
  db.prepare("SELECT xp FROM user_learning_stats WHERE user_id = ?").get(id) as { xp: number };
const dailyXp = (id: number) =>
  (db.prepare("SELECT xp FROM user_daily_activity WHERE user_id = ? AND day = ?").get(id, DAY) as { xp: number } | undefined)?.xp ?? 0;
const season = (id: number, course: string) =>
  db.prepare("SELECT xp, lessons_completed AS lessons FROM user_season_course_xp WHERE user_id = ? AND season_id = '2026-S0' AND course_id = ?")
    .get(id, course) as { xp: number; lessons: number } | undefined;

function addUser(id: number) {
  db.prepare("INSERT INTO users (id,email,username,name,password_hash,role,active,created_at) VALUES (?,?,?,?,'h','learner',1,?)")
    .run(id, `u${id}@example.invalid`, `u${id}`, "Learner", NOW);
}
function award(id: number, amount: number, key: string, source = "lesson", course: string | null = "python") {
  return db.prepare(
    `INSERT INTO xp_ledger (user_id, amount, source, target_id, course_id, season_id, idempotency_key, created_at)
     VALUES (?, ?, ?, 'x', ?, ?, ?, ?)`,
  ).run(id, amount, source, course, course ? "2026-S0" : null, key, NOW);
}

beforeEach(() => {
  db = new Database(join(mkdtempSync(join(tmpdir(), "pylabs-xp-ledger-")), "test.db"));
  applyLocalMigrations(db);
});

describe("XP ledger", () => {
  it("applies one award to lifetime, daily and course plus overall season XP", () => {
    addUser(1);
    award(1, 5, "lesson:1:a");
    expect(stats(1).xp).toBe(5);
    expect(dailyXp(1)).toBe(5);
    expect(season(1, "python")).toEqual({ xp: 5, lessons: 1 });
    expect(season(1, "*")).toEqual({ xp: 5, lessons: 1 });
  });

  it("refuses a replayed idempotency key, so a double submit never pays twice", () => {
    addUser(2);
    award(2, 5, "lesson:2:a");
    expect(() => award(2, 5, "lesson:2:a")).toThrow(/UNIQUE/);
    expect(stats(2).xp).toBe(5);
  });

  it("refuses zero or negative amounts", () => {
    addUser(3);
    expect(() => award(3, 0, "k0")).toThrow(/CHECK/);
    expect(() => award(3, -5, "k1")).toThrow(/CHECK/);
    expect(stats(3).xp).toBe(0);
  });

  it("keeps quiz XP off the lesson counter and adds it to season totals", () => {
    addUser(4);
    award(4, 5, "lesson:4:a");
    award(4, 12, "quiz:4:a", "quiz_score");
    expect(season(4, "python")).toEqual({ xp: 17, lessons: 1 });
    expect(stats(4).xp).toBe(17);
  });

  it("awards outside any season only change lifetime and daily XP", () => {
    addUser(5);
    award(5, 7, "k", "legacy", null);
    expect(stats(5).xp).toBe(7);
    expect(season(5, "*")).toBeUndefined();
  });

  it("does not take XP back when progress is removed", () => {
    addUser(6);
    db.prepare("INSERT INTO lesson_progress (user_id, lesson_id, module_id, viewed_at, completed, completed_at) VALUES (6,'first-program','basics',?,1,?)").run(NOW, NOW);
    award(6, 5, "lesson:6:first-program");
    db.prepare("UPDATE lesson_progress SET completed = 0 WHERE user_id = 6").run();
    db.prepare("DELETE FROM lesson_progress WHERE user_id = 6").run();
    expect(stats(6).xp).toBe(5);
  });

  it("erasing an account removes its ledger and season rows", () => {
    addUser(7);
    award(7, 5, "lesson:7:a");
    db.prepare("DELETE FROM users WHERE id = 7").run();
    expect(db.prepare("SELECT COUNT(*) AS n FROM xp_ledger WHERE user_id = 7").get()).toEqual({ n: 0 });
    expect(season(7, "*")).toBeUndefined();
  });
});
