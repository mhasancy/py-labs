import { describe, it, expect } from "vite-plus/test";
import {
  isMeaningfulName,
  ONE_TIME_REWARDS,
  XP_VALUES,
} from "@/lib/xp/contracts";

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
