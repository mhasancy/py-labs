/**
 * Boot migration, fresh database: every table and column the app expects must
 * exist after `open()`, and username uniqueness must actually bite.
 *
 * Runs in its own file because client.ts caches its connection on globalThis.
 */
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeAll, describe, expect, it, vi } from "vitest";
import Database from "better-sqlite3";
import { applyLocalMigrations } from "../script/migrations";

process.env.PYQUEST_DB = join(
  mkdtempSync(join(tmpdir(), "pyquest-fresh-")),
  "test.db",
);
vi.mock("server-only", () => ({}));

let sqlite: import("better-sqlite3").Database;

beforeAll(async () => {
  sqlite = new Database(process.env.PYQUEST_DB);
  applyLocalMigrations(sqlite);
});

describe("fresh database migration", () => {
  it("creates every table", () => {
    const tables = (
      sqlite
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
        .all() as Array<{ name: string }>
    ).map((row) => row.name);

    for (const table of [
      "users",
      "sessions",
      "lesson_progress",
      "exercise_attempts",
      "quiz_attempts",
      "activity",
      "oauth_accounts",
      "notes",
      "bookmarks",
      "review_items",
      "achievements",
      "files",
      "file_shares",
      "recovery_codes",
      "phone_verification_codes",
      "security_questions",
      "security_recovery_limits",
      "admin_recovery_requests",
      "leaderboard_overrides",
      "storage_operations_ledger",
      "certificate_issuances",
    ]) {
      expect(tables, table).toContain(table);
    }
  });

  it("gives users the profile and verified-phone columns", () => {
    const columns = (
      sqlite.prepare("PRAGMA table_info(users)").all() as Array<{
        name: string;
      }>
    ).map((entry) => entry.name);
    expect(columns).toContain("username");
    expect(columns).toContain("phone");
    expect(columns).toContain("phone_verified_at");
    expect(columns).toContain("school");
  });

  it("creates browser-bound administrator recovery columns", () => {
    const columns = (
      sqlite.prepare("PRAGMA table_info(admin_recovery_requests)").all() as Array<{
        name: string;
      }>
    ).map((entry) => entry.name);
    expect(columns).toContain("request_token_hash");
    expect(columns).toContain("closed_at");
  });

  it("enforces unique usernames once created", () => {
    const insert = sqlite.prepare(
      `INSERT INTO users (email, username, name, password_hash, role, active, created_at)
       VALUES (?, ?, ?, ?, 'learner', 1, ?)`,
    );
    const stamp = Date.now();
    insert.run("a@example.com", "ada", "Ada", "", stamp);
    expect(() =>
      insert.run("b@example.com", "ada", "Second Ada", "", stamp),
    ).toThrow(/UNIQUE/);
  });

  it("creates constrained, unique file-sharing grants", () => {
    const stamp = Date.now();
    const addUser = sqlite.prepare(
      `INSERT INTO users (email, username, name, password_hash, role, active, created_at)
       VALUES (?, ?, ?, '', 'learner', 1, ?)`,
    );
    const ownerId = Number(
      addUser.run("owner@example.com", "owner", "Owner", stamp).lastInsertRowid,
    );
    const recipientId = Number(
      addUser.run("friend@example.com", "friend", "Friend", stamp).lastInsertRowid,
    );
    const fileId = Number(
      sqlite
        .prepare(
          `INSERT INTO files (user_id, name, mime_type, size, storage_key, kind, created_at)
           VALUES (?, 'notes.py', 'text/x-python', 8, 'share-test-key', 'code', ?)`,
        )
        .run(ownerId, stamp).lastInsertRowid,
    );
    const addShare = sqlite.prepare(
      `INSERT INTO file_shares (file_id, recipient_user_id, share_key, created_at)
       VALUES (?, ?, ?, ?)`,
    );

    addShare.run(fileId, null, "admin", stamp);
    addShare.run(fileId, recipientId, `user:${recipientId}`, stamp);
    expect(() => addShare.run(fileId, null, "admin", stamp)).toThrow(/UNIQUE/);
    expect(() =>
      addShare.run(fileId, recipientId, "admin", stamp),
    ).toThrow(/CHECK/);
  });
});
