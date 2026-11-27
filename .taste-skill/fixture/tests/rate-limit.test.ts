import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { beforeAll, afterAll, describe, expect, it, vi } from "vite-plus/test";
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
describe("identity and SMS budgets (F015)", () => {
  const attempts = (prefix: string) =>
    (sqlite.prepare("SELECT attempts FROM rate_limit_buckets WHERE key LIKE ?").get(`${prefix}%`) as { attempts: number } | undefined)?.attempts ?? 0;

  it("charges the IP and global SMS budgets once when the destination number is also limited", async () => {
    const headers = new Headers({ "cf-connecting-ip": "198.18.0.9" });
    expect(await limits.enforceRateLimit("sms", "user:7", headers)).toBe(true);
    expect(await limits.enforceAccountRateLimit("sms", "+8801700000000")).toBe(true);
    expect(attempts("sms:global:")).toBe(1);
    expect(attempts("sms:ip:")).toBe(1);
    expect(attempts("sms:account:")).toBe(1);
  });

  it("keys identity-based flows on the resolved account, and unknown identities on themselves", () => {
    expect(limits.accountRateKey({ id: 7 }, "Alias@Example.com")).toBe("user:7");
    expect(limits.accountRateKey(undefined, "  Nobody ")).toBe("identity:nobody");
  });
});
