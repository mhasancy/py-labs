/**
 * Offline import upgrade, old database: a `users` table made before usernames
 * existed must gain compatibility columns in a disposable copy and every
 * existing row must be backfilled with a usable, unique username.
 *
 * Runs in its own file because client.ts caches its connection on globalThis.
 */
import Database from "better-sqlite3";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeAll, describe, expect, it, vi } from "vite-plus/test";
import { upgradeLegacySqliteForImport } from "../script/sqlite-import-core";

// A fresh directory per run: a database left over from a previous run would
// collide on the seeded emails.
process.env.PYLABS_DB = join(
  mkdtempSync(join(tmpdir(), "pylabs-old-")),
  "old.db",
);

// Build an "older version" database by hand: users without username/phone,
// exactly as earlier releases created them.
{
  const db = new Database(process.env.PYLABS_DB);
  db.pragma("journal_mode = WAL");
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'learner',
      active INTEGER NOT NULL DEFAULT 1,
      daily_goal INTEGER NOT NULL DEFAULT 2,
      created_at INTEGER NOT NULL,
      last_seen_at INTEGER
    );
    CREATE UNIQUE INDEX IF NOT EXISTS users_email_unique ON users(email);
    INSERT INTO users (email, name, password_hash, role, active, created_at)
      VALUES ('operator@example.invalid', 'PyLabs Admin', 'x', 'admin', 1, ${Date.now()});
    INSERT INTO users (email, name, password_hash, role, active, created_at)
      VALUES ('weird!!@example.com', 'Odd Email', 'x', 'learner', 1, ${Date.now()});
    INSERT INTO users (email, name, password_hash, role, active, created_at)
      VALUES ('@example.com', 'No Local Part', 'x', 'learner', 1, ${Date.now()});
    CREATE TABLE admin_recovery_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'pending',
      code_hash TEXT,
      attempts INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      reviewed_at INTEGER,
      reviewed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      expires_at INTEGER,
      used_at INTEGER
    );
    INSERT INTO admin_recovery_requests (user_id, status, created_at)
      VALUES (2, 'pending', ${Date.now()});
  `);
  db.close();
}

vi.mock("server-only", () => ({}));

let sqlite: import("better-sqlite3").Database;

beforeAll(async () => {
  sqlite = new Database(process.env.PYLABS_DB);
  upgradeLegacySqliteForImport(sqlite);
});

describe("migration of a pre-username database", () => {
  it("adds the missing columns", () => {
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

  it("backfills usernames from the email local part", () => {
    const admin = sqlite
      .prepare("SELECT username FROM users WHERE email = ?")
      .get("operator@example.invalid") as { username: string };
    expect(admin.username).toBe("operator");
  });

  it("sanitises symbols out of the local part", () => {
    const odd = sqlite
      .prepare("SELECT username FROM users WHERE email = ?")
      .get("weird!!@example.com") as { username: string };
    expect(odd.username).toBe("weird");
  });

  it("falls back to user<id> when the email yields nothing usable", () => {
    const none = sqlite
      .prepare("SELECT id, username FROM users WHERE email = ?")
      .get("@example.com") as { id: number; username: string };
    expect(none.username).toBe(`user${none.id}`);
  });

  it("creates the unique index after backfill — no row left without one", () => {
    const nulls = sqlite
      .prepare("SELECT COUNT(*) AS n FROM users WHERE username IS NULL")
      .get() as { n: number };
    expect(nulls.n).toBe(0);

    // The index itself exists…
    const indexes = (
      sqlite
        .prepare(
          "SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'users'",
        )
        .all() as Array<{ name: string }>
    ).map((row) => row.name);
    expect(indexes).toContain("users_username_unique");

    // …and rejects a duplicate handle.
    expect(() =>
      sqlite
        .prepare("UPDATE users SET username = 'operator' WHERE email = ?")
        .run("weird!!@example.com"),
    ).toThrow(/UNIQUE/);
  });

  it("retires legacy code-based requests and adds browser-grant columns", () => {
    const columns = (
      sqlite.prepare("PRAGMA table_info(admin_recovery_requests)").all() as Array<{
        name: string;
      }>
    ).map((row) => row.name);
    expect(columns).toContain("request_token_hash");
    expect(columns).toContain("closed_at");

    const legacy = sqlite
      .prepare(
        "SELECT status, closed_at AS closedAt FROM admin_recovery_requests WHERE user_id = 2",
      )
      .get() as { status: string; closedAt: number | null };
    expect(legacy.status).toBe("expired");
    expect(legacy.closedAt).toEqual(expect.any(Number));
  });
});
