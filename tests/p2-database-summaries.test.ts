import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { afterAll, beforeAll, describe, expect, it, vi } from "vite-plus/test";
import { applyLocalMigrations } from "../script/migrations";

vi.mock("server-only", () => ({}));
const directory = mkdtempSync(join(tmpdir(), "pylabs-p2-summary-"));
process.env.PYLABS_DB = join(directory, "test.db");
let sqlite: Database.Database;
let client: typeof import("@/db/client");
let queries: typeof import("@/db/summary-queries");
let jobs: typeof import("@/jobs/update-summaries");
const day = "2026-09-07";
const stamp = Date.parse(`${day}T12:00:00Z`);

beforeAll(async () => {
  sqlite = new Database(process.env.PYLABS_DB);
  applyLocalMigrations(sqlite);
  client = await import("@/db/client");
  queries = await import("@/db/summary-queries");
  jobs = await import("@/jobs/update-summaries");
  sqlite.prepare("INSERT INTO users(id,email,username,name,password_hash,created_at) VALUES(1,'summary@example.invalid','summary','Summary','',?)").run(stamp);
});
afterAll(() => { client.closeLocalDb(); sqlite.close(); rmSync(directory, { recursive: true, force: true }); });

function lesson(userId: number, name: string, time: number, complete = 1) {
  sqlite.prepare("INSERT INTO lesson_progress(user_id,lesson_id,module_id,completed,viewed_at,completed_at) VALUES(?,?,'basics',?,?,?)").run(userId, name, complete, time, complete ? time : null);
}
function practice(userId: number, complete: number) {
  return sqlite.prepare("INSERT INTO exercise_attempts(user_id,lesson_id,passed,practice_completed,created_at) VALUES(?,'what-is-python',0,?,?)").run(userId, complete, stamp);
}

