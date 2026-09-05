import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { applyLocalMigrations } from "../script/migrations";
import {
  MAX_GLOBAL_MONTHLY_BYTES,
  MAX_GLOBAL_MONTHLY_CLASS_A_OPS,
  MAX_UPLOADS_PER_USER_PER_HOUR,
  formatBytes,
  getMonthlyResetInfo,
  isEmergencyStoragePaused,
} from "@/lib/storage";
import { globalStorageStatus, recentUserUploadsCount } from "@/lib/queries";

vi.mock("server-only", () => ({}));

process.env.PYQUEST_DB = join(mkdtempSync(join(tmpdir(), "pyquest-storage-")), "test.db");
beforeAll(() => {
  const database = new Database(process.env.PYQUEST_DB);
  applyLocalMigrations(database);
  database.close();
});

describe("monthly storage quota & safety limits", () => {
  it("enforces 9.8 GB global monthly upload threshold", async () => {
    expect(MAX_GLOBAL_MONTHLY_BYTES).toBe(9.8 * 1024 * 1024 * 1024);
  });

  it("enforces Class A operations cap (900k) and rate limiting (30/hr)", async () => {
    expect(MAX_GLOBAL_MONTHLY_CLASS_A_OPS).toBe(900_000);
    expect(MAX_UPLOADS_PER_USER_PER_HOUR).toBe(30);
  });

  it("calculates accurate UTC monthly reset info and days remaining", async () => {
    const resetInfo = getMonthlyResetInfo();

    expect(typeof resetInfo.startMs).toBe("number");
    expect(typeof resetInfo.resetMs).toBe("number");
    expect(resetInfo.resetMs).toBeGreaterThan(resetInfo.startMs);
    expect(resetInfo.daysRemaining).toBeGreaterThanOrEqual(1);
    expect(resetInfo.daysRemaining).toBeLessThanOrEqual(32);
    expect(typeof resetInfo.resetDateFormatted).toBe("string");
    expect(resetInfo.resetDateFormatted).toMatch(/202\d/); // e.g. 2026
  });

  it("formats bytes accurately including Gigabytes (GB)", async () => {
    expect(formatBytes(500)).toBe("500 B");
    expect(formatBytes(1024)).toBe("1.0 KB");
    expect(formatBytes(10 * 1024 * 1024)).toBe("10.0 MB");
    expect(formatBytes(1024 * 1024 * 1024)).toBe("1.00 GB");
    expect(formatBytes(9.8 * 1024 * 1024 * 1024)).toBe("9.80 GB");
  });

  it("calculates globalStorageStatus accurately with Class A metrics", async () => {
    const status = await globalStorageStatus();

    expect(typeof status.isExceeded).toBe("boolean");
    expect(typeof status.wouldExceed).toBe("boolean");
    expect(typeof status.isEmergencyPaused).toBe("boolean");
    expect(status.maxBytes).toBe(MAX_GLOBAL_MONTHLY_BYTES);
    expect(status.maxLabel).toBe("9.80 GB");
    expect(status.classAMaxOps).toBe(900_000);
    expect(status.percentUsed).toBeGreaterThanOrEqual(0);
    expect(status.percentUsed).toBeLessThanOrEqual(100);
    expect(status.remainingBytes).toBeGreaterThanOrEqual(0);
    expect(typeof status.resetDateFormatted).toBe("string");
  });

  it("respects emergency storage pause switch", async () => {
    const prevEnv = process.env.STORAGE_PAUSED;
    process.env.STORAGE_PAUSED = "true";
    expect(isEmergencyStoragePaused()).toBe(true);

    const status = await globalStorageStatus();
    expect(status.isExceeded).toBe(true);
    expect(status.isEmergencyPaused).toBe(true);
    expect(status.pauseReason).toContain("manually locked");

    if (prevEnv !== undefined) {
      process.env.STORAGE_PAUSED = prevEnv;
    } else {
      delete process.env.STORAGE_PAUSED;
    }
  });

  it("tracks recent user upload counts for anti-abuse", async () => {
    const count = await recentUserUploadsCount(999999);
    expect(count).toBe(0);
  });

  it("blocks uploads when incoming bytes would reach or exceed 9.8 GB lifetime limit", async () => {
    const status = await globalStorageStatus(MAX_GLOBAL_MONTHLY_BYTES);
    expect(status.wouldExceed).toBe(true);
    expect(status.pauseReason).toContain("Data Volume Lifetime Limit");
    expect(status.pauseReason).toContain("9.80 GB");
  });
});
