import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, beforeEach, afterEach, vi } from "vite-plus/test";

vi.mock("server-only", () => ({}));

const cloudflare = vi.hoisted(() => ({
  env: {} as Record<string, unknown>,
  throws: false,
}));
vi.mock("@opennextjs/cloudflare", () => ({
  getCloudflareContext: () => {
    if (cloudflare.throws) throw new Error("no Cloudflare context in plain Node");
    return { env: cloudflare.env };
  },
}));

const tempDb = join(mkdtempSync(join(tmpdir(), "pylabs-binding-matrix-")), "test.db");
const tempDir = mkdtempSync(join(tmpdir(), "pylabs-binding-storage-"));

beforeEach(() => {
  cloudflare.env = {};
  cloudflare.throws = true;
  process.env.PYLABS_DB = tempDb;
  process.env.STORAGE_DIR = tempDir;
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("production binding matrix", () => {
  it("refuses the local database fallback in production without the flag", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ALLOW_LOCAL_DATABASE", "false");
    const client = await import("@/db/client");
    await expect(client.getDb()).rejects.toThrow(/refusing local database fallback/);
  });

  it("opens the explicitly allowed local database outside Workers", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ALLOW_LOCAL_DATABASE", "true");
    const client = await import("@/db/client");
    const db = await client.getDb();
    expect(db).toBeDefined();
  });

  it("refuses R2 in production without a binding and without the flag", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ALLOW_LOCAL_STORAGE", "false");
    const storage = await import("@/lib/storage");
    await expect(storage.resolveR2()).rejects.toThrow(/R2 binding (unavailable|required)/);
  });

  it("uses local disk only when explicitly allowed outside Workers", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ALLOW_LOCAL_STORAGE", "true");
    const storage = await import("@/lib/storage");
    expect(await storage.getStorageBackendName()).toBe("local-disk");
  });

  it("prefers a real BUCKET binding over any local fallback", async () => {
    vi.stubEnv("NODE_ENV", "production");
    cloudflare.throws = false;
    cloudflare.env = {
      BUCKET: {
        put: vi.fn(),
        head: vi.fn(),
        get: vi.fn(),
        delete: vi.fn(),
        list: vi.fn(),
      },
    };
    const storage = await import("@/lib/storage");
    expect(await storage.isR2Configured()).toBe(true);
    expect(await storage.getStorageBackendName()).toBe("cloudflare-r2");
  });
});