describe("P2 transactional learning summaries", () => {
  it("uses canonical XP and idempotent practice counters without trusting old quiz scores", async () => {
    lesson(1, "what-is-python", stamp);
    sqlite.prepare("INSERT INTO xp_ledger(user_id,amount,source,target_id,idempotency_key,created_at) VALUES(1,5,'lesson','what-is-python','lesson:1:what-is-python',?)").run(stamp);
    practice(1, 0); const completed = practice(1, 1); practice(1, 1);
    sqlite.prepare("INSERT INTO quiz_attempts(user_id,scope,target_id,score,total,created_at) VALUES(1,'final','old-forgery',999,1,?)").run(stamp);
    expect(await jobs.incrementUserTotals(1)).toEqual({ totalXp: 5, completedLessons: 1, completedExercises: 1, completedQuizzes: 0 });
    expect(await queries.getPracticeProgress(1)).toEqual([{ lessonId: "what-is-python", passed: 1, attempts: 3 }]);
    sqlite.prepare("DELETE FROM exercise_attempts WHERE id=?").run(completed.lastInsertRowid);
    expect(await queries.getPracticeProgress(1)).toEqual([{ lessonId: "what-is-python", passed: 1, attempts: 2 }]);
    expect(await queries.getUserLearningTotals(999)).toEqual({ totalXp: 0, completedLessons: 0, completedExercises: 0, completedQuizzes: 0 });
    expect(() => sqlite.prepare("UPDATE exercise_attempts SET practice_completed=0").run()).toThrow("practice_attempt_is_immutable");
  });
  it("keeps daily events distinct from current state and walks only consecutive UTC days", async () => {
    lesson(1, "yesterday", stamp - 86_400_000, 0);
    lesson(1, "three-days-ago", stamp - 3 * 86_400_000, 0);
    expect(await queries.getCurrentStreak(1, stamp)).toBe(2);
    expect(await queries.getCurrentStreak(1, stamp + 86_400_000)).toBe(2);
    expect(await queries.getCurrentStreak(1, stamp + 2 * 86_400_000)).toBe(0);
    expect(await queries.getCurrentStreak(999, stamp)).toBe(0);
    expect(await queries.getDailyGoalCount(1, stamp)).toBe(3);
    expect(await queries.getDailyGoalCount(999, stamp)).toBe(0);
    expect(await queries.getActivityDayCounts(1, 1, stamp)).toEqual([{ day, n: 4 }]);
    expect(await queries.getActivityDayCounts(1, 0, stamp)).toEqual([{ day, n: 4 }]);
    expect(await queries.getActivityDayCounts(1, Number.NaN, stamp)).toHaveLength(3);
  });
  it("publishes aggregate snapshots and handles duplicate or invalid jobs", async () => {
    expect(await jobs.computeDailyStats(day)).toEqual({ status: "complete", rows: 1 });
    expect((await queries.getDailyStats(1))[0]).toMatchObject({ date: day, activeUsers: 1, completions: 3, newUsers: 1, lessons: 1, quizzes: 0, exercises: 3 });
    expect(await jobs.computeDailyStats(day)).toEqual({ status: "complete", rows: 1 });
    expect(await queries.getDailyStats(Number.NaN)).toHaveLength(1);
    await expect(jobs.computeDailyStats("2026-02-31")).rejects.toThrow("valid UTC date");
    await expect(jobs.computeDailyStats("nope")).rejects.toThrow("valid UTC date");
    sqlite.prepare("UPDATE summary_job_leases SET holder='other',expires_at=? WHERE name=?").run(Date.now() + 120_000, `daily:${day}`);
    expect(await jobs.computeDailyStats(day)).toEqual({ status: "busy", rows: 0 });
  });
  it("protects publication with a lease and atomically suppresses hidden cached learners", async () => {
    expect((await jobs.rebuildLeaderboardCache()).status).toBe("complete");
    expect((await queries.getLeaderboardSnapshot(Number.NaN))[0]).toMatchObject({ userId: 1, username: "Summary", totalXp: 5 });
    sqlite.prepare("UPDATE users SET name='Renamed' WHERE id=1").run();
    expect((await queries.getLeaderboardSnapshot())[0].username).toBe("Renamed");
    sqlite.prepare("UPDATE summary_job_leases SET holder='other',expires_at=? WHERE name='leaderboard'").run(Date.now() + 120_000);
    expect(await jobs.rebuildLeaderboardCache()).toEqual({ status: "busy", rows: 0 });
    sqlite.prepare("UPDATE users SET active=0 WHERE id=1").run();
    expect(await queries.getLeaderboardSnapshot()).toEqual([]);
    expect(sqlite.prepare("SELECT COUNT(*) n FROM leaderboard_cache").get()).toEqual({ n: 0 });
    sqlite.prepare("UPDATE users SET active=1 WHERE id=1").run();
  });
  it("allows one publisher across simultaneous hourly jobs and releases a failed lease", async () => {
    sqlite.prepare("UPDATE summary_job_leases SET expires_at=0").run();
    const race = await Promise.all(Array.from({ length: 12 }, () => jobs.rebuildLeaderboardCache()));
    expect(race.filter(result => result.status === "complete")).toHaveLength(1);
    expect(race.filter(result => result.status === "busy")).toHaveLength(11);
    const failing = vi.spyOn(client, "rawBatch").mockRejectedValueOnce(new Error("synthetic storage failure"));
    await expect(jobs.computeDailyStats("2026-09-06")).rejects.toThrow("synthetic storage failure");
    expect(sqlite.prepare("SELECT expires_at FROM summary_job_leases WHERE name='daily:2026-09-06'").get()).toEqual({ expires_at: 0 });
    failing.mockRejectedValueOnce(new Error("synthetic snapshot failure"));
    await expect(jobs.rebuildLeaderboardCache()).rejects.toThrow("synthetic snapshot failure");
    failing.mockRestore();
    expect(await queries.getLeaderboardSnapshot(0)).toHaveLength(1);
  });
  it("rejects an oversized day atomically without replacing the last good aggregate", async () => {
    const seed = sqlite.prepare("INSERT INTO users(id,email,name,password_hash,created_at) VALUES(?,?,'Capacity fixture','',?)");
    // Real boundary exercise: 100,001 account/day rows exceed the bounded job.
    sqlite.transaction(() => {
      for (let id = 10_000; id <= 110_000; id++) seed.run(id, `capacity-${id}@example.invalid`, stamp);
    })();
    sqlite.prepare("UPDATE daily_activity_stats SET updated_at=? WHERE date=?").run(stamp, day);
    const prior = await queries.getDailyStats(1);
    expect(await jobs.computeDailyStats(day)).toEqual({ status: "over-limit", rows: 0 });
    expect(await queries.getDailyStats(1)).toEqual(prior);
    const catchup = await jobs.catchUpDailyStats(stamp + 86_400_000);
    expect(catchup.overLimit).toBe(true);
    expect(catchup.days[0]).toEqual({ day, status: "over-limit", rows: 0 });
    sqlite.prepare("DELETE FROM daily_activity_stats WHERE date<>?").run(day);
    sqlite.prepare("DELETE FROM users WHERE id>=10000").run();
  }, 30_000);
  it("uses covering day and practice indexes rather than history GROUP BY", () => {
    const plans = [
      "EXPLAIN QUERY PLAN SELECT day,lessons+exercises+quizzes FROM user_daily_activity WHERE user_id=1 AND day>='2026-08-01' AND day<='2026-09-07' ORDER BY day",
      "EXPLAIN QUERY PLAN SELECT * FROM learning_exercise_summary WHERE user_id=1",
      "EXPLAIN QUERY PLAN SELECT * FROM user_daily_activity WHERE day='2026-09-07' ORDER BY user_id LIMIT 100001",
    ].flatMap(sql => sqlite.prepare(sql).all() as Array<{ detail: string }>);
    expect(plans.every(row => row.detail.includes("INDEX"))).toBe(true);
    expect(plans.some(row => row.detail.includes("TEMP B-TREE"))).toBe(false);
  });
  it("catches up at most two of the last 31 closed days and retries a busy lease", async () => {
    const dayStart = Date.parse(`${day}T00:00:00Z`);
    const completeDay = sqlite.prepare("INSERT OR REPLACE INTO daily_activity_stats VALUES(?,0,0,0,0,0,0,0,0,?)");
    for (let offset = 3; offset <= 31; offset++) completeDay.run(new Date(dayStart - offset * 86_400_000).toISOString().slice(0, 10), stamp);
    sqlite.prepare("INSERT OR REPLACE INTO summary_job_leases VALUES('daily:2026-09-06','busy',?,NULL)").run(Date.now() + 120_000);
    const first = await jobs.catchUpDailyStats(stamp);
    expect(first.days).toEqual([{ day: "2026-09-06", status: "busy", rows: 0 }, { day: "2026-09-05", status: "complete", rows: 1 }]);
    expect(first.remaining).toBe(1);
    expect(first.overLimit).toBe(false);
    sqlite.prepare("UPDATE summary_job_leases SET expires_at=0 WHERE name='daily:2026-09-06'").run();
    expect((await jobs.catchUpDailyStats(stamp)).remaining).toBe(0);
    expect(await jobs.catchUpDailyStats(stamp)).toEqual({ days: [], remaining: 0, overLimit: false });
    await expect(jobs.catchUpDailyStats(Number.NaN)).rejects.toThrow("valid timestamp");
    // A stale within-day publication must be finalized after its UTC end.
    sqlite.prepare("UPDATE daily_activity_stats SET updated_at=? WHERE date='2026-09-06'").run(dayStart - 1);
    expect((await jobs.catchUpDailyStats(stamp)).days.map(row => row.day)).toEqual(["2026-09-06"]);
    // Newest-first work stays bounded even after a long outage; >31 days are operator work.
    sqlite.prepare("DELETE FROM daily_activity_stats WHERE date<>?").run(day);
    const outage = await jobs.catchUpDailyStats(stamp);
    expect(outage.days).toHaveLength(2);
    expect(outage.remaining).toBe(29);
  });
  it("erases account-owned summaries and preserves only anonymous daily aggregates", async () => {
    sqlite.prepare("DELETE FROM users WHERE id=1").run();
    for (const table of ["user_daily_activity", "user_practice_totals", "learning_exercise_summary", "leaderboard_cache"]) {
      expect(sqlite.prepare(`SELECT COUNT(*) n FROM ${table}`).get()).toEqual({ n: 0 });
    }
    expect((await queries.getDailyStats())[0].activeUsers).toBe(1);
    expect(sqlite.prepare("SELECT SUM(attempts) attempts FROM learning_target_analytics").get()).toEqual({ attempts: 0 });
    sqlite.prepare("INSERT INTO summary_job_leases VALUES('daily:2000-01-01','old',0,NULL)").run();
    expect(await jobs.pruneSummaryJobLeases()).toBeGreaterThanOrEqual(1);
    expect(sqlite.prepare("SELECT name FROM summary_job_leases WHERE name='daily:2000-01-01'").get()).toBeUndefined();
    expect(sqlite.prepare("SELECT name FROM summary_job_leases WHERE name='leaderboard'").get()).toEqual({ name: "leaderboard" });
  });
});
