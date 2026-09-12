import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { beforeAll, afterAll, describe, expect, it, vi } from "vitest";
import { applyLocalMigrations } from "../script/migrations";
vi.mock("server-only", () => ({}));
const directory = mkdtempSync(join(tmpdir(), "pylabs-rate-limit-"));
process.env.PYLABS_DB = join(directory, "limits.db");
let sqlite: Database.Database;
let limits: typeof import("@/lib/rate-limit");
beforeAll(async () => {
  sqlite = new Database(process.env.PYLABS_DB); applyLocalMigrations(sqlite);
  limits = await import("@/lib/rate-limit");
});
afterAll(async () => { (await import("@/db/client")).closeLocalDb(); sqlite.close(); rmSync(directory, { recursive: true, force: true }); });
describe("distributed rate limit SQL", () => {
  it("admits exactly the configured budget under parallel requests", async () => {
    const policy = { keyPrefix: "test:", windowMs: 60_000, maxAttempts: 5 };
    const results = await Promise.all(Array.from({ length: 30 }, () => limits.checkRateLimit("synthetic-account", policy, 1_000_000)));
    expect(results.filter((r) => r.allowed)).toHaveLength(5);
    expect(results.filter((r) => !r.allowed).every((r) => r.resetAt === 1_060_000)).toBe(true);
    expect((await limits.checkRateLimit("synthetic-account", policy, 1_060_000)).allowed).toBe(true);
  });
  it("stores neither raw IP addresses nor account identifiers", () => {
    const keys = sqlite.prepare("SELECT key FROM rate_limit_buckets").all() as Array<{ key: string }>;
    expect(keys.every((r) => !r.key.includes("synthetic-account"))).toBe(true);
  });
});
