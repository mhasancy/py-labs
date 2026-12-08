/**
 * X2 (XP_SEASONS_PLAN.md): display names never move XP. The +20 meaningful
 * name reward, the -20 immediate penalty and the -5 daily penalty are gone.
 * There is no "real name" rule: any 4 to 30 character name saves, and a
 * single-word name is accepted without a confirmation step.
 */
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeAll, describe, expect, it, vi } from "vite-plus/test";
import Database from "better-sqlite3";
import { applyLocalMigrations } from "../script/migrations";

process.env.PYLABS_DB = join(mkdtempSync(join(tmpdir(), "pylabs-name-reward-")), "test.db");
const me = vi.hoisted(() => ({ id: 201, role: "learner" }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/session", () => ({ requireUser: async () => me, requireRecentAuthentication: async () => undefined }));
vi.mock("@/lib/rate-limit", () => ({
  enforceRateLimit: async () => true,
  enforceAccountRateLimit: async () => true,
  accountRateKey: (value: string) => value,
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined, set: vi.fn(), delete: vi.fn() }), headers: async () => new Headers() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));

let sqlite: Database.Database;
let auth: typeof import("@/app/actions/auth");

const form = (name: string, extra: Record<string, string> = {}) => {
  const data = new FormData();
  data.set("name", name);
  for (const [key, value] of Object.entries(extra)) data.set(key, value);
  return data;
};
const xp = () => (sqlite.prepare("SELECT xp FROM user_learning_stats WHERE user_id = ?").get(me.id) as { xp: number }).xp;
const ledgerRows = () => (sqlite.prepare("SELECT COUNT(*) AS n FROM xp_ledger WHERE user_id = ?").get(me.id) as { n: number }).n;
const preLedgerTables = () => (sqlite.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE name IN ('user_xp_events', 'user_name_penalties')").get() as { n: number }).n;
const storedName = () => (sqlite.prepare("SELECT name FROM users WHERE id = ?").get(me.id) as { name: string }).name;

beforeAll(async () => {
  sqlite = new Database(process.env.PYLABS_DB);
  applyLocalMigrations(sqlite);
  sqlite
    .prepare("INSERT INTO users (id, email, username, name, password_hash, role, active, created_at) VALUES (?, ?, ?, ?, 'hash', 'learner', 1, ?)")
    .run(me.id, "learner201@example.invalid", "learner201", "Learner", Date.now());
  auth = await import("@/app/actions/auth");
});

describe("display name changes and XP", () => {
  it("a meaningful name saves without any XP", async () => {
    const result = await auth.updateMyProfile(undefined, form("Maria Garcia"));
    expect(result).toEqual({ ok: true, message: "Profile updated." });
    expect(storedName()).toBe("Maria Garcia");
    expect(xp()).toBe(0);
    expect(ledgerRows()).toBe(0);
  });

  it("a single-word name saves without confirmation and without a penalty", async () => {
    const result = await auth.updateMyProfile(undefined, form("Alexandra"));
    expect(result.ok).toBe(true);
    expect(storedName()).toBe("Alexandra");
    expect(xp()).toBe(0);
  });

  it("dictionary words, characters and handles save like any name", async () => {
    for (const name of ["Qwerty Asdfgh", "Pikachu Tiger", "Python Coder"]) {
      expect((await auth.updateMyProfile(undefined, form(name))).ok).toBe(true);
      expect(storedName()).toBe(name);
    }
  });

  it("a name outside 4 to 30 characters is refused and changes nothing", async () => {
    const before = storedName();
    const result = await auth.updateMyProfile(undefined, form("Al"));
    expect(result.ok).toBe(false);
    expect(storedName()).toBe(before);
  });

  it("switching names back and forth never writes XP history", async () => {
    for (const name of ["Maria Garcia", "Alexandra", "Maria Garcia"]) await auth.updateMyProfile(undefined, form(name));
    expect(xp()).toBe(0);
    expect(ledgerRows()).toBe(0);
    // The pre-ledger name reward and penalty tables were dropped by 0037.
    expect(preLedgerTables()).toBe(0);
  });

  it("the old forceProceed field is ignored", async () => {
    expect((await auth.updateMyProfile(undefined, form("Alexandra", { forceProceed: "1" }))).ok).toBe(true);
    expect(xp()).toBe(0);
  });
});
