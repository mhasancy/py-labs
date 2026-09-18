import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const quiz = readFileSync(new URL("../src/components/quiz.tsx", import.meta.url), "utf8");
const runner = readFileSync(new URL("../src/components/quiz-runner.tsx", import.meta.url), "utf8");
const xpPage = readFileSync(new URL("../src/app/xp/page.tsx", import.meta.url), "utf8");
const docs = readFileSync(new URL("../src/components/docs-client.tsx", import.meta.url), "utf8");

describe("quiz economy copy matches the atomic finalization rules", () => {
  it("states improved-answer awards, not per-correct/perfect-10 math", () => {
    for (const file of [quiz, runner]) {
      expect(file).toContain("+5 XP per improved");
      expect(file).toContain("+15 XP first perfect");
      expect(file).not.toContain("+2 XP correct");
    }
    expect(xpPage).toContain("+5 XP");
    expect(xpPage).toContain("beats your previous best");
    expect(xpPage).toContain("+15 XP");
    expect(xpPage).toContain("no separate exam bonus");
    expect(xpPage).not.toContain("+2 XP</Badge>");
    expect(docs).toContain("Per Improved");
    expect(docs).toContain("First Perfect");
    expect(docs).not.toContain("Per Correct");
    expect(docs).not.toContain("100% Bonus");
  });
  it("states the real 30-second per-question budget", () => {
    expect(runner).toContain("30 seconds per question");
    expect(runner).not.toContain("1 min per question");
    expect(docs).toContain("30 sec / question");
    expect(docs).toContain("30 Qs");
    expect(docs).not.toContain("10-minute countdown");
    expect(docs).not.toContain("50 Qs");
  });
  it("counts down on the monotonic clock so device clock skew cannot expire a fresh attempt", () => {
    expect(runner).toContain("performance.now()");
    expect(runner).not.toContain("attempt.expiresAt - Date.now()");
  });
  it("explains locked lesson quizzes as a prerequisite, not breakage", () => {
    expect(runner).toContain("locked until the lesson is complete");
    expect(runner).toContain("Mark lesson complete");
  });
});
