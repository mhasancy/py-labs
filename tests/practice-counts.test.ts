import { describe, expect, it } from "vite-plus/test";
import { readFileSync } from "node:fs";
import { PRACTICE_COUNTS, STATS } from "@/content/stats";

describe("one wording for the practice counts (C-14)", () => {
  it("names Lab tasks and Module Lab exercises from STATS", () => {
    expect(PRACTICE_COUNTS).toBe(`${STATS.labTasks} Lab tasks and ${STATS.exercises} Module Lab exercises`);
  });

  it("is the wording in both the site description and Home", () => {
    for (const file of ["src/app/layout.tsx", "src/app/page.tsx"]) {
      const source = readFileSync(file, "utf8");
      expect(source).toContain("PRACTICE_COUNTS");
      expect(source).not.toContain("graded coding exercises");
    }
  });
});
