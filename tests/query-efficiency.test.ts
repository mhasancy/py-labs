import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it, expect, beforeAll, vi } from "vitest";
import Database from "better-sqlite3";
import { applyLocalMigrations } from "../script/migrations";

process.env.PYQUEST_DB = join(
  mkdtempSync(join(tmpdir(), "pyquest-efficiency-")),
  "test.db",
);
vi.mock("server-only", () => ({}));

let queries: typeof import("@/lib/queries");
let sqlite: Database.Database;

const learnerA = { id: 101, name: "Alice", email: "alice@example.com" };
const learnerB = { id: 102, name: "Bob", email: "bob@example.com" };
const learnerC = { id: 103, name: "Charlie", email: "charlie@example.com" };

beforeAll(async () => {
  sqlite = new Database(process.env.PYQUEST_DB!);
  applyLocalMigrations(sqlite);

  const now = Date.now();
  const insertUser = sqlite.prepare(
    `INSERT INTO users (id, email, username, name, password_hash, role, active, created_at)
     VALUES (?, ?, ?, ?, 'hash', 'learner', 1, ?)`,
  );

  insertUser.run(learnerA.id, learnerA.email, "alice", learnerA.name, now);
  insertUser.run(learnerB.id, learnerB.email, "bob", learnerB.name, now);
  insertUser.run(learnerC.id, learnerC.email, "charlie", learnerC.name, now);

  // Alice completes 2 lessons
  sqlite
    .prepare(
      `INSERT INTO lesson_progress (user_id, lesson_id, module_id, completed, viewed_at, completed_at)
       VALUES (?, ?, 'm1', 1, ?, ?), (?, ?, 'm1', 1, ?, ?)`,
    )
    .run(learnerA.id, "m1-l1", now, now, learnerA.id, "m1-l2", now, now);

  // Bob completes 1 lesson
  sqlite
    .prepare(
      `INSERT INTO lesson_progress (user_id, lesson_id, module_id, completed, viewed_at, completed_at)
       VALUES (?, ?, 'm1', 1, ?, ?)`,
    )
    .run(learnerB.id, "m1-l1", now, now);

  // Charlie has 0 progress

  queries = await import("@/lib/queries");
});

describe("Query Efficiency and Optimization", () => {
  it("progressSnapshot retrieves isolated user progress without running global leaderboard", async () => {
    const snapshot = await queries.progressSnapshot(learnerA.id);

    expect(snapshot.lessons["m1-l1"]).toBeDefined();
    expect(snapshot.lessons["m1-l1"].completed).toBe(true);
    expect(snapshot.lessons["m1-l2"]).toBeDefined();
    expect(snapshot.lessons["m1-l2"].completed).toBe(true);
    expect(snapshot.xp).toBeGreaterThan(0);
    // rank is decoupled from progressSnapshot to avoid 500-user aggregation on every click
    expect(snapshot.rank).toBeNull();
  });

  it("rankForUser calculates the correct ranking for active learners and null for 0 XP", async () => {
    queries.invalidateLeaderboardCache();

    const rankA = await queries.rankForUser(learnerA.id);
    const rankB = await queries.rankForUser(learnerB.id);
    const rankC = await queries.rankForUser(learnerC.id);

    expect(rankA).toBe(1); // Alice has most XP
    expect(rankB).toBe(2); // Bob has second most XP
    expect(rankC).toBeNull(); // Charlie has 0 XP, unranked
  });

  it("leaderboard results are memoized in-memory to prevent repeated database table scans", async () => {
    queries.invalidateLeaderboardCache();

    const firstCall = await queries.leaderboard(10);
    expect(firstCall.length).toBe(2);

    // Add another lesson for Bob directly in the database
    const now = Date.now();
    sqlite
      .prepare(
        `INSERT INTO lesson_progress (user_id, lesson_id, module_id, completed, viewed_at, completed_at)
         VALUES (?, 'm1-l2', 'm1', 1, ?, ?), (?, 'm1-l3', 'm1', 1, ?, ?)`,
      )
      .run(learnerB.id, now, now, learnerB.id, now, now);

    // Second call within TTL should return cached leaderboard
    const secondCall = await queries.leaderboard(10);
    expect(secondCall).toEqual(firstCall);

    // After invalidation, it reads fresh data from the DB
    queries.invalidateLeaderboardCache();
    const thirdCall = await queries.leaderboard(10);
    expect(thirdCall[0].userId).toBe(learnerB.id); // Bob now has more XP
  });
});
