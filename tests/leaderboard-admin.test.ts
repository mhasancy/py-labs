import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it, expect, beforeAll, vi } from "vite-plus/test";
import Database from "better-sqlite3";
import { applyLocalMigrations } from "../script/migrations";

// Set environment for test DB
process.env.PYLABS_DB = join(
  mkdtempSync(join(tmpdir(), "pylabs-leaderboard-")),
  "test.db",
);
vi.mock("server-only", () => ({}));

const adminUser = { id: 2, name: "Mahadi Hasan", email: "admin@mahadi.net", role: "admin" };
const learnerOne = { id: 5, name: "Snigdho", email: "snigdho@mahadi.net", role: "learner" };
const learnerTwo = { id: 7, name: "Rafayat Rahman", email: "rafayat@mahadi.net", role: "learner" };

vi.mock("@/lib/session", () => ({
  currentUser: vi.fn(async () => adminUser),
  requireAdmin: vi.fn(async () => adminUser),
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

let queries: typeof import("@/lib/queries");
let sqlite: Database.Database;

beforeAll(async () => {
  sqlite = new Database(process.env.PYLABS_DB);
  applyLocalMigrations(sqlite);

  const now = Date.now();
  sqlite
    .prepare(
      `INSERT INTO users (id, email, username, name, password_hash, role, active, created_at)
       VALUES (?, ?, ?, ?, 'hash', ?, 1, ?)`,
    )
    .run(adminUser.id, adminUser.email, "mahadi", adminUser.name, "admin", now);

  sqlite
    .prepare(
      `INSERT INTO users (id, email, username, name, password_hash, role, active, created_at)
       VALUES (?, ?, ?, ?, 'hash', ?, 1, ?)`,
    )
    .run(learnerOne.id, learnerOne.email, "snigdho", learnerOne.name, "learner", now);

  sqlite
    .prepare(
      `INSERT INTO users (id, email, username, name, password_hash, role, active, created_at)
       VALUES (?, ?, ?, ?, 'hash', ?, 1, ?)`,
    )
    .run(learnerTwo.id, learnerTwo.email, "rafayat", learnerTwo.name, "learner", now);

  // Give learnerOne some progress
  sqlite
    .prepare(
      `INSERT INTO lesson_progress (user_id, lesson_id, module_id, completed, viewed_at, completed_at)
       VALUES (?, 'm1-01', 'm1', 1, ?, ?)`,
    )
    .run(learnerOne.id, now, now);

  // Give admin some progress
  sqlite
    .prepare(
      `INSERT INTO lesson_progress (user_id, lesson_id, module_id, completed, viewed_at, completed_at)
       VALUES (?, 'm1-01', 'm1', 1, ?, ?)`,
    )
    .run(adminUser.id, now, now);

  // XP comes only from the ledger (migration 0030), so award the lesson explicitly.
  for (const user of [learnerOne, adminUser]) {
    sqlite
      .prepare(
        `INSERT INTO xp_ledger (user_id, amount, source, target_id, idempotency_key, created_at)
         VALUES (?, 5, 'lesson', 'm1-01', ?, ?)`,
      )
      .run(user.id, `lesson:${user.id}:m1-01`, now);
  }

  queries = await import("@/lib/queries");
});

describe("Leaderboard Admin Exclusion", () => {
  it("completely excludes users with role = 'admin' from the leaderboard", async () => {
    const board = await queries.leaderboard();

    // Verify admin is NOT on the leaderboard
    const adminEntry = board.find((entry) => entry.userId === adminUser.id);
    expect(adminEntry).toBeUndefined();

    const adminByName = board.find((entry) => entry.name === adminUser.name);
    expect(adminByName).toBeUndefined();

    // Verify learners are on the leaderboard
    const learnerEntry = board.find((entry) => entry.userId === learnerOne.id);
    expect(learnerEntry).toBeDefined();
    expect(learnerEntry?.name).toBe("Snigdho");

    // All entries must NOT be admin
    for (const entry of board) {
      expect(entry.userId).not.toBe(adminUser.id);
    }
  });

  it("assigns positions only among eligible learners", async () => {
    const board = await queries.leaderboard();
    expect(board.length).toBeGreaterThan(0);
    expect(board[0].position).toBe(1);
    expect(board[0].userId).toBe(learnerOne.id);
  });

  it("never displays users with 0 XP on the leaderboard even if included", async () => {
    // learnerTwo has 0 XP
    const board = await queries.leaderboard();
    const learnerTwoEntry = board.find((entry) => entry.userId === learnerTwo.id);
    expect(learnerTwoEntry).toBeUndefined();

    // Even if explicitly toggled ON, 0 XP users are excluded
    await queries.setLeaderboardOverride(learnerTwo.id, 1);
    const boardAfterOverride = await queries.leaderboard();
    expect(boardAfterOverride.find((entry) => entry.userId === learnerTwo.id)).toBeUndefined();
  });

  it("allows admin to toggle himself into the leaderboard if he has XP > 0", async () => {
    // Admin initially excluded
    let board = await queries.leaderboard();
    expect(board.find((entry) => entry.userId === adminUser.id)).toBeUndefined();

    // Admin toggles himself in
    await queries.setLeaderboardOverride(adminUser.id, 1);
    board = await queries.leaderboard();
    const adminEntry = board.find((entry) => entry.userId === adminUser.id);
    expect(adminEntry).toBeDefined();
    expect(adminEntry?.name).toBe(adminUser.name);

    // Admin toggles himself back out
    await queries.setLeaderboardOverride(adminUser.id, 0);
    board = await queries.leaderboard();
    expect(board.find((entry) => entry.userId === adminUser.id)).toBeUndefined();
  });

  it("allows admin to toggle a learner out of the leaderboard", async () => {
    // LearnerOne initially included
    let board = await queries.leaderboard();
    expect(board.find((entry) => entry.userId === learnerOne.id)).toBeDefined();

    // Toggle learnerOne out
    await queries.setLeaderboardOverride(learnerOne.id, 0);
    board = await queries.leaderboard();
    expect(board.find((entry) => entry.userId === learnerOne.id)).toBeUndefined();

    // Toggle learnerOne back in
    await queries.setLeaderboardOverride(learnerOne.id, 1);
    board = await queries.leaderboard();
    expect(board.find((entry) => entry.userId === learnerOne.id)).toBeDefined();
  });
});
