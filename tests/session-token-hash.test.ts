import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { applyLocalMigrations } from "../script/migrations";
import {
  createSession,
  createUser,
  deleteSession,
  getSessionUser,
  hashSessionToken,
} from "@/lib/queries";

vi.mock("server-only", () => ({}));

process.env.PYQUEST_DB = join(mkdtempSync(join(tmpdir(), "pyquest-session-")), "test.db");
beforeAll(() => {
  const database = new Database(process.env.PYQUEST_DB);
  applyLocalMigrations(database);
  database.close();
});

describe("Session token SHA-256 hashing & validation", () => {
  it("stores hashed tokens in the database and retrieves users by raw token", async () => {
    const user = await createUser({
      username: "sessionuser",
      name: "Session User",
      passwordHash: "dummyhash",
    });

    const rawToken = "0123456789abcdef0123456789abcdef";
    const expectedHash = await hashSessionToken(rawToken);
    expect(expectedHash).not.toBe(rawToken);
    expect(expectedHash.length).toBe(64); // SHA-256 hex string

    // 1. Create session
    const expiresAt = Date.now() + 24 * 60 * 60 * 1000;
    await createSession(user.id, rawToken, expiresAt);

    // Verify raw database stores hashed token, not rawToken
    const rawDb = new Database(process.env.PYQUEST_DB);
    const row = rawDb.prepare("SELECT token FROM sessions WHERE user_id = ?").get(user.id) as { token: string };
    expect(row.token).toBe(expectedHash);
    expect(row.token).not.toBe(rawToken);
    rawDb.close();

    // 2. Validate session user lookup with rawToken
    const sessionUser = await getSessionUser(rawToken);
    expect(sessionUser).toBeDefined();
    expect(sessionUser?.id).toBe(user.id);
    expect(sessionUser?.name).toBe("Session User");

    // 3. Delete session using raw token
    await deleteSession(rawToken);
    const afterDelete = await getSessionUser(rawToken);
    expect(afterDelete).toBeUndefined();
  });

  it("transparently migrates legacy unhashed session tokens upon lookup", async () => {
    const user = await createUser({
      username: "legacytokenuser",
      name: "Legacy User",
      passwordHash: "dummyhash",
    });

    const legacyRawToken = "fedcba9876543210fedcba9876543210";
    const expiresAt = Date.now() + 24 * 60 * 60 * 1000;

    // Directly insert legacy unhashed token into the database
    const rawDb = new Database(process.env.PYQUEST_DB);
    rawDb.prepare(
      "INSERT INTO sessions (user_id, token, expires_at, created_at) VALUES (?, ?, ?, ?)",
    ).run(user.id, legacyRawToken, expiresAt, Date.now());

    // Verify initially stored unhashed
    let row = rawDb.prepare("SELECT token FROM sessions WHERE user_id = ?").get(user.id) as { token: string };
    expect(row.token).toBe(legacyRawToken);

    // getSessionUser should resolve user and migrate row to hashed in place
    const resolvedUser = await getSessionUser(legacyRawToken);
    expect(resolvedUser?.id).toBe(user.id);

    // Verify database token was upgraded to hash
    row = rawDb.prepare("SELECT token FROM sessions WHERE user_id = ?").get(user.id) as { token: string };
    expect(row.token).toBe(await hashSessionToken(legacyRawToken));
    rawDb.close();
  });
});
