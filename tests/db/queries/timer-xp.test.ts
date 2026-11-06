import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it, vi } from "vite-plus/test";
import { queryFixture } from "./fixture";
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
let signedIn = 1;
vi.mock("@/lib/session", () => ({ currentUser: async () => ({ id: signedIn, username: `learner${signedIn}`, role: "learner" }) }));
const storage = mkdtempSync(join(tmpdir(), "pylabs-timer-storage-"));
process.env.STORAGE_DIR = storage;
const fixture = queryFixture("timer-xp");
const { submitTimerCompletion } = await import("@/app/actions/timer");
const { recordTimerCompletion } = await import("@/lib/xp/service");
const analytics = await import("@/db/queries/analytics");
afterAll(async () => {
  await fixture.close();
  rmSync(storage, { recursive: true, force: true });
});

const writes = (userId: number) => fixture.sqlite.prepare(
  `SELECT (SELECT COUNT(*) FROM user_timer_records WHERE user_id = ?) + (SELECT COUNT(*) FROM user_xp_events WHERE user_id = ?) AS n`,
).get(userId, userId) as { n: number };

describe("timer XP award boundary (SEC-1)", () => {
  it("refuses invented timer keys at the action and the award path without writing anything", async () => {
    signedIn = 1;
    for (const key of ["leaderboard-1", "lesson", "docs ", ""]) {
      expect(await submitTimerCompletion(key as never, 180)).toEqual({ ok: false, xpAwarded: 0, message: "Unknown timer submission." });
      expect(await recordTimerCompletion(1, key as never, 180)).toEqual({ awarded: false, xpAwarded: 0 });
    }
    expect(writes(1).n).toBe(0);
    expect(await analytics.getUserTotalXP(1)).toBe(0);
  });
  it("rejects unbounded, fractional and non-finite active seconds", async () => {
    signedIn = 2;
    for (const seconds of [-1, 180.5, 3_601, 1e9, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect((await submitTimerCompletion("docs", seconds)).ok).toBe(false);
      expect(await recordTimerCompletion(2, "docs", seconds)).toEqual({ awarded: false, xpAwarded: 0 });
    }
    expect(writes(2).n).toBe(0);
  });
  it("still awards each legitimate timer exactly once", async () => {
    signedIn = 3;
    expect(await submitTimerCompletion("docs", 180)).toEqual({ ok: true, xpAwarded: 5 });
    expect(await submitTimerCompletion("docs", 180)).toEqual({ ok: true, xpAwarded: 0 });
    expect(await submitTimerCompletion("cheatsheet", 180)).toEqual({ ok: true, xpAwarded: 3 });
    expect(await submitTimerCompletion("cheatsheet", 179)).toEqual({ ok: true, xpAwarded: 0 });
    expect(await analytics.getUserTotalXP(3)).toBe(8);
  });
});
