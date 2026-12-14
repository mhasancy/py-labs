import { describe, expect, it } from "vite-plus/test";
import { certificateModules, courseModules, courseQuestions } from "../src/content";

describe("certificateModules", () => {
  it("keeps the exam skills module out of the Foundations certificate and final", () => {
    const all = courseModules("python-foundations-v1").map((unit) => unit.id);
    const counted = certificateModules("python-foundations-v1").map((unit) => unit.id);
    expect(all).toContain("exam-skills");
    expect(counted).not.toContain("exam-skills");
    expect(counted).toEqual(all.filter((id) => id !== "exam-skills"));
  });

  it("draws no final exam question from a module outside the certificate", async () => {
    const examLessons = new Set(courseModules("python-foundations-v1").find((unit) => unit.id === "exam-skills")!.lessons.map((lesson) => lesson.id));
    for (const question of await courseQuestions("python-foundations-v1")) {
      expect(examLessons.has(question.id.replace(/-q\d+$/, ""))).toBe(false);
    }
  });
});
