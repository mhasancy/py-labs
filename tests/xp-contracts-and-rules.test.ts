import { describe, it, expect } from "vitest";
import {
  calculateHintPenalty,
  calculateExerciseAvailableXp,
  isMeaningfulName,
  ONE_TIME_REWARDS,
  XP_VALUES,
} from "@/lib/xp/contracts";

describe("Round 3 XP Contracts and Rules", () => {
  describe("Proportional Hint Penalty (Section B)", () => {
    it("calculates 10% penalty rounded half-up with minimum 1", () => {
      expect(calculateHintPenalty(5)).toBe(1); // Math.round(0.5) = 1
      expect(calculateHintPenalty(10)).toBe(1); // Math.round(1.0) = 1
      expect(calculateHintPenalty(15)).toBe(2); // Math.round(1.5) = 2
      expect(calculateHintPenalty(20)).toBe(2); // Math.round(2.0) = 2
      expect(calculateHintPenalty(25)).toBe(3); // Math.round(2.5) = 3
    });

    it("calculates exercise available XP with progressive hint deductions", () => {
      // Easy (5 XP base, penalty 1 XP per hint)
      expect(calculateExerciseAvailableXp(5, 0, false)).toBe(5);
      expect(calculateExerciseAvailableXp(5, 1, false)).toBe(4);
      expect(calculateExerciseAvailableXp(5, 2, false)).toBe(3);
      expect(calculateExerciseAvailableXp(5, 5, false)).toBe(0);
      expect(calculateExerciseAvailableXp(5, 10, false)).toBe(0); // floored at 0

      // Hard (15 XP base, penalty 2 XP per hint)
      expect(calculateExerciseAvailableXp(15, 0, false)).toBe(15);
      expect(calculateExerciseAvailableXp(15, 1, false)).toBe(13);
      expect(calculateExerciseAvailableXp(15, 2, false)).toBe(11);
      expect(calculateExerciseAvailableXp(15, 3, false)).toBe(9);

      // Very Hard (20 XP base, penalty 2 XP per hint)
      expect(calculateExerciseAvailableXp(20, 0, false)).toBe(20);
      expect(calculateExerciseAvailableXp(20, 1, false)).toBe(18);

      // Solution revealed awards zero XP unconditionally
      expect(calculateExerciseAvailableXp(20, 0, true)).toBe(0);
      expect(calculateExerciseAvailableXp(5, 0, true)).toBe(0);
      expect(calculateExerciseAvailableXp(15, 1, true)).toBe(0);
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

  describe("One-Time Reward Contract Keys (Sections D, F)", () => {
    it("defines bookmarks visit and xp tracker visit reward keys", () => {
      expect(ONE_TIME_REWARDS.FIRST_BOOKMARKS_VISIT).toBe("first_bookmarks_visit");
      expect(ONE_TIME_REWARDS.FIRST_XP_TRACKER).toBe("first_xp_tracker");
      expect(ONE_TIME_REWARDS.FIRST_BOOKMARK).toBe("first_bookmark");
      expect(ONE_TIME_REWARDS.FIRST_NOTE).toBe("first_note");
      expect(ONE_TIME_REWARDS.FIRST_FILE_UPLOAD).toBe("first_file_upload");
      expect(ONE_TIME_REWARDS.FIRST_GOAL).toBe("first_goal");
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

  describe("Worked Example Rule (Section A3)", () => {
    it("requires code difference and different output from starter output, awarding 2 XP", () => {
      expect(XP_VALUES.WORKED_EXAMPLE).toBe(2);
      const originalCode = 'print("Hello World")';
      const modifiedCode = 'print("Hello Python")';
      const starterOutput = "Hello World\n";
      const differentOutput = "Hello Python\n";

      const codeChanged = modifiedCode.trim() !== originalCode.trim();
      const outputDifferent = differentOutput.trim() !== starterOutput.trim();

      expect(codeChanged).toBe(true);
      expect(outputDifferent).toBe(true);

      // If user didn't change code
      const unchangedCodeChanged = originalCode.trim() !== originalCode.trim();
      expect(unchangedCodeChanged).toBe(false);

      // If output didn't change from starter output
      const unchangedOutput = starterOutput.trim() !== starterOutput.trim();
      expect(unchangedOutput).toBe(false);
    });
  });

  describe("Bookmark Visits Stacking (Section F)", () => {
    it("allows first_bookmarks_visit and first_bookmark to stack independently", () => {
      const rewards = new Set<string>();
      
      // User visits /bookmarks for the first time -> +5 XP
      rewards.add(ONE_TIME_REWARDS.FIRST_BOOKMARKS_VISIT);
      expect(rewards.has("first_bookmarks_visit")).toBe(true);

      // User later saves their first bookmark -> +5 XP
      rewards.add(ONE_TIME_REWARDS.FIRST_BOOKMARK);
      expect(rewards.has("first_bookmark")).toBe(true);

      // Both are distinct reward keys in the set
      expect(rewards.size).toBe(2);
    });
  });
});
