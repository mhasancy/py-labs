import { readFileSync } from "node:fs";
import { describe, expect, it } from "vite-plus/test";

const quiz = readFileSync(new URL("../src/components/quiz.tsx", import.meta.url), "utf8");
const runner = readFileSync(new URL("../src/components/quiz-runner.tsx", import.meta.url), "utf8");
const xpPage = readFileSync(new URL("../src/app/xp/page.tsx", import.meta.url), "utf8");
const docs = readFileSync(new URL("../src/components/docs-client.tsx", import.meta.url), "utf8");

describe("quiz economy copy matches the XP ledger rules", () => {
  it("states the ledger rules: best-score improvement, no penalties", () => {
    expect(quiz).toContain('xpRuleSummary("lesson")');
    expect(runner).toContain("xpRuleSummary(scope");
    for (const file of [quiz, runner]) {
      expect(file).not.toContain("-2 XP incorrect");
      expect(file).not.toContain("first completed attempt");
      expect(file).toContain("beat your best");
    }
    expect(xpPage).toContain("XP_RULE_ROWS");
    expect(xpPage).toContain("never taken away");
    expect(xpPage).not.toContain("-2 XP");
    expect(docs).toContain("Each correct answer above your best");
    expect(docs).toContain("Incorrect (no penalty)");
    expect(docs).toContain("+150 XP Award");
    expect(docs).not.toContain("First attempt only");
  });
  it("shows no quiz timer and never auto-submits", () => {
    expect(runner).not.toContain("setInterval");
    expect(runner).not.toContain("secondsLeft");
    expect(runner).not.toContain("active-timer-bar");
    expect(docs).toContain("No countdown");
    expect(docs).toContain("Submit within one hour of starting.");
    expect(docs).toContain("30 Qs");
    expect(docs).not.toContain("15 sec / question");
    expect(docs).not.toContain("50 Qs");
  });
  it("explains locked lesson quizzes as a prerequisite, not breakage", () => {
    expect(runner).toContain("locked until the lesson is complete");
    expect(runner).toContain("Mark lesson complete");
  });
});
