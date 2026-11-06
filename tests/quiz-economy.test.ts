import { readFileSync } from "node:fs";
import { describe, expect, it } from "vite-plus/test";

const quiz = readFileSync(new URL("../src/components/quiz.tsx", import.meta.url), "utf8");
const runner = readFileSync(new URL("../src/components/quiz-runner.tsx", import.meta.url), "utf8");
const xpPage = readFileSync(new URL("../src/app/xp/page.tsx", import.meta.url), "utf8");
const docs = readFileSync(new URL("../src/components/docs-client.tsx", import.meta.url), "utf8");

describe("quiz economy copy matches the atomic finalization rules", () => {
  it("states first-attempt awards, not the retired improved-answer math", () => {
    for (const file of [quiz, runner]) {
      expect(file).toContain("+2 XP correct");
      expect(file).toContain("-2 XP incorrect");
      expect(file).toContain("+10 XP perfect bonus");
      expect(file).toContain("first completed attempt");
      expect(file).not.toContain("+5 XP per improved");
      expect(file).not.toContain("+15 XP first perfect");
    }
    expect(xpPage).toContain("+2 XP");
    expect(xpPage).toContain("-2 XP");
    expect(xpPage).toContain("+10 XP");
    expect(xpPage).toContain("first completed attempt");
    expect(xpPage).not.toContain("beats your previous best");
    expect(xpPage).toContain("no separate exam bonus");
    expect(docs).toContain("Correct");
    expect(docs).toContain("Incorrect");
    expect(docs).toContain("Perfect Bonus");
    expect(docs).toContain("First attempt only");
    expect(docs).not.toContain("Per Improved");
    expect(docs).not.toContain("First Perfect</span>");
  });
  it("states the real 15-second per-question budget", () => {
    expect(runner).toContain("15 seconds per question");
    expect(runner).not.toContain("1 min per question");
    expect(docs).toContain("15 sec / question");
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
