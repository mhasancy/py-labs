import { readFileSync } from "node:fs";
import { describe, expect, it } from "vite-plus/test";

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
  it("keeps client budgets and server requirement in agreement (central study-time config)", () => {
    const service = readFileSync(new URL("../src/lib/xp/service.ts", import.meta.url), "utf8");
    const cheatsheet = readFileSync(
      new URL("../src/components/cheatsheet-timer.tsx", import.meta.url),
      "utf8",
    );
    const docs = readFileSync(new URL("../src/components/docs-client.tsx", import.meta.url), "utf8");
    // Every duration comes from src/lib/xp/study-time.ts; no copy may drift.
    expect(service).toContain("timerRequiredSeconds(timerKey)");
    expect(cheatsheet).toContain('timerRequiredSeconds("cheatsheet")');
    expect(docs).toContain('timerRequiredSeconds("docs")');
    for (const source of [service, cheatsheet, docs]) expect(source).not.toMatch(/requiredSeconds:\s*\d|Math\.min\(baseSeconds/);
    expect(cheatsheet).toContain("studyTimeLabel(REQUIRED_SECONDS)} active study");
    expect(docs).toContain("Documentation Study ({studyTimeLabel(DOCS_SECONDS)})");
  });
});
