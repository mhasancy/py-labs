import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeAll, describe, expect, it, vi } from "vite-plus/test";
import Database from "better-sqlite3";
import { applyLocalMigrations } from "../script/migrations";

// Isolated temp database for this file.
process.env.PYLABS_DB = join(mkdtempSync(join(tmpdir(), "pylabs-name-reward-")), "test.db");
vi.mock("server-only", () => ({}));

let sqlite: Database.Database;
let xp: typeof import("@/lib/xp/service");

const MEANINGFUL = "Maria Garcia";
// Allowed after confirmation but not meaningful: it lacks a last name.
const NOT_MEANINGFUL = "Alexandra";

function addUser(id: number) {
  sqlite
    .prepare(
      `INSERT INTO users (id, email, username, name, password_hash, role, active, created_at)
       VALUES (?, ?, ?, ?, 'hash', 'learner', 1, ?)`,
    )
    .run(id, `learner${id}@example.invalid`, `learner${id}`, "Learner", Date.now());
}

const events = (userId: number, source: string) =>
  sqlite.prepare("SELECT amount FROM user_xp_events WHERE user_id = ? AND source = ?").all(userId, source) as { amount: number }[];
const state = (userId: number) =>
  sqlite.prepare("SELECT is_meaningful, meaningful_reward_granted FROM user_name_penalties WHERE user_id = ?").get(userId) as
    | { is_meaningful: number; meaningful_reward_granted: number }
    | undefined;

beforeAll(async () => {
  sqlite = new Database(process.env.PYLABS_DB);
  applyLocalMigrations(sqlite);
  xp = await import("@/lib/xp/service");
});

describe("meaningful-name reward (F014)", () => {
  it("pays the +20 once when two saves race", async () => {
    addUser(201);
    const results = await Promise.all([
      xp.checkAndApplyNameChange(201, { name: MEANINGFUL }),
      xp.checkAndApplyNameChange(201, { name: MEANINGFUL }),
    ]);
    expect(results.map((result) => result.xpDelta).sort()).toEqual([0, 20]);
    expect(events(201, "name_reward")).toEqual([{ amount: 20 }]);
    expect(state(201)).toEqual({ is_meaningful: 1, meaningful_reward_granted: 1 });
  });

  it("does not pay it again after a penalized name is replaced", async () => {
    addUser(202);
    expect((await xp.checkAndApplyNameChange(202, { name: MEANINGFUL })).xpDelta).toBe(20);

    const penalized = await xp.checkAndApplyNameChange(202, { name: NOT_MEANINGFUL, forceProceed: true });
    expect(penalized).toMatchObject({ ok: true, meaningful: false });
    expect(penalized.xpDelta).toBeLessThan(0);
    expect(state(202)).toEqual({ is_meaningful: 0, meaningful_reward_granted: 1 });

    const restored = await xp.checkAndApplyNameChange(202, { name: MEANINGFUL });
    expect(restored).toMatchObject({ ok: true, meaningful: true, xpDelta: 0 });
    expect(state(202)).toEqual({ is_meaningful: 1, meaningful_reward_granted: 1 });
    expect(events(202, "name_reward")).toHaveLength(1);
  });

  it("a first penalized name leaves the reward unclaimed", async () => {
    addUser(203);
    await xp.checkAndApplyNameChange(203, { name: NOT_MEANINGFUL, forceProceed: true });
    expect(state(203)).toEqual({ is_meaningful: 0, meaningful_reward_granted: 0 });
    expect((await xp.checkAndApplyNameChange(203, { name: MEANINGFUL })).xpDelta).toBe(20);
  });
});

describe("daily non-meaningful name penalty", () => {
  const DAY = 86_400_000;
  const dailyPenalties = (userId: number) => events(userId, "name_daily_penalty");

  it("charges -5 once per UTC day, starting the day after the change", async () => {
    addUser(301);
    await xp.checkAndApplyNameChange(301, { name: NOT_MEANINGFUL, forceProceed: true });
    const { last_penalized_day: changeDay } = sqlite
      .prepare("SELECT last_penalized_day FROM user_name_penalties WHERE user_id = ?")
      .get(301) as { last_penalized_day: string };
    const now = Date.parse(`${changeDay}T12:00:00Z`);

    await xp.applyDailyNamePenalties(now);
    expect(dailyPenalties(301)).toEqual([]);

    const [first, second] = await Promise.all([xp.applyDailyNamePenalties(now + DAY), xp.applyDailyNamePenalties(now + DAY)]);
    expect(first + second).toBe(1);
    expect(dailyPenalties(301)).toEqual([{ amount: -5 }]);

    await xp.applyDailyNamePenalties(now + DAY + 3_600_000);
    await xp.applyDailyNamePenalties(now + 2 * DAY);
    expect(dailyPenalties(301)).toEqual([{ amount: -5 }, { amount: -5 }]);
  });

  it("stops once a meaningful name is set and skips inactive accounts", async () => {
    addUser(302);
    addUser(303);
    await xp.checkAndApplyNameChange(302, { name: NOT_MEANINGFUL, forceProceed: true });
    await xp.checkAndApplyNameChange(303, { name: NOT_MEANINGFUL, forceProceed: true });
    await xp.checkAndApplyNameChange(302, { name: MEANINGFUL });
    sqlite.prepare("UPDATE users SET active = 0 WHERE id = ?").run(303);

    await xp.applyDailyNamePenalties(Date.now() + 3 * DAY);
    expect(dailyPenalties(302)).toEqual([]);
    expect(dailyPenalties(303)).toEqual([]);
  });

  it("never takes total XP below zero", async () => {
    addUser(304);
    await xp.checkAndApplyNameChange(304, { name: NOT_MEANINGFUL, forceProceed: true });
    await xp.applyDailyNamePenalties(Date.now() + 5 * DAY);
    const stats = sqlite.prepare("SELECT xp FROM user_learning_stats WHERE user_id = ?").get(304) as { xp: number } | undefined;
    expect(stats?.xp ?? 0).toBe(0);
  });
});
