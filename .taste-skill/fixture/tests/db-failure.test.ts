import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, beforeAll, afterEach, vi } from "vite-plus/test";
import Database from "better-sqlite3";
import { applyLocalMigrations } from "../script/migrations";

vi.mock("server-only", () => ({}));

const testUser = { id: 101, name: "Learner One", email: "learner1@mahadi.net", role: "learner" };
vi.mock("@/lib/session", () => ({
  currentUser: vi.fn(async () => testUser),
}));
vi.mock("@/lib/rate-limit", () => ({
  enforceRateLimit: vi.fn(async () => true),
}));
vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

const goodDb = join(mkdtempSync(join(tmpdir(), "pylabs-db-failure-")), "test.db");

beforeAll(() => {
  const sqlite = new Database(goodDb);
  applyLocalMigrations(sqlite);
  sqlite
    .prepare(
      `INSERT INTO users (id, email, username, name, password_hash, role, active, created_at)
       VALUES (?, ?, ?, ?, 'hash', ?, 1, ?)`,
    )
    .run(testUser.id, testUser.email, "learner1", testUser.name, "learner", Date.now());
  sqlite.close();
  process.env.PYLABS_DB = goodDb;
});

afterEach(() => {
  process.env.PYLABS_DB = goodDb;
  vi.unstubAllEnvs();
});

describe("database failure behavior", () => {
  it("rejects instead of returning fabricated empty data when the database is gone", async () => {
    // Point at a directory, not a database file: opening it throws.
    process.env.PYLABS_DB = join(mkdtempSync(join(tmpdir(), "pylabs-db-notadb-")));
    const analytics = await import("@/db/queries/analytics");
    await expect(analytics.leaderboard()).rejects.toThrow();
    const learn = await import("@/app/actions/learn");
    await expect(learn.touchLesson("what-is-python", true)).rejects.toThrow();
  });

  it("fails closed in production without the local-database flag", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ALLOW_LOCAL_DATABASE", "false");
    // No D1 binding is present in this process; the driver must refuse the
    // local fallback rather than silently opening SQLite.
    const client = await import("@/db/client");
    await expect(client.getDb()).rejects.toThrow(/refusing local database fallback|D1 binding/);
  });
});
