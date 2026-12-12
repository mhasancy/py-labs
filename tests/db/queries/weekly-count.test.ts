import { afterAll, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { readFileSync } from "node:fs";
import { queryFixture } from "./fixture";
import { weeklyCountLine, weeklyCountMinimum } from "@/lib/weekly-count";
vi.mock("server-only", () => ({}));
const fixture = queryFixture("weekly-count");
const analytics = await import("@/db/queries/analytics");
afterAll(() => fixture.close());

const DAY = 86_400_000;
const at = Date.UTC(2026, 11, 12, 15, 0, 0);
const day = (offset: number) => new Date(at - offset * DAY).toISOString().slice(0, 10);
function stats(date: string, lessons: number) {
  fixture.sqlite
    .prepare(`INSERT OR REPLACE INTO daily_activity_stats(date,active_users,new_users,completions,total_xp,files,lessons,quizzes,exercises,updated_at) VALUES (?,1,0,?,0,0,?,0,0,?)`)
    .run(date, lessons, lessons, at);
}

describe("weekly lesson count on Home (WI-9c)", () => {
  beforeEach(() => {
    fixture.sqlite.prepare("DELETE FROM daily_activity_stats").run();
    analytics.resetWeeklyCountCache();
  });

  it("is off unless the setting is a whole number of at least 1", () => {
    for (const off of [undefined, "", " ", "0", "-5", "abc", "12.5", "1e3", "99999999"]) expect(weeklyCountMinimum(off), String(off)).toBeNull();
    expect(weeklyCountMinimum("500")).toBe(500);
    expect(weeklyCountMinimum(" 1 ")).toBe(1);
  });

  it("shows the sentence only at or above the minimum", () => {
    expect(weeklyCountLine(1234, null)).toBeNull();
    expect(weeklyCountLine(499, 500)).toBeNull();
    expect(weeklyCountLine(500, 500)).toBe("500 lessons completed on PyLabs in the last 7 days.");
    expect(weeklyCountLine(1234, 500)).toBe("1,234 lessons completed on PyLabs in the last 7 days.");
    expect(weeklyCountLine(1, 1)).toBe("1 lesson completed on PyLabs in the last 7 days.");
    expect(weeklyCountLine(Number.NaN, 1)).toBeNull();
  });

  it("adds the last seven UTC days, today included, and nothing older", async () => {
    for (let offset = 0; offset <= 8; offset++) stats(day(offset), 100 + offset);
    // Days 0 to 6: 100 + 101 + ... + 106.
    expect(await analytics.weeklyLessonCompletions(at)).toBe(721);
  });

  it("reads through the display read session and reuses the count for ten minutes", async () => {
    const client = await import("@/db/client");
    const replicaGet = vi.spyOn(client, "rawReadGet");
    const primaryGet = vi.spyOn(client, "rawGet");
    try {
      stats(day(0), 40);
      expect(await analytics.weeklyLessonCompletions(at)).toBe(40);
      stats(day(1), 60);
      expect(await analytics.weeklyLessonCompletions(at + analytics.WEEKLY_COUNT_TTL - 1)).toBe(40);
      expect(replicaGet).toHaveBeenCalledTimes(1);
      expect(primaryGet).not.toHaveBeenCalled();
      expect(await analytics.weeklyLessonCompletions(at + analytics.WEEKLY_COUNT_TTL)).toBe(100);
      expect(replicaGet).toHaveBeenCalledTimes(2);
    } finally {
      replicaGet.mockRestore();
      primaryGet.mockRestore();
    }
  });

  it("is zero with no summary rows", async () => {
    expect(await analytics.weeklyLessonCompletions(at)).toBe(0);
  });

  it("shows from 500 in every deployed environment (owner, 2026-12-12) and skips the read while off", () => {
    const wrangler = readFileSync("wrangler.jsonc", "utf8");
    const settings = [...wrangler.matchAll(/"HOME_WEEKLY_COUNT_MIN":\s*"([^"]*)"/g)].map((match) => match[1]);
    expect(settings.length).toBeGreaterThanOrEqual(2);
    for (const value of settings) expect(weeklyCountMinimum(value)).toBe(500);
    expect(weeklyCountLine(499, 500)).toBeNull();
    const page = readFileSync("src/app/page.tsx", "utf8");
    expect(page).toMatch(/weeklyMinimum === null \? null : weeklyCountLine\(await weeklyLessonCompletions\(\)/);
  });
});
