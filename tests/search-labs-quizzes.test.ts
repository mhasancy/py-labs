/** WI-18: search returns Lab tasks and lesson quizzes, ranked like everything else. */
import { describe, expect, it } from "vite-plus/test";
import { searchContent } from "@/content";

describe("search covers Labs and quizzes", () => {
  it("returns a known Lab task first for its title, linked to its place in the Lab", async () => {
    const [first] = await searchContent("Make a pet card");
    expect(first.kind).toBe("lab");
    expect(first.id).toBe("variables-constants-2");
    expect(first.subtitle).toMatch(/^Lab: /);
    expect(first.href).toMatch(/^\/labs\/.+#lab-task-2$/);
  });

  it("finds the lesson quiz for a topic", async () => {
    const results = await searchContent("quiz dictionaries");
    const quiz = results.find((result) => result.kind === "quiz");
    expect(quiz?.title).toMatch(/^Quiz: /);
    expect(quiz?.href).toMatch(/^\/quizzes\//);
  });

  it("still finds lessons, reference entries and cheat sheets for a topic", async () => {
    const kinds = new Set((await searchContent("list", 200)).map((result) => result.kind));
    for (const kind of ["lesson", "lab", "quiz", "reference", "cheatsheet"]) expect(kinds.has(kind as never), kind).toBe(true);
  });
});
