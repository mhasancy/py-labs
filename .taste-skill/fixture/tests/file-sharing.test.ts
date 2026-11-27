/**
 * File grants are an access-control boundary, not merely presentation state.
 * This suite exercises the real SQLite queries against a fresh database so a
 * private file can never leak into an admin list or recipient download check.
 */
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeAll, describe, expect, it, vi } from "vite-plus/test";
import Database from "better-sqlite3";
import { applyLocalMigrations } from "../script/migrations";

process.env.PYLABS_DB = join(
  mkdtempSync(join(tmpdir(), "pylabs-sharing-")),
  "test.db",
);
vi.mock("server-only", () => ({}));

let ownerId: number;
let recipientId: number;
let adminId: number;
let fileId: number;
let queries: typeof import("@/lib/queries");

beforeAll(async () => {
  const rawDb = new Database(process.env.PYLABS_DB);
  applyLocalMigrations(rawDb);
  queries = await import("@/lib/queries");
  const stamp = Date.now();
  const addUser = rawDb.prepare(
    `INSERT INTO users (email, username, name, password_hash, role, active, created_at)
     VALUES (?, ?, ?, '', ?, 1, ?)`,
  );
  ownerId = Number(
    addUser.run("owner@pylabs.local", "owner", "Owner", "learner", stamp)
      .lastInsertRowid,
  );
  recipientId = Number(
    addUser.run(
      "friend@pylabs.local",
      "friend",
      "Friend",
      "learner",
      stamp,
    ).lastInsertRowid,
  );
  adminId = Number(
    addUser.run("admin@example.com", "admin", "Admin", "admin", stamp)
      .lastInsertRowid,
  );
  fileId = (await queries.insertFile({
    userId: ownerId,
    name: "private.py",
    mimeType: "text/x-python",
    size: 42,
    storageKey: "private-test-key",
    kind: "code",
  })).id;
  rawDb.close();
});

describe("file sharing access", () => {
  it("keeps a new file private from learners and administrators", async () => {
    const file = await queries.getFile(fileId);
    expect(file).toBeDefined();
    if (!file) throw new Error("expected file metadata");
    expect(
      await queries.canDownloadFile(file, { id: ownerId, role: "learner" }),
    ).toBe(true);
    expect(
      await queries.canDownloadFile(file, { id: recipientId, role: "learner" }),
    ).toBe(false);
    expect(
      await queries.canDownloadFile(file, { id: adminId, role: "admin" }),
    ).toBe(false);
    expect(await queries.adminFiles()).toEqual([]);

    const profile = await queries.adminLearnerProfile(ownerId);
    expect(profile).toBeDefined();
    if (!profile) throw new Error("expected learner profile");
    expect(profile.fileCount).toBe(1);
    expect(profile.storageUsed).toBe(42);
    expect(profile.files).toEqual([]);
  });

  it("grants and revokes one exact learner ID", async () => {
    const file = await queries.getFile(fileId);
    expect(file).toBeDefined();
    if (!file) throw new Error("expected file metadata");
    await queries.shareFileWithUser(fileId, recipientId);

    expect(
      await queries.canDownloadFile(file, { id: recipientId, role: "learner" }),
    ).toBe(true);
    expect(await queries.listFilesSharedWithUser(recipientId)).toMatchObject([
      { id: fileId, name: "private.py", ownerUsername: "owner" },
    ]);
    // A learner grant does not silently become an administrator grant.
    expect(
      await queries.canDownloadFile(file, { id: adminId, role: "admin" }),
    ).toBe(false);
    expect(await queries.adminFiles()).toEqual([]);

    await queries.revokeFileShare(fileId, `user:${recipientId}`);
    expect(
      await queries.canDownloadFile(file, { id: recipientId, role: "learner" }),
    ).toBe(false);
  });

  it("shows and serves only an explicit administrator grant", async () => {
    const file = await queries.getFile(fileId);
    expect(file).toBeDefined();
    if (!file) throw new Error("expected file metadata");
    await queries.shareFileWithAdmin(fileId);
    await queries.shareFileWithAdmin(fileId); // Idempotent on repeated clicks.

    expect(
      await queries.canDownloadFile(file, { id: adminId, role: "admin" }),
    ).toBe(true);
    expect(await queries.listFilesSharedWithUser(adminId, "admin")).toMatchObject([
      { id: fileId, name: "private.py", ownerUsername: "owner" },
    ]);
    expect(await queries.adminFiles()).toMatchObject([
      { id: fileId, name: "private.py", userUsername: "owner" },
    ]);
    expect(await queries.adminStorageTotals()).toMatchObject({
      count: 1,
      bytes: 42,
      shared: 1,
    });

    await queries.revokeFileShare(fileId, "admin");
    expect(
      await queries.canDownloadFile(file, { id: adminId, role: "admin" }),
    ).toBe(false);
    expect(await queries.adminFiles()).toEqual([]);
  });
});
