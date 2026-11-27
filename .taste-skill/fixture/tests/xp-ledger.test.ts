/** Audit F016: lesson and quiz XP reach the ledger and daily XP exactly once. */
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
  db.prepare("SELECT xp, other_xp AS otherXp FROM user_learning_stats WHERE user_id = ?").get(id) as { xp: number; otherXp: number };
const ledger = (id: number) =>
  db.prepare("SELECT source, amount FROM user_xp_events WHERE user_id = ? ORDER BY id").all(id) as { source: string; amount: number }[];
const dailyXp = (id: number) =>
  (db.prepare("SELECT xp FROM user_daily_activity WHERE user_id = ? AND day = ?").get(id, DAY) as { xp: number } | undefined)?.xp ?? 0;

function addUser(id: number) {
  db.prepare("INSERT INTO users (id,email,username,name,password_hash,role,active,created_at) VALUES (?,?,?,?,'h','learner',1,?)")
    .run(id, `u${id}@example.invalid`, `u${id}`, "Learner", NOW);
}
function completeLesson(id: number, lessonId: string) {
  db.prepare(`INSERT INTO lesson_progress (user_id, lesson_id, module_id, viewed_at, completed, completed_at)
    VALUES (?, ?, 'basics', ?, 1, ?)`).run(id, lessonId, NOW, NOW);
}
function verifiedQuiz(id: number, xpEarned: number) {
  const issued = `issued-${id}-${xpEarned}`;
  db.prepare(`INSERT INTO issued_assessment_attempts (id, user_id, scope, target_id, curriculum_revision, questions_json, created_at, expires_at)
    VALUES (?, ?, 'lesson', 'first-program', 'r1', '["q1","q2"]', ?, ?)`).run(issued, id, NOW - 1000, NOW + 600_000);
  db.prepare(`INSERT INTO quiz_attempts (user_id, scope, target_id, score, total, created_at, verified, issued_attempt_id, xp_earned)
    VALUES (?, 'lesson', 'first-program', 2, 2, ?, 1, ?, ?)`).run(id, NOW, issued, xpEarned);
}

beforeEach(() => {
  db = new Database(join(mkdtempSync(join(tmpdir(), "pylabs-f016-")), "test.db"));
  applyLocalMigrations(db);
});

describe("XP ledger completeness", () => {
  it("records a lesson's +10 once, without adding it to XP twice", () => {
    addUser(1);
    completeLesson(1, "first-program");
    expect(stats(1).xp).toBe(10);
    expect(ledger(1)).toEqual([{ source: "lesson", amount: 10 }]);
    expect(dailyXp(1)).toBe(10);

    db.prepare("UPDATE lesson_progress SET completed = 0 WHERE user_id = 1").run();
    expect(stats(1).xp).toBe(0);
    expect(ledger(1).map((row) => row.amount)).toEqual([10, -10]);

    // A re-save that leaves completion unchanged records nothing.
    db.prepare("UPDATE lesson_progress SET completed = 0 WHERE user_id = 1").run();
    expect(ledger(1)).toHaveLength(2);
  });

  it("records a quiz receipt once, without adding it to XP twice", () => {
    addUser(2);
    verifiedQuiz(2, 14);
    expect(stats(2).xp).toBe(14);
    expect(ledger(2)).toEqual([{ source: "quiz", amount: 14 }]);
    expect(dailyXp(2)).toBe(14);
  });

  it("keeps other XP as a counter the leaderboard reads directly", () => {
    addUser(3);
    const event = db.prepare("INSERT INTO user_xp_events (user_id, amount, source, created_at) VALUES (3, ?, ?, ?)");
    event.run(5, "one_time", NOW);
    event.run(-20, "name_penalty", NOW);
    event.run(12, "exercise", NOW);
    completeLesson(3, "first-program");
    const sum = (db.prepare("SELECT SUM(amount) AS total FROM user_xp_events WHERE user_id = 3 AND source NOT IN ('quiz','lesson','exercise')").get() as { total: number }).total;
    expect(stats(3).otherXp).toBe(sum);
    expect(stats(3).otherXp).toBe(-15);
  });

  it("erasing an account still works and leaves no ledger rows behind", () => {
    addUser(4);
    completeLesson(4, "first-program");
    verifiedQuiz(4, 6);
    db.prepare("DELETE FROM users WHERE id = 4").run();
    expect(ledger(4)).toEqual([]);
  });
});
