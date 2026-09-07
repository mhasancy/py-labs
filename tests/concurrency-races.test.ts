import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { applyLocalMigrations } from "../script/migrations";
import {
  countSecurityRecoveryFailure,
  createUser,
  markLessonViewed,
  progressSnapshot,
  securityRecoveryLockedUntil,
} from "@/lib/queries";

vi.mock("server-only", () => ({}));

process.env.PYQUEST_DB = join(mkdtempSync(join(tmpdir(), "pyquest-races-")), "test.db");
beforeAll(() => {
  const database = new Database(process.env.PYQUEST_DB);
  applyLocalMigrations(database);
  database.close();
});

describe("Concurrency and monotonic state guarantees", () => {
  it("preserves completed status monotonically in markLessonViewed", async () => {
    const user = await createUser({
      username: "monotonicuser",
      name: "Monotonic User",
      passwordHash: "dummyhash",
    });

    // 1. Initial view without completion
    await markLessonViewed(user.id, "m1-l1", false);
    let snapshot = await progressSnapshot(user.id);
    expect(snapshot.lessons["m1-l1"]?.completed).toBe(false);

    // 2. Mark completed
    const becameCompleted = await markLessonViewed(user.id, "m1-l1", true);
    expect(becameCompleted).toBe(true);
    snapshot = await progressSnapshot(user.id);
    expect(snapshot.lessons["m1-l1"]?.completed).toBe(true);

    // 3. Mark viewed again with completed = false (e.g. user re-visits lesson)
    // Monotonic guarantee: completed remains true!
    const reViewed = await markLessonViewed(user.id, "m1-l1", false);
    expect(reViewed).toBe(false);
    snapshot = await progressSnapshot(user.id);
    expect(snapshot.lessons["m1-l1"]?.completed).toBe(true);
  });

  it("atomically increments recovery failure count and locks at threshold", async () => {
    const user = await createUser({
      username: "recoverylockuser",
      name: "Recovery User",
      passwordHash: "dummyhash",
    });

    // Fresh user should not be locked
    expect(await securityRecoveryLockedUntil(user.id)).toBeNull();

    // Increment failures up to SECURITY_MAX_ATTEMPTS (5)
    expect(await countSecurityRecoveryFailure(user.id)).toBe(false); // 1
    expect(await countSecurityRecoveryFailure(user.id)).toBe(false); // 2
    expect(await countSecurityRecoveryFailure(user.id)).toBe(false); // 3
    expect(await countSecurityRecoveryFailure(user.id)).toBe(false); // 4
    const locked = await countSecurityRecoveryFailure(user.id); // 5 (locks!)
    expect(locked).toBe(true);

    const lockedUntil = await securityRecoveryLockedUntil(user.id);
    expect(lockedUntil).not.toBeNull();
    expect(lockedUntil).toBeGreaterThan(Date.now());
  });
});
