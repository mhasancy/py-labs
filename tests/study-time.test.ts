import { afterEach, describe, expect, it } from "vitest";
import {
  lessonRequiredSeconds,
  studyTimeLabel,
  studyTimerMaxSeconds,
  timerRequiredSeconds,
} from "@/lib/xp/study-time";

const KEY = "NEXT_PUBLIC_STUDY_TIMER_MAX_SECONDS";
afterEach(() => { delete process.env[KEY]; });

describe("central study-time config", () => {
  it("caps every target at 180 seconds by default, as before", () => {
    expect(studyTimerMaxSeconds()).toBe(180);
    expect(timerRequiredSeconds("cheatsheet")).toBe(180);
    expect(timerRequiredSeconds("docs")).toBe(180);
    expect(lessonRequiredSeconds(12)).toBe(180);
    expect(lessonRequiredSeconds(1)).toBe(60);
  });

  it("uses the full targets when the cap is 0", () => {
    process.env[KEY] = "0";
    expect(timerRequiredSeconds("cheatsheet")).toBe(300);
    expect(timerRequiredSeconds("docs")).toBe(600);
    expect(lessonRequiredSeconds(12)).toBe(11 * 60); // 90% of 12 minutes, rounded up
    expect(lessonRequiredSeconds(undefined)).toBe(5 * 60);
  });

  it("accepts a custom cap and ignores unreadable values", () => {
    process.env[KEY] = "120";
    expect(timerRequiredSeconds("docs")).toBe(120);
    for (const bad of ["abc", "-5", "10", "99999", "1.5"]) {
      process.env[KEY] = bad;
      expect(studyTimerMaxSeconds()).toBe(180);
    }
  });

  it("labels durations for the timer text", () => {
    expect(studyTimeLabel(180)).toBe("3 min");
    expect(studyTimeLabel(45)).toBe("45 sec");
    expect(studyTimeLabel(150)).toBe("2.5 min");
  });
});
