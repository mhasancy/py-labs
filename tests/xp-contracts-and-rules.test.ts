import { describe, it, expect } from "vite-plus/test";
import { isMeaningfulName } from "@/lib/xp/contracts";
import { XP_RULES, XP_TABLE, assessmentAwards, assessmentXpRule, passesAt80 } from "@/lib/xp/rules";

describe("Round 3 XP Contracts and Rules", () => {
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

  describe("X2 XP table (XP_SEASONS_PLAN.md section 3)", () => {
    it("uses the approved numbers", () => {
      expect(XP_RULES).toEqual({
        lessonComplete: 5,
        quizPerCorrect: 2,
        quizPerfectBonus: 6,
        moduleExamPass: 40,
        moduleExamPerfectBonus: 20,
        courseFinalPass: 150,
      });
    });

    it("passes at 80% in integer arithmetic", () => {
      expect(passesAt80(24, 30)).toBe(true);
      expect(passesAt80(23, 30)).toBe(false);
      expect(passesAt80(12, 15)).toBe(true);
      expect(passesAt80(11, 15)).toBe(false);
      expect(passesAt80(0, 0)).toBe(false);
    });

    it("a lesson quiz asks for 2 per correct answer, capped at 2 per question, plus 6 once when perfect", () => {
      expect(assessmentAwards("lesson", 9, 12)).toEqual([{ source: "quiz", earned: 18, cap: 24, bonus: false }]);
      expect(assessmentAwards("lesson", 12, 12)).toEqual([
        { source: "quiz", earned: 24, cap: 24, bonus: false },
        { source: "quiz_perfect", earned: 6, cap: 6, bonus: true },
      ]);
      expect(assessmentAwards("lesson", 0, 12)).toEqual([]);
    });

    it("a module exam pays 40 on a pass and 20 more when perfect, nothing below 80%", () => {
      expect(assessmentAwards("module", 11, 15)).toEqual([]);
      expect(assessmentAwards("module", 12, 15)).toEqual([{ source: "module_exam", earned: 40, cap: 40, bonus: false }]);
      expect(assessmentAwards("module", 15, 15)).toEqual([
        { source: "module_exam", earned: 40, cap: 40, bonus: false },
        { source: "module_exam_perfect", earned: 20, cap: 20, bonus: true },
      ]);
    });

    it("a course final pays 150 on a pass; a placement exam pays nothing", () => {
      expect(assessmentAwards("final", 24, 30)).toEqual([{ source: "course_final", earned: 150, cap: 150, bonus: false }]);
      expect(assessmentAwards("final", 23, 30)).toEqual([]);
      expect(assessmentAwards("final", 30, 30, true)).toEqual([]);
    });

    it("never asks for a negative or malformed award", () => {
      expect(assessmentAwards("lesson", -1, 12)).toEqual([]);
      expect(assessmentAwards("lesson", 13, 12)).toEqual([]);
      expect(assessmentAwards("module", 1.5, 15)).toEqual([]);
    });

    it("explains the rules without penalties", () => {
      expect(XP_TABLE.map((row) => row.action)).toContain("Complete a lesson");
      for (const row of XP_TABLE) expect(row.xp).not.toMatch(/-\d/);
      expect(assessmentXpRule("final", true)).toContain("no XP");
      expect(assessmentXpRule("module")).toContain("40 XP");
    });
  });
});
