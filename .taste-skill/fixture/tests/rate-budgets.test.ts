import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { beforeAll, afterAll, describe, expect, it, vi } from "vite-plus/test";
import { applyLocalMigrations } from "../script/migrations";

vi.mock("server-only", () => ({}));

const directory = mkdtempSync(join(tmpdir(), "pylabs-rate-budgets-"));
process.env.PYLABS_DB = join(directory, "limits.db");
let sqlite: Database.Database;
let limits: typeof import("@/lib/rate-limit");

beforeAll(async () => {
  sqlite = new Database(process.env.PYLABS_DB);
  applyLocalMigrations(sqlite);
  limits = await import("@/lib/rate-limit");
});
afterAll(async () => {
  (await import("@/db/client")).closeLocalDb();
  sqlite.close();
  rmSync(directory, { recursive: true, force: true });
});

describe("admin/files/notifications/timer budgets", () => {
  it("admits then exhausts each new budget (fail-closed, distributed)", async () => {
    const cases = [
      { action: "admin", budget: 120 },
      { action: "files", budget: 300 },
      { action: "notifications", budget: 120 },
      { action: "timer", budget: 60 },
    ] as const;
    for (const [index, { action, budget }] of cases.entries()) {
      // One account bucket per action: the first `budget` attempts pass, the
      // rest are denied. A distinct IP per action keeps the ip leg out of it.
      const id = `budget-probe-${action}`;
      const ip = new Headers({ "cf-connecting-ip": `10.9.${index}.9` });
      const results: boolean[] = [];
      for (let n = 0; n < budget + 2; n++) {
        results.push(await limits.enforceRateLimit(action, id, ip));
      }
      expect(results.slice(0, budget).every(Boolean)).toBe(true);
      expect(results.slice(budget).every((allowed) => !allowed)).toBe(true);
    }
  });
});
