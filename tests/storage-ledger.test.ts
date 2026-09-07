import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { applyLocalMigrations } from "../script/migrations";
import {
  createUser,
  deleteFileRow,
  insertFile,
  monthlyClassAOperationsCount,
  recentUserUploadsCount,
  recordStorageOperation,
} from "@/lib/queries";

vi.mock("server-only", () => ({}));

process.env.PYQUEST_DB = join(mkdtempSync(join(tmpdir(), "pyquest-ledger-")), "test.db");
beforeAll(() => {
  const database = new Database(process.env.PYQUEST_DB);
  applyLocalMigrations(database);
  database.close();
});

describe("Storage operations ledger & Class A durability", () => {
  it("records operations and tracks durable counts even across file deletion", async () => {
    const user = await createUser({
      username: "ledgerlearner",
      name: "Ledger Learner",
      passwordHash: "dummyhash",
    });

    const initialOps = await monthlyClassAOperationsCount();
    const initialUserOps = await recentUserUploadsCount(user.id);
    expect(initialUserOps).toBe(0);

    // 1. Record upload
    await recordStorageOperation({
      userId: user.id,
      operation: "upload",
      bytes: 1024,
      storageKey: "test-key-1",
    });

    const opsAfterUpload = await monthlyClassAOperationsCount();
    expect(opsAfterUpload).toBe(initialOps + 1);

    const userOpsAfterUpload = await recentUserUploadsCount(user.id);
    expect(userOpsAfterUpload).toBe(1);

    // 2. Insert a file row and delete it
    const file = await insertFile({
      userId: user.id,
      name: "script.py",
      mimeType: "text/x-python",
      size: 1024,
      storageKey: "test-key-2",
      kind: "code",
    });

    await recordStorageOperation({
      userId: user.id,
      operation: "upload",
      bytes: 1024,
      fileId: file.id,
      storageKey: file.storageKey,
    });

    expect(await recentUserUploadsCount(user.id)).toBe(2);

    // Delete the file from the database
    await deleteFileRow(file.id);
    await recordStorageOperation({
      userId: user.id,
      operation: "delete",
      bytes: 1024,
      fileId: file.id,
      storageKey: file.storageKey,
    });

    // The ledger retains the upload operations so deleting the file doesn't reset quotas
    const userOpsAfterDelete = await recentUserUploadsCount(user.id);
    expect(userOpsAfterDelete).toBe(2);

    const totalClassA = await monthlyClassAOperationsCount();
    expect(totalClassA).toBe(initialOps + 2);
  });
});
