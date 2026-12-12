import { describe, expect, it } from "vite-plus/test";
import { ACHIEVEMENTS, type AchievementStats } from "@/lib/achievements";
import { freezeReadyText, recentCoveredDay, replayStreak, shiftDay, weekdayName, type FreezeState } from "@/lib/streak";

const start = "2026-11-01";
const fresh = (over: Partial<FreezeState> = {}): FreezeState => ({ available: 0, usedDates: [], checkedDay: shiftDay(start, -1), runDays: 0, ...over });
/** Active days as offsets from `start`. */
const days = (...offsets: number[]) => new Set(offsets.map((offset) => shiftDay(start, offset)));
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, index) => from + index);

describe("streak freezes (WI-23)", () => {
  it("resets after one missed day when no freeze is held", () => {
    const result = replayStreak(fresh(), days(0, 1, 2, 4), shiftDay(start, 4));
    expect(result.streak).toBe(1);
    expect(result.state.usedDates).toEqual([]);
  });

  it("bridges one missed day with one freeze, and the covered day counts", () => {
    const result = replayStreak(fresh({ available: 1 }), days(0, 1, 2, 4), shiftDay(start, 4));
    expect(result.streak).toBe(5);
    expect(result.state.available).toBe(0);
    expect(result.state.usedDates).toEqual([shiftDay(start, 3)]);
  });

  it("covers yesterday on the first read after it was missed, before today is active", () => {
    const today = shiftDay(start, 4);
    const result = replayStreak(fresh({ available: 1 }), days(0, 1, 2), today);
    expect(result.streak).toBe(4);
    expect(recentCoveredDay(result.state, today, result.streak)).toBe(shiftDay(start, 3));
    // Missing today too makes two days in a row: the run ends and the freeze comes back.
    const next = replayStreak(result.state, new Set(), shiftDay(start, 5));
    expect(next.streak).toBe(0);
    expect(next.state.available).toBe(1);
    expect(next.state.usedDates).toEqual([]);
  });

  it("ends the run after two missed days even with two freezes, and keeps both", () => {
    const result = replayStreak(fresh({ available: 2 }), days(0, 1, 2, 5), shiftDay(start, 5));
    expect(result.streak).toBe(1);
    expect(result.state.available).toBe(2);
    expect(result.state.usedDates).toEqual([]);
  });

  it("earns one freeze every 7 days in a row and stops at 2", () => {
    const week = replayStreak(fresh(), days(...range(0, 7)), shiftDay(start, 7));
    expect(week.state.available).toBe(1);
    const three = replayStreak(fresh(), days(...range(0, 21)), shiftDay(start, 21));
    expect(three.streak).toBe(22);
    expect(three.state.available).toBe(2);
  });

  it("gives the same result whether the days are replayed at once or one read a day", () => {
    const active = days(...range(0, 9), ...range(11, 20));
    const once = replayStreak(fresh(), active, shiftDay(start, 20));
    let state = fresh();
    let daily = replayStreak(state, active, start);
    for (let offset = 1; offset <= 20; offset += 1) {
      daily = replayStreak(state, active, shiftDay(start, offset));
      state = daily.state;
    }
    expect(daily.streak).toBe(once.streak);
    expect(daily.state).toEqual(once.state);
    expect(once.state.usedDates).toEqual([shiftDay(start, 10)]);
  });

  it("counts a covered day toward streak-30", () => {
    // Day 7 earns a freeze; day 15 is missed and covered; the run reaches 30 on day 29.
    const result = replayStreak(fresh(), days(...range(0, 14), ...range(16, 29)), shiftDay(start, 29));
    expect(result.streak).toBe(30);
    expect(result.state.usedDates).toEqual([shiftDay(start, 15)]);
    const stats = { streak: result.streak } as AchievementStats;
    expect(ACHIEVEMENTS.find((badge) => badge.code === "streak-30")?.earned(stats)).toBe(true);
  });

  it("reports nothing changed when the same day is read twice", () => {
    const first = replayStreak(fresh(), days(0, 1), shiftDay(start, 1));
    const again = replayStreak(first.state, days(0, 1), shiftDay(start, 1));
    expect(first.changed).toBe(true);
    expect(again.changed).toBe(false);
    expect(again.streak).toBe(2);
  });

  it("words the dashboard lines", () => {
    expect(freezeReadyText(0)).toBeNull();
    expect(freezeReadyText(1)).toBe("1 streak freeze ready");
    expect(freezeReadyText(2)).toBe("2 streak freezes ready");
    expect(weekdayName("2026-12-08")).toBe("Tuesday");
    expect(recentCoveredDay({ usedDates: ["2026-11-01"] }, "2026-12-08", 40)).toBeNull();
    expect(recentCoveredDay({ usedDates: ["2026-12-06"] }, "2026-12-08", 1)).toBeNull();
    expect(recentCoveredDay({ usedDates: ["2026-12-06"] }, "2026-12-08", 3)).toBe("2026-12-06");
  });
});
