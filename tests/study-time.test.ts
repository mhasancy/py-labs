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
  it("caps every target at 30 seconds by default in development", () => {
    expect(studyTimerMaxSeconds()).toBe(30);
    expect(timerRequiredSeconds("cheatsheet")).toBe(30);
    expect(timerRequiredSeconds("docs")).toBe(30);
    expect(lessonRequiredSeconds(12)).toBe(30);
    expect(lessonRequiredSeconds(1)).toBe(30);
  });

  it("uses the full targets when the cap is 0", () => {
    process.env[KEY] = "0";
    expect(timerRequiredSeconds("cheatsheet")).toBe(120);
    expect(timerRequiredSeconds("docs")).toBe(120);
    expect(lessonRequiredSeconds(12)).toBe(11 * 60); // 90% of 12 minutes, rounded up
    expect(lessonRequiredSeconds(undefined)).toBe(5 * 60);
  });

  it("accepts a custom cap and ignores unreadable values", () => {
    process.env[KEY] = "120";
    expect(timerRequiredSeconds("docs")).toBe(120);
    for (const bad of ["abc", "-5", "10", "99999", "1.5"]) {
      process.env[KEY] = bad;
      expect(studyTimerMaxSeconds()).toBe(30);
    }
  });

  it("labels durations for the timer text", () => {
    expect(studyTimeLabel(180)).toBe("3 min");
    expect(studyTimeLabel(45)).toBe("45 sec");
    expect(studyTimeLabel(150)).toBe("2.5 min");
  });
});
