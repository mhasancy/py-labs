/**
 * XP_SEASONS_PLAN.md phase X5, pure rules: the level curve, season badge
 * tiers and which board /leaderboard shows for a query string.
 */
import { describe, expect, it } from "vite-plus/test";
import { levelForXp, levelProgress, levelUpBetween, xpForLevel } from "@/lib/xp/levels";
import { seasonBadgeTier } from "@/lib/xp/badges";
import { ALL_TIME, CLOSING_WINDOW_MS, leaderboardHref, leaderboardView, seasonOptions } from "@/lib/leaderboard-view";
import { parseSeasonId } from "@/lib/xp/seasons";

describe("levels", () => {
  it("follows 25 * n * (n + 1): level 1 at 50, level 5 at 750, level 10 at 2,750", () => {
    expect([1, 5, 10].map(xpForLevel)).toEqual([50, 750, 2750]);
    expect(xpForLevel(0)).toBe(0);
  });

  it("places every total on the right level, on and around each line", () => {
    expect(levelForXp(0)).toBe(0);
    expect(levelForXp(49)).toBe(0);
    for (let level = 1; level <= 200; level += 1) {
      const line = xpForLevel(level);
      expect(levelForXp(line - 1), `${line - 1}`).toBe(level - 1);
      expect(levelForXp(line), `${line}`).toBe(level);
    }
    expect(levelForXp(Number.NaN)).toBe(0);
    expect(levelForXp(-10)).toBe(0);
  });

  it("reports the way to the next level", () => {
    expect(levelProgress(0)).toEqual({ level: 0, xp: 0, floor: 0, next: 50, toNext: 50, percent: 0 });
    expect(levelProgress(200)).toEqual({ level: 2, xp: 200, floor: 150, next: 300, toNext: 100, percent: 33 });
    expect(levelProgress(300).percent).toBe(0);
  });

  it("names the level reached only when an award crosses a line", () => {
    expect(levelUpBetween(40, 5)).toBeNull();
    expect(levelUpBetween(45, 5)).toBe(1);
    expect(levelUpBetween(140, 200)).toBe(3);
    expect(levelUpBetween(100, 0)).toBeNull();
    expect(levelUpBetween(100, -50)).toBeNull();
  });
});

describe("season badge tiers", () => {
  it("gives top 3, then top 10, then top 10% of the board", () => {
    expect([1, 2, 3].map((rank) => seasonBadgeTier(rank, 5))).toEqual(["top3", "top3", "top3"]);
    expect([4, 10].map((rank) => seasonBadgeTier(rank, 10))).toEqual(["top10", "top10"]);
    expect(seasonBadgeTier(11, 100)).toBeNull();
    expect(seasonBadgeTier(11, 101)).toBe("top10pct");
    expect(seasonBadgeTier(25, 250)).toBe("top10pct");
    expect(seasonBadgeTier(26, 250)).toBeNull();
  });

  it("refuses ranks that cannot exist and never lets a small size loosen the line", () => {
    expect(seasonBadgeTier(0, 10)).toBeNull();
    expect(seasonBadgeTier(1.5, 10)).toBeNull();
    // A size below the rank is treated as the rank itself.
    expect(seasonBadgeTier(11, 1)).toBeNull();
  });
});

describe("leaderboard view", () => {
  const now = Date.UTC(2027, 5, 10); // 2027-S2
  const courses = [{ id: "python-from-scratch-v1", name: "Legacy" }];
  const view = (params: Record<string, string | string[]>, closed: string[] = []) =>
    leaderboardView(params, { now, closedSeasonIds: closed, courses });

  it("opens on the current season across all courses", () => {
    expect(view({})).toMatchObject({ kind: "live", courseId: null, season: parseSeasonId("2027-S2") });
  });

  it("shows a closed season's final standings, a course board and the all-time board", () => {
    expect(view({ season: "2027-S1", course: "python-from-scratch-v1" }, ["2027-S1"])).toMatchObject({
      kind: "final",
      courseId: "python-from-scratch-v1",
      season: parseSeasonId("2027-S1"),
    });
    expect(view({ season: ALL_TIME, course: "python-from-scratch-v1" })).toMatchObject({ kind: "all-time", season: null, courseId: null });
  });

  it("falls back to the default board for anything it does not offer", () => {
    for (const params of [{ season: "2019-S1" }, { season: "2027-S3" }, { season: "garbage" }, { season: ["2027-S2", "x"] }]) {
      expect(view(params).season?.id, JSON.stringify(params)).toBe("2027-S2");
    }
    expect(view({ course: "python-foundations-v1" }).courseId).toBeNull();
  });

  it("keeps an ended season that is still closing for a week, as a live board", () => {
    const justAfter = Date.UTC(2027, 4, 2);
    expect(seasonOptions(justAfter, []).map((option) => [option.value, option.kind])).toEqual([
      ["2027-S2", "live"],
      ["2027-S1", "live"],
      [ALL_TIME, "all-time"],
    ]);
    const closedSince = parseSeasonId("2027-S1")!.endsAt + CLOSING_WINDOW_MS;
    expect(seasonOptions(closedSince, []).map((option) => option.value)).toEqual(["2027-S2", ALL_TIME]);
    expect(seasonOptions(justAfter, ["2027-S1"]).map((option) => option.kind)).toEqual(["live", "final", "all-time"]);
  });

  it("links the default board as the bare path and drops the course on all time", () => {
    expect(leaderboardHref({ season: "2027-S2", courseId: null }, now)).toBe("/leaderboard");
    expect(leaderboardHref({ season: "2027-S1", courseId: "c1" }, now)).toBe("/leaderboard?season=2027-S1&course=c1");
    expect(leaderboardHref({ season: ALL_TIME, courseId: "c1" }, now)).toBe("/leaderboard?season=all-time");
    expect(leaderboardHref({ season: "2027-S2", courseId: "c1" }, now)).toBe("/leaderboard?course=c1");
  });
});
