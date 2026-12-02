/** Deploy applies expand migrations before the Worker and contract migrations after it. */
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vite-plus/test";
import { CONTRACT_MIGRATIONS, parsePendingMigrations, planMigrations } from "../script/deploy-migrations.mjs";

const WRANGLER_PENDING = `
Resource location: remote

Migrations to be applied:
┌────────────────────────────┐
│ Name                       │
├────────────────────────────┤
│ 0029_drop_study_timers.sql │
└────────────────────────────┘`;

describe("parsePendingMigrations", () => {
  it("reads the wrangler table in order", () => {
    expect(parsePendingMigrations(WRANGLER_PENDING)).toEqual(["0029_drop_study_timers.sql"]);
    expect(parsePendingMigrations("│ 0030_xp_ledger.sql │\n│ 0031_seasons.sql │")).toEqual(["0030_xp_ledger.sql", "0031_seasons.sql"]);
  });

  it("returns nothing when wrangler reports no pending migrations", () => {
    expect(parsePendingMigrations("✅ No migrations to apply!")).toEqual([]);
  });

  it("fails closed on output it cannot read", () => {
    expect(() => parsePendingMigrations("✘ [ERROR] Authentication error")).toThrow(/pending migration list/);
  });
});

describe("planMigrations", () => {
  it("does nothing with no pending migrations", () => {
    expect(planMigrations([])).toEqual({ phase: "none", migrations: [], archiveTables: [] });
  });

  it("applies expand migrations before the deploy", () => {
    expect(planMigrations(["0030_xp_ledger.sql"])).toEqual({ phase: "before-deploy", migrations: ["0030_xp_ledger.sql"], archiveTables: [] });
  });

  it("applies 0029 after the deploy and archives both timer tables first", () => {
    expect(planMigrations(["0029_drop_study_timers.sql"])).toEqual({
      phase: "after-deploy",
      migrations: ["0029_drop_study_timers.sql"],
      archiveTables: ["user_timer_records", "user_lesson_timer_off"],
    });
  });

  it("refuses to mix contract and expand migrations in one deploy", () => {
    expect(() => planMigrations(["0029_drop_study_timers.sql", "0030_xp_ledger.sql"])).toThrow(/mix contract/);
  });
});

describe("CONTRACT_MIGRATIONS", () => {
  it("names real migrations whose archived tables they drop", () => {
    const files = new Set(readdirSync("migrations"));
    for (const [name, tables] of Object.entries(CONTRACT_MIGRATIONS)) {
      expect(files.has(name)).toBe(true);
      const sql = readFileSync(`migrations/${name}`, "utf8");
      for (const table of tables) expect(sql).toContain(`DROP TABLE IF EXISTS ${table}`);
    }
  });
});
