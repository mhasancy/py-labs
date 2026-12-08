import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { beforeAll, afterAll, describe, expect, it, vi } from "vite-plus/test";
import { applyLocalMigrations } from "../script/migrations";
vi.mock("server-only", () => ({}));

const directory = mkdtempSync(join(tmpdir(), "pylabs-user-session-test-"));
process.env.PYLABS_DB = join(directory, "test.db");

let sqlite: Database.Database;
let queries: typeof import("@/lib/queries");
let xpService: typeof import("@/lib/xp/service");
let userId: number;

beforeAll(async () => {
  sqlite = new Database(process.env.PYLABS_DB);
  applyLocalMigrations(sqlite);
  queries = await import("@/lib/queries");
  xpService = await import("@/lib/xp/service");
  userId = (
    await queries.createUser({
      username: "sessionlearner",
      name: "Session Learner",
      passwordHash: "hash-123",
    })
  ).id;
});

afterAll(async () => {
  (await import("@/db/client")).closeLocalDb();
  sqlite.close();
  rmSync(directory, { recursive: true, force: true });
});

import fs from "node:fs";
import path from "node:path";

describe("User session persistence, progress reset, and bonus XP", () => {
  it("keeps a session through 29 days away and ends it after 30 (D6)", async () => {
    const token = "C".repeat(43);
    await queries.createSession(userId, token);

    // Initial session is valid
    const user = await queries.getSessionUser(token);
    expect(user?.id).toBe(userId);

    // Simulate 29 days away. A session lives 30 days from its last use
    // (SESSION_DAYS); tests/db/queries/users.test.ts covers the sliding expiry.
    sqlite
      .prepare("UPDATE sessions SET last_seen_at = ?, expires_at = ? WHERE user_id = ?")
      .run(Date.now() - 29 * 86_400_000, Date.now() + 86_400_000, userId);

    const userAfterMonth = await queries.getSessionUser(token);
    expect(userAfterMonth?.id).toBe(userId);

    sqlite
      .prepare("UPDATE sessions SET last_seen_at = ?, expires_at = ? WHERE user_id = ?")
      .run(Date.now() - 31 * 86_400_000, Date.now() - 86_400_000, userId);
    expect(await queries.getSessionUser(token)).toBeUndefined();
  });

  it("verifies the site header and lesson page have removed extra FontSizeControl components", () => {
    const navFile = fs.readFileSync(
      path.resolve(__dirname, "../src/components/shell/site-header.tsx"),
      "utf-8",
    );
    expect(navFile).not.toContain('<FontSizeControl variant="nav"');
    expect(navFile).not.toContain('<FontSizeControl variant="inline"');

    const lessonPage = fs.readFileSync(
      path.resolve(__dirname, "../src/app/courses/[course]/[module]/[lesson]/page.tsx"),
      "utf-8",
    );
    expect(lessonPage).not.toContain("<FontSizeControl");

    const layoutFile = fs.readFileSync(
      path.resolve(__dirname, "../src/app/layout.tsx"),
      "utf-8",
    );
    expect(layoutFile).toContain('<FontSizeControl variant="floating"');
  });

  it("verifies floating FontSizeControl has prominent bluish styling", () => {
    const fontControlFile = fs.readFileSync(
      path.resolve(__dirname, "../src/components/font-size-panel.tsx"),
      "utf-8",
    );
    expect(fontControlFile).toContain("bg-primary");
    expect(fontControlFile).toContain("text-primary-foreground");
  });

  it("verifies migration 0022 creates backup tables and resets progress", () => {
    const migrationFile = fs.readFileSync(
      path.resolve(__dirname, "../migrations/0022_backup_and_reset_progress.sql"),
      "utf-8",
    );
    expect(migrationFile).toContain(
      "CREATE TABLE IF NOT EXISTS backup_user_learning_stats",
    );
    expect(migrationFile).toContain(
      "CREATE TABLE IF NOT EXISTS backup_lesson_progress",
    );
    expect(migrationFile).toContain("DELETE FROM lesson_progress;");
    expect(migrationFile).toContain("UPDATE user_learning_stats");
    expect(migrationFile).toContain("xp = 0");

    // Migration 0026 drops every table 0022 created (audit F007): they had no
    // cascade, so erased learners' data survived in them.
    const created = [...migrationFile.matchAll(/CREATE TABLE IF NOT EXISTS (backup_\w+)/g)].map((match) => match[1]);
    const dropFile = fs.readFileSync(path.resolve(__dirname, "../migrations/0026_drop_progress_backups.sql"), "utf-8");
    const dropped = [...dropFile.matchAll(/DROP TABLE IF EXISTS (backup_\w+);/g)].map((match) => match[1]);
    expect(created).toHaveLength(16);
    expect(dropped.sort()).toEqual(created.sort());

    // The inverse that restored from these tables was removed (audit F013): it
    // wiped progress, then failed partway on the current schema.
    expect(
      fs.existsSync(path.resolve(__dirname, "../migrations/rollback/0022_restore_progress.sql")),
    ).toBe(false);
  });
});
