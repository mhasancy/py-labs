import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, beforeAll, beforeEach, afterEach, vi } from "vite-plus/test";
import Database from "better-sqlite3";
import { applyLocalMigrations } from "../script/migrations";

vi.mock("server-only", () => ({}));

const cloudflare = vi.hoisted(() => ({
  bucket: undefined as unknown,
  failList: false,
}));
vi.mock("@opennextjs/cloudflare", () => ({
  getCloudflareContext: () => ({ env: { BUCKET: cloudflare.bucket } }),
}));

const testUser = { id: 101, name: "Learner One", email: "learner1@mahadi.net", role: "learner" };
vi.mock("@/lib/session", () => ({
  currentUser: vi.fn(async () => testUser),
}));

vi.mock("@/lib/rate-limit", () => ({
  enforceRateLimit: vi.fn(async () => true),
}));

process.env.PYLABS_DB = join(mkdtempSync(join(tmpdir(), "pylabs-r2-failure-")), "test.db");

function throwingBucket() {
  return {
    put: vi.fn(async () => {
      throw new Error("R2 exploded");
    }),
    head: vi.fn(async () => {
      throw new Error("R2 exploded");
    }),
    get: vi.fn(async () => {
      throw new Error("R2 exploded");
    }),
    delete: vi.fn(async () => {
      throw new Error("R2 exploded");
    }),
    list: vi.fn(async () => {
      if (cloudflare.failList) throw new Error("R2 exploded");
      return { objects: [], truncated: false, cursor: undefined };
    }),
  };
}

beforeAll(() => {
  const sqlite = new Database(process.env.PYLABS_DB);
  applyLocalMigrations(sqlite);
  sqlite
    .prepare(
      `INSERT INTO users (id, email, username, name, password_hash, role, active, created_at)
       VALUES (?, ?, ?, ?, 'hash', ?, 1, ?)`,
    )
    .run(testUser.id, testUser.email, "learner1", testUser.name, "learner", Date.now());
  sqlite
    .prepare(
      `INSERT INTO files (id, user_id, name, mime_type, size, kind, storage_key, version, created_at)
       VALUES (1, ?, 'notes.py', 'text/x-python', 10, 'code', 'pq-test-key', 1, ?)`,
    )
    .run(testUser.id, Date.now());
});

beforeEach(() => {
  cloudflare.bucket = throwingBucket();
  cloudflare.failList = false;
});

afterEach(() => {
  cloudflare.bucket = undefined;
});

describe("R2 failure mapping", () => {
  it("never reports a successful PUT when the bucket throws", async () => {
    const storage = await import("@/lib/storage");
    await expect(storage.putObject(new TextEncoder().encode("x"), "text/plain")).rejects.toThrow();
  });

  it("maps a throwing download to generic 503 without internals", async () => {
    const route = await import("@/app/api/files/[id]/route");
    const response = await route.GET(new Request("http://localhost/api/files/1"), {
      params: Promise.resolve({ id: "1" }),
    });
    expect(response.status).toBe(503);
    const body = await response.text();
    expect(body).toBe("Storage temporarily unavailable");
    expect(body).not.toMatch(/R2 exploded|pq-test-key|Error/);
  });

  it("counts a throwing inventory list as failed, never as cleaned", async () => {
    cloudflare.failList = true;
    const jobs = await import("@/jobs/orphan-cleanup");
    const result = await jobs.cleanupOrphanedObjects();
    expect(result.failed).toBeGreaterThan(0);
  });
});
