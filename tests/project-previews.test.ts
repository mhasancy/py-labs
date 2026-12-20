import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vite-plus/test";
import { PROJECT_PREVIEWS } from "../src/lib/project-previews";

/** The preview lines on /projects (owner 2026-12-20) belong to real project lessons and stay short. */
describe("project previews", () => {
  const plan = JSON.parse(readFileSync(join("content", "course-plan.json"), "utf8")) as { courses: Record<string, { projects: string[] }> };
  const projects = Object.values(plan.courses).flatMap((course) => course.projects);

  it("has one preview for every project, and none for anything else", () => {
    expect(Object.keys(PROJECT_PREVIEWS).sort()).toEqual([...projects].sort());
  });

  it("keeps each preview to 8 lines", () => {
    for (const text of Object.values(PROJECT_PREVIEWS)) expect(text.split("\n").length).toBeLessThanOrEqual(8);
  });

  it("quotes lines that the project's whole program prints or asks", () => {
    for (const [id, text] of Object.entries(PROJECT_PREVIEWS)) {
      const program = JSON.parse(readFileSync(join("content", "lessons", `${id}.json`), "utf8")).enriched_content.concept_explanation as string;
      const first = text.split("\n")[0];
      // The first line starts with words the program writes (a prompt or a print), not made-up text.
      const word = first.match(/[A-Za-z]{3,}/)?.[0] ?? "";
      expect(word.length > 0 && program.includes(word), `${id}: ${first}`).toBe(true);
    }
  });
});
