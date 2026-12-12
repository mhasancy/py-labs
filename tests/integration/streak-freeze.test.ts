import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { afterAll, beforeAll, describe, expect, it, vi } from "vite-plus/test";
import { applyLocalMigrations } from "../../script/migrations";

vi.mock("server-only", () => ({}));
const directory = mkdtempSync(join(tmpdir(), "pylabs-streak-freeze-"));
process.env.PYLABS_DB = join(directory, "test.db");
let sqlite: Database.Database;
let client: typeof import("@/db/client");
let queries: typeof import("@/db/summary-queries");

const DAY_MS = 86_400_000;
const first = Date.parse("2026-11-02T09:00:00Z");
const dayOf = (index: number) => new Date(first + index * DAY_MS).toISOString().slice(0, 10);
const at = (index: number) => first + index * DAY_MS;
const freezeRow = (userId: number) => sqlite.prepare(
  "SELECT available,used_dates AS usedDates,checked_day AS checkedDay,run_days AS runDays,updated_at AS updatedAt FROM streak_freezes WHERE user_id=?",
).get(userId) as { available: number; usedDates: string; checkedDay: string; runDays: number; updatedAt: number } | undefined;
function active(userId: number, index: number) {
  sqlite.prepare("INSERT INTO user_daily_activity(user_id,day,lessons) VALUES(?,?,1) ON CONFLICT(user_id,day) DO UPDATE SET lessons=lessons+1").run(userId, dayOf(index));
}

beforeAll(async () => {
  sqlite = new Database(process.env.PYLABS_DB);
  applyLocalMigrations(sqlite);
  client = await import("@/db/client");
  queries = await import("@/db/summary-queries");
  const user = sqlite.prepare("INSERT INTO users(id,email,username,name,password_hash,created_at) VALUES(?,?,?,?,'',?)");
  user.run(1, "daily@example.invalid", "daily_reader", "Daily", first);
  user.run(2, "absent@example.invalid", "absent_reader", "Absent", first);
  user.run(3, "new@example.invalid", "new_reader", "New", first);
});
afterAll(() => { client.closeLocalDb(); sqlite.close(); rmSync(directory, { recursive: true, force: true }); });

describe("streak freezes on a stored 10-day history (WI-23)", () => {
  it("earns a freeze on day 7, covers the missed day 8 and keeps the run going", async () => {
    // Active days 0 to 6 and 8 to 9; day 7 is missed. Read once on each day, after any activity.
    const seen: number[] = [];
    for (let index = 0; index <= 9; index += 1) {
      if (index !== 7) active(1, index);
      seen.push((await queries.getStreakDetails(1, at(index))).streak);
    }
    expect(seen).toEqual([1, 2, 3, 4, 5, 6, 7, 7, 9, 10]);
    const details = await queries.getStreakDetails(1, at(9));
    expect(details).toEqual({ streak: 10, freezes: 0, coveredDay: dayOf(7) });
    expect(freezeRow(1)).toMatchObject({ available: 0, usedDates: JSON.stringify([dayOf(7)]), checkedDay: dayOf(8), runDays: 9 });
  });

  it("writes at most once a day: a second read the same day changes nothing", async () => {
    const before = freezeRow(1);
    expect(await queries.getCurrentStreak(1, at(9) + 3_600_000)).toBe(10);
    expect(freezeRow(1)).toEqual(before);
  });

  it("gives the same answer when nobody read the streak during the 10 days", async () => {
    for (let index = 0; index <= 9; index += 1) if (index !== 7) active(2, index);
    // The first read sees the history only, so no freeze had been earned before day 7.
    expect(await queries.getStreakDetails(2, at(9))).toEqual({ streak: 2, freezes: 0, coveredDay: null });
  });

  it("ends the run after two missed days, freeze or not", async () => {
    expect(await queries.getStreakDetails(1, at(12))).toEqual({ streak: 0, freezes: 0, coveredDay: null });
    expect(freezeRow(1)).toMatchObject({ runDays: 0, checkedDay: dayOf(11) });
  });

  it("stores nothing for a learner with no run, and the row leaves with the account", async () => {
    expect(await queries.getStreakDetails(3, at(9))).toEqual({ streak: 0, freezes: 0, coveredDay: null });
    expect(freezeRow(3)).toBeUndefined();
    sqlite.prepare("DELETE FROM users WHERE id=1").run();
    expect(freezeRow(1)).toBeUndefined();
  });
});
