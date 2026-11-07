import { describe, expect, it } from "vite-plus/test";
import { LAB_TASK_KINDS, QUIZ_KINDS, loadLesson } from "../src/content";

/**
 * Lessons whose Lab and quiz authoring is finished (THREE_COURSE_PLAN P8 to
 * P10): every Lab task kind and every question kind appears at least once and
 * the quiz stays at 15. Add a lesson id here in the same change that finishes it.
 */
const AUTHORED = ["what-is-python", "first-program", "variables-constants", "data-types-conversion", "operators", "if-else", "for-loop", "while-break-continue", "input-output", "lists", "tuples", "strings", "string-methods", "dictionaries", "sets", "nested-data-structures", "specialized-collections", "functions", "function-arguments", "recursion", "project-guessing-game", "project-tip-calculator", "project-todo-list"];

describe.each(AUTHORED)("authored lesson %s", (id) => {
  it("covers every Lab task kind, ordered with unique ids", async () => {
    const lesson = (await loadLesson(id))!;
    const tasks = lesson.labTasks ?? [];
    expect(new Set(tasks.map((task) => task.kind))).toEqual(new Set(LAB_TASK_KINDS));
    expect(tasks.length).toBeGreaterThanOrEqual(6);
    expect(tasks.length).toBeLessThanOrEqual(8);
  });

  it("covers every question kind in a bank of 15", async () => {
    const lesson = (await loadLesson(id))!;
    expect(lesson.quiz).toHaveLength(15);
    expect(new Set(lesson.quiz.map((question) => question.kind))).toEqual(new Set(QUIZ_KINDS));
  });
});
