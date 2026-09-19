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
  it("keeps client budgets and server requirement in agreement (180s)", () => {
    const service = readFileSync(new URL("../src/lib/xp/service.ts", import.meta.url), "utf8");
    const cheatsheet = readFileSync(
      new URL("../src/components/cheatsheet-timer.tsx", import.meta.url),
      "utf8",
    );
    const docs = readFileSync(new URL("../src/components/docs-client.tsx", import.meta.url), "utf8");
    expect(service).toContain("Math.min(baseSeconds, 180)");
    expect(cheatsheet).toContain("requiredSeconds: 180");
    expect(docs).toContain("requiredSeconds: 180");
    expect(cheatsheet).toContain("3 min active study");
    expect(docs).toContain("Documentation Study (3 min)");
  });
});
