import { readFileSync } from "node:fs";
import { describe, expect, it } from "vite-plus/test";

const quiz = readFileSync(new URL("../src/components/quiz.tsx", import.meta.url), "utf8");
const runner = readFileSync(new URL("../src/components/quiz-runner.tsx", import.meta.url), "utf8");
const xpPage = readFileSync(new URL("../src/app/xp/page.tsx", import.meta.url), "utf8");
const docs = readFileSync(new URL("../src/components/guide-client.tsx", import.meta.url), "utf8");

describe("quiz economy copy matches the atomic finalization rules", () => {
  it("states the X2 best-score rules, not the retired first-attempt or penalty math", () => {
    expect(runner).toContain("assessmentXpRule(scope");
    for (const file of [quiz, runner, xpPage, docs]) {
      expect(file).not.toContain("-2 XP");
      expect(file).not.toContain("first completed attempt");
      expect(file).not.toContain("First attempt only");
      expect(file).not.toContain("+5 XP per improved");
      expect(file).not.toContain("+15 XP first perfect");
    }
    // The XP page renders the shared table instead of hand-written numbers.
    expect(xpPage).toContain("XP_TABLE.map");
    expect(xpPage).not.toContain("one_time_reward");
    expect(docs).toContain("Per correct (best score)");
    expect(docs).toContain("Perfect bonus, once");
    expect(docs).toContain("Retakes count:");
    // Docs read amounts from XP_RULES instead of restating numbers.
    expect(docs).toContain("+{XP_RULES.courseFinalPass} XP Award");
    expect(docs).not.toMatch(/>\+\d+ XP/);
    expect(docs).not.toContain("5 to 20 XP");
    expect(docs).not.toContain("Hint Penalty");
  });
  it("shows no quiz timer and never auto-submits", () => {
    expect(runner).not.toContain("setInterval");
    expect(runner).not.toContain("secondsLeft");
    expect(runner).not.toContain("active-timer-bar");
    expect(docs).toContain("No countdown");
    expect(docs).toContain("Submit within one hour of starting.");
    expect(docs).toContain("{facts.finalExamSize} questions, {ATTEMPT_LIMIT}");
    expect(docs).not.toContain("15 Min");
    expect(docs).not.toContain("15 sec / question");
    expect(docs).not.toContain("50 Qs");
  });
  it("has no progression lock: a lesson quiz opens before the lesson is complete", () => {
    expect(runner).not.toContain("locked until the lesson is complete");
    expect(runner).not.toContain("lessonCompleted");
  });
});
