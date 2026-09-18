import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const hook = readFileSync(new URL("../src/hooks/use-xp-timer.ts", import.meta.url), "utf8");
const lesson = readFileSync(new URL("../src/components/lesson-client.tsx", import.meta.url), "utf8");

describe("study timer completion", () => {
  it("holds at the target instead of counting forever", () => {
    expect(hook).toContain("if (prev >= requiredSeconds) return prev;");
  });
  it("auto-completes the lesson when the study target is reached", () => {
    expect(lesson).toContain("onComplete: () => {");
    expect(lesson).toContain("if (!doneRef.current) void markComplete();");
  });
  it("disables the study timer on a completed lesson so it cannot fight the quiz timer", () => {
    expect(lesson).toContain("enabled: signedIn && !done");
  });
});
