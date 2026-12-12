/** Leaderboard course tabs use short names on phones so all four fit one line. */
import { describe, expect, it } from "vite-plus/test";
import { shortBoardName } from "@/lib/leaderboard-view";
import { COURSES } from "@/content";

describe("shortBoardName", () => {
  it("drops the word Python", () => {
    expect(shortBoardName("Python Foundations")).toBe("Foundations");
    expect(shortBoardName("Practical Python")).toBe("Practical");
    expect(shortBoardName("Python in Depth")).toBe("In Depth");
  });

  it("keeps a name that is only Python", () => {
    expect(shortBoardName("Python")).toBe("Python");
  });

  it("gives every released course a short, non-empty tab", () => {
    for (const course of COURSES.filter((item) => item.released)) {
      const short = shortBoardName(course.name);
      expect(short.length).toBeGreaterThan(0);
      expect(short.length).toBeLessThanOrEqual(course.name.length);
    }
  });
});
