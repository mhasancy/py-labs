/**
 * WI-7: every Foundations, Practical and In Depth project lesson ends with the
 * whole program in one runnable block. `pnpm validate:lessons` runs it on
 * CPython with the other Try it blocks.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vite-plus/test";
import { conceptPrograms } from "../script/validate-lessons.mjs";

const PROJECTS = [
  "project-guessing-game",
  "project-tip-calculator",
  "project-todo-list",
  "project-word-stats",
  "project-expense-tracker",
  "project-bank-account",
  "project-log-analyzer",
  "project-caesar-cipher",
  "project-password-generator",
];

const lesson = (id: string) => JSON.parse(readFileSync(join("content", "lessons", `${id}.json`), "utf8"));

describe("project lessons end with the whole program (WI-7)", () => {
  it("covers every project lesson in the course plan", () => {
    const plan = JSON.parse(readFileSync(join("content", "course-plan.json"), "utf8")) as { courses: Record<string, { projects: string[] }> };
    expect(Object.values(plan.courses).flatMap((course) => course.projects).sort()).toEqual([...PROJECTS].sort());
  });

  it.each(PROJECTS)("%s ends with one runnable full program", (id) => {
    const enriched = lesson(id).enriched_content;
    const text: string = enriched.concept_explanation;
    const last = text.slice(text.lastIndexOf("\n### ") + 1);
    expect(last.startsWith("### The whole program\n\n")).toBe(true);
    expect(last.match(/```python\n/g)).toHaveLength(1);
    expect(last.trimEnd().endsWith("```")).toBe(true);
    // The block is one of the programs the CPython gate runs.
    const code = /```python\n([\s\S]*?)```/.exec(last)![1].replace(/\n+$/, "");
    expect(conceptPrograms(enriched).some((program: { code: string }) => program.code === code)).toBe(true);
  });
});
