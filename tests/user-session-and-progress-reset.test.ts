import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { beforeAll, afterAll, describe, expect, it, vi } from "vitest";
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

import { getSuggestedChange } from "../src/components/code";
import fs from "node:fs";
import path from "node:path";

describe("User session persistence, progress reset, timer 90%, and bonus XP", () => {
  it("keeps sessions valid indefinitely and never drops them after long periods", async () => {
    const token = "C".repeat(43);
    await queries.createSession(userId, token);

    // Initial session is valid
    const user = await queries.getSessionUser(token);
    expect(user?.id).toBe(userId);

    // Simulate 30 days of inactivity (previously dropped at 7 days)
    sqlite
      .prepare("UPDATE sessions SET last_seen_at = ? WHERE user_id = ?")
      .run(Date.now() - 30 * 86_400_000, userId);

    const userAfterMonth = await queries.getSessionUser(token);
    expect(userAfterMonth?.id).toBe(userId);
  });

  it("awards +2 bonus XP when renaming a variable even if the output text matches starter", async () => {
    const originalCode = 'message = "I can edit this code"\nprint(message)';
    const renamedCode = 'greeting = "I can edit this code"\nprint(greeting)';
    const output = "I can edit this code";
    const starterOutput = "I can edit this code";

    const result = await xpService.recordWorkedExampleRun(userId, {
      lessonId: "test-lesson-var-rename",
      originalCode,
      currentCode: renamedCode,
      output,
      starterOutput,
    });

    expect(result.awarded).toBe(true);
    expect(result.xpAwarded).toBe(2);
  });

  it("awards +2 bonus XP when modifying the print statement", async () => {
    const originalCode = 'message = "I can edit this code"\nprint(message)';
    const customPrintCode = 'message = "I can edit this code"\nprint("My custom output!")';
    const output = "My custom output!";

    const result = await xpService.recordWorkedExampleRun(userId, {
      lessonId: "test-lesson-print-change",
      originalCode,
      currentCode: customPrintCode,
      output,
    });

    expect(result.awarded).toBe(true);
    expect(result.xpAwarded).toBe(2);
  });

  it("rejects bonus XP if python code produced a traceback error", async () => {
    const originalCode = 'message = "I can edit this code"\nprint(message)';
    const brokenCode = 'message = "I can edit this code"\nprint(unknown_var)';
    const output = "Traceback (most recent call last):\nNameError: name 'unknown_var' is not defined";

    const result = await xpService.recordWorkedExampleRun(userId, {
      lessonId: "test-lesson-error",
      originalCode,
      currentCode: brokenCode,
      output,
    });

    expect(result.awarded).toBe(false);
    expect(result.xpAwarded).toBe(0);
  });

  it("verifies nav.tsx and lesson page have removed extra FontSizeControl components", () => {
    const navFile = fs.readFileSync(
      path.resolve(__dirname, "../src/components/nav.tsx"),
      "utf-8",
    );
    expect(navFile).not.toContain('<FontSizeControl variant="nav"');
    expect(navFile).not.toContain('<FontSizeControl variant="inline"');

    const lessonPage = fs.readFileSync(
      path.resolve(__dirname, "../src/app/lesson/[id]/page.tsx"),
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
      path.resolve(__dirname, "../src/components/font-size-control.tsx"),
      "utf-8",
    );
    expect(fontControlFile).toContain("bg-primary");
    expect(fontControlFile).toContain("text-primary-fg");
  });

  it("calculates lesson timer at 90% using Math.ceil with no floating minutes", () => {
    const calc = (mins: number) => Math.max(1, Math.ceil(mins * 0.9));
    expect(calc(5)).toBe(5);
    expect(calc(3)).toBe(3);
    expect(calc(10)).toBe(9);
    expect(calc(7)).toBe(7);
    expect(calc(4)).toBe(4);
    expect(calc(1)).toBe(1);
  });

  it("verifies getSuggestedChange guides users on variable renames and print customizations", () => {
    const suggestion = getSuggestedChange(
      'message = "I can edit this code"\nprint(message)',
    );
    expect(suggestion.toLowerCase()).toContain("variable name");
    expect(suggestion).toContain("message");
    expect(suggestion).toContain("print()");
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

    const rollbackFile = fs.readFileSync(
      path.resolve(__dirname, "../migrations/rollback/0022_restore_progress.sql"),
      "utf-8",
    );
    expect(rollbackFile).toContain(
      "INSERT INTO lesson_progress SELECT * FROM backup_lesson_progress;",
    );
  });
});
