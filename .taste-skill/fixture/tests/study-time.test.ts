import { describe, expect, it } from "vite-plus/test";
import {
  lessonRequiredSeconds,
  studyTimeLabel,
  timerRequiredSeconds,
} from "@/lib/xp/study-time";

describe("central study-time config", () => {
  it("fixes every lesson at 3 minutes regardless of listed reading time", () => {
    expect(lessonRequiredSeconds()).toBe(3 * 60);
  });

  it("fixes cheatsheet and docs timers at 2 minutes", () => {
    expect(timerRequiredSeconds("cheatsheet")).toBe(2 * 60);
    expect(timerRequiredSeconds("docs")).toBe(2 * 60);
  });

  it("labels durations for the timer text", () => {
    expect(studyTimeLabel(180)).toBe("3 min");
    expect(studyTimeLabel(45)).toBe("45 sec");
    expect(studyTimeLabel(150)).toBe("2.5 min");
  });
});
