import { describe, expect, it } from "vite-plus/test";
import {
  exerciseIdsForModule,
  isExerciseProgressId,
  MODULES,
  practiceLabProgressId,
  STATS,
} from "../src/content";
import { FULL_LESSONS as LESSONS } from "./helpers/lessons";

const MODULES_WITHOUT_LABS = new Set(["projects-practical", "object-model", "robust-python", "projects-in-depth"]);

describe("interactive practice content", () => {
  it("provides one lesson exercise plus multiple labs in every module", () => {
    expect(LESSONS.every((lesson) => Boolean(lesson.exercise))).toBe(true);
    for (const courseModule of MODULES) {
      // Modules added with the three-course rebuild get their module Labs when their course is authored (P9, P10).
      if (!MODULES_WITHOUT_LABS.has(courseModule.id)) expect(courseModule.practice?.labs.length).toBeGreaterThanOrEqual(4);
      expect(exerciseIdsForModule(courseModule)).toHaveLength(
        courseModule.lessons.length +
          (courseModule.practice?.labs.length ?? 0),
      );
    }
    expect(STATS.lessonExercises).toBe(LESSONS.length);
    const totalModuleLabs = MODULES.reduce(
      (sum, m) => sum + (m.practice?.labs.length ?? 0),
      0,
    );
    expect(STATS.practiceLabs).toBe(totalModuleLabs);
    expect(STATS.practiceLabs).toBeGreaterThanOrEqual(24);
    expect(STATS.exercises).toBe(
      STATS.lessonExercises + STATS.practiceLabs,
    );
  });

  it("gives every exercise a unique, accepted progress id", () => {
    const ids = MODULES.flatMap(exerciseIdsForModule);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every(isExerciseProgressId)).toBe(true);
    expect(isExerciseProgressId("made-up-exercise")).toBe(false);
    expect(practiceLabProgressId("basics-lab-hello")).toBe(
      "practice:basics-lab-hello",
    );
  });

  it("uses only topic-matched entries from PyLabs's reference library", () => {
    const references = [
      ...LESSONS.flatMap((lesson) => lesson.practice?.references ?? []),
      ...MODULES.flatMap(
        (courseModule) => courseModule.practice?.references ?? [],
      ),
    ];
    expect(references.length).toBeGreaterThanOrEqual(LESSONS.length);
    for (const reference of references) {
      expect(reference.label).not.toMatch(/^Programiz:/i);
      expect(reference.label.length).toBeGreaterThan(3);
      expect(reference.url).toMatch(
        /^\/reference\/(builtin|list|dict|string|set|tuple|file)\//,
      );
      expect(reference.url).not.toMatch(/^https?:/);
      expect(reference.note?.length ?? 0).toBeGreaterThan(15);
    }

    expect(
      LESSONS.find((lesson) => lesson.id === "lists")?.practice?.references,
    ).toContainEqual({
      label: "copy()",
      url: "/reference/list/list-copy",
      note: "Make a shallow copy of a list.",
    });
  });

  it("ships editor-ready tasks with hints and a solution", () => {
    const exercises = [
      ...LESSONS.flatMap((lesson) =>
        lesson.exercise ? [lesson.exercise] : [],
      ),
      ...MODULES.flatMap(
        (courseModule) => courseModule.practice?.labs ?? [],
      ),
    ];
    expect(exercises).toHaveLength(STATS.exercises);
    for (const exercise of exercises) {
      expect(exercise.prompt).toContain("<p>");
      expect(exercise.starter.length).toBeGreaterThan(0);
      expect(exercise.solution.length).toBeGreaterThan(0);
      expect(exercise.hints.length).toBeGreaterThan(0);
    }
  });
});
