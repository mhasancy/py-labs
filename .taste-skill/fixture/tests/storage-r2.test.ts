import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

vi.mock("server-only", () => ({}));

const cloudflare = vi.hoisted(() => ({ bucket: undefined as unknown }));
vi.mock("@opennextjs/cloudflare", () => ({
  getCloudflareContext: () => ({ env: { BUCKET: cloudflare.bucket } }),
}));

describe("native R2 storage binding", () => {
  const originalEnv = { ...process.env };
  let tempStorageDir: string;

  beforeEach(() => {
    cloudflare.bucket = undefined;
    tempStorageDir = mkdtempSync(join(tmpdir(), "pylabs-storage-test-"));
    process.env.STORAGE_DIR = tempStorageDir;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    if (existsSync(tempStorageDir)) {
      rmSync(tempStorageDir, { recursive: true, force: true });
    }
  });

  it("uses local disk only when the BUCKET binding is absent", async () => {
    const storage = await import("@/lib/storage");
    expect(await storage.isR2Configured()).toBe(false);
    expect(await storage.getStorageBackendName()).toBe("local-disk");

    const payload = new TextEncoder().encode("print('hello world')");
    const key = await storage.putObject(payload, "text/x-python");
    expect(await storage.objectExists(key)).toBe(true);
    const object = await storage.readObject(key);
    expect(object).not.toBeNull();
    expect(await new Response(object!.body).text()).toBe("print('hello world')");
    await storage.deleteObject(key);
    expect(await storage.objectExists(key)).toBe(false);
  });

  it("uses the native binding for put, head, get, and delete", async () => {
    const objects = new Map<string, Uint8Array>();
    const contentTypes = new Map<string, string>();
    const put = vi.fn(async (key: string, value: Uint8Array, options?: any) => {
      objects.set(key, value);
      contentTypes.set(key, options?.httpMetadata?.contentType);
    });
    const head = vi.fn(async (key: string) =>
      objects.has(key) ? { size: objects.get(key)!.byteLength } : null,
    );
    const get = vi.fn(async (key: string) => {
      const value = objects.get(key);
      if (!value) return null;
      return {
        size: value.byteLength,
        body: new Blob([Uint8Array.from(value).buffer]).stream(),
      };
    });
    const remove = vi.fn(async (key: string) => {
      objects.delete(key);
    });
    cloudflare.bucket = { put, head, get, delete: remove };

    const storage = await import("@/lib/storage");
    expect(await storage.isR2Configured()).toBe(true);
    expect(await storage.getStorageBackendName()).toBe("cloudflare-r2");

    const payload = new TextEncoder().encode("native R2");
    const key = await storage.putObject(payload, "text/plain");
    expect(put).toHaveBeenCalledOnce();
    expect(contentTypes.get(key)).toBe("text/plain");
    expect(await storage.objectExists(key)).toBe(true);
    const object = await storage.readObject(key);
    expect(await new Response(object!.body).text()).toBe("native R2");
    await storage.deleteObject(key);
    expect(remove).toHaveBeenCalledWith(key);
  });

  it("contains no S3 client or static Node storage imports", () => {
    const source = readFileSync(
      new URL("../src/lib/storage.ts", import.meta.url),
      "utf8",
    );
    expect(source).not.toContain("@aws-sdk/client-s3");
    expect(source).not.toMatch(/from ["']node:(?:fs|path|crypto)/);
    expect(source).toContain("env as { BUCKET?: R2BucketBinding }");
  });
  it("fails closed instead of using local disk when production R2 is absent", async () => {
    vi.stubEnv("NODE_ENV","production");vi.stubEnv("ALLOW_LOCAL_STORAGE","false");
    try {const storage=await import("@/lib/storage");await expect(storage.resolveR2()).rejects.toThrow("R2 binding required");}
    finally {vi.unstubAllEnvs();}
  });

});
