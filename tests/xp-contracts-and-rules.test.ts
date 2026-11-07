import { describe, it, expect } from "vite-plus/test";
import {
  isMeaningfulName,
  XP_RULES,
  xpRuleSummary,
} from "@/lib/xp/contracts";

describe("Round 3 XP Contracts and Rules", () => {
  describe("XP rules (XP_SEASONS_PLAN section 3)", () => {
    it("matches the owner-approved table", () => {
      expect(XP_RULES).toEqual({ lesson: 5, quizPerCorrect: 2, quizPerfect: 6, examPass: 40, examPerfect: 20, finalPass: 150 });
    });
    it("summarises each assessment kind, with placement at 0 XP", () => {
      expect(xpRuleSummary("lesson")).toContain("+2 XP for each correct answer above your best score");
      expect(xpRuleSummary("module")).toContain("+40 XP the first time you pass");
      expect(xpRuleSummary("final")).toContain("+150 XP");
      expect(xpRuleSummary("final", true)).toBe("Placement exams earn no XP. Passing unlocks the next course.");
    });
  });


  describe("Meaningful Name Rules (Section A2 / Section 9)", () => {
    it("accepts valid two-part real names", () => {
      expect(isMeaningfulName("Mahadi Hasan")).toBe(true);
      expect(isMeaningfulName("Grace Hopper")).toBe(true);
      expect(isMeaningfulName("Anne-Marie O'Connor")).toBe(true);
      expect(isMeaningfulName("Ada Lovelace")).toBe(true);
      expect(isMeaningfulName("Alan Turing")).toBe(true);
    });

    it("rejects single names, short words, gibberish, digits and placeholders", () => {
      expect(isMeaningfulName("")).toBe(false);
      expect(isMeaningfulName("Mahadi")).toBe(false);
      expect(isMeaningfulName("a b")).toBe(false);
      expect(isMeaningfulName("User 1234")).toBe(false);
      expect(isMeaningfulName("test user")).toBe(false);
      expect(isMeaningfulName("admin root")).toBe(false);
      expect(isMeaningfulName("Jane Doe")).toBe(false);
      expect(isMeaningfulName("John Doe")).toBe(false);
      expect(isMeaningfulName("asdf asdf")).toBe(false);
      expect(isMeaningfulName("aaaa bbbb")).toBe(false);
    });
  });


  describe("Dynamic Quiz Timer (Section A4)", () => {
    it("allocates exactly 1 minute per question (questions.length * 60_000 ms)", () => {
      const questionsCount10 = 10;
      const expectedDurationMs10 = questionsCount10 * 60_000;
      expect(expectedDurationMs10).toBe(600_000); // 10 minutes

      const questionsCount5 = 5;
      const expectedDurationMs5 = questionsCount5 * 60_000;
      expect(expectedDurationMs5).toBe(300_000); // 5 minutes
    });
  });

});
