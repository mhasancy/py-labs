/** The dashboard's first-week checklist (plan V7): only for new learners, only while something is left. */
import { describe, expect, it } from "vitest";
import { FIRST_WEEK_MS, firstWeekChecklist, isFirstWeek, type FirstWeekId } from "@/lib/first-week";

const hrefs: Record<FirstWeekId, string> = {
  lesson: "/courses",
  lab: "/labs",
  quiz: "/quizzes",
  review: "/flashcards",
  file: "/playground",
  class: "/classes",
};
const empty = { lessons: {}, exercises: {}, quizzes: {} };
const base = { createdAt: 0, now: 1000, progress: empty, reviewTotal: 0, hasFile: false, inClass: false, hrefs };

describe("isFirstWeek", () => {
  it("is true up to the last millisecond of the window", () => {
    expect(isFirstWeek(0, FIRST_WEEK_MS - 1)).toBe(true);
    expect(isFirstWeek(0, FIRST_WEEK_MS)).toBe(false);
  });
});

describe("firstWeekChecklist", () => {
  it("is null once the window has passed", () => {
    expect(firstWeekChecklist({ ...base, now: FIRST_WEEK_MS })).toBeNull();
  });

  it("is null when every item is done", () => {
    const done = {
      ...base,
      progress: {
        lessons: { l1: { completed: true, viewedAt: 1 } },
        exercises: { e1: { passed: true, attempts: 1 } },
        quizzes: { "lesson:l1": { best: 3, total: 5, attempts: 1 } },
      },
      reviewTotal: 2,
      hasFile: true,
      inClass: true,
    };
    expect(firstWeekChecklist(done)).toBeNull();
  });

  it("keeps the order and labels, with nothing done", () => {
    const items = firstWeekChecklist(base)!;
    expect(items.map((item) => item.id)).toEqual(["lesson", "lab", "quiz", "review", "file", "class"]);
    expect(items.map((item) => item.label)).toEqual([
      "Finish a lesson",
      "Pass a Lab task",
      "Take a lesson quiz",
      "Practise with flashcards or review",
      "Save a program to your Drive",
      "Join a class or start one",
    ]);
    expect(items.every((item) => !item.done)).toBe(true);
    expect(items[0].href).toBe("/courses");
  });

  it("marks only the lesson done after one completed lesson", () => {
    const items = firstWeekChecklist({ ...base, progress: { ...empty, lessons: { l1: { completed: true, viewedAt: 1 } } } })!;
    expect(items.filter((item) => item.done).map((item) => item.id)).toEqual(["lesson"]);
  });

  it("marks review done when a card is tracked", () => {
    const items = firstWeekChecklist({ ...base, reviewTotal: 1 })!;
    expect(items.find((item) => item.id === "review")?.done).toBe(true);
  });

  it("does not count a viewed lesson or a failed Lab as done", () => {
    const items = firstWeekChecklist({
      ...base,
      progress: { ...empty, lessons: { l1: { completed: false, viewedAt: 1 } }, exercises: { e1: { passed: false, attempts: 2 } } },
    })!;
    expect(items.filter((item) => item.done)).toEqual([]);
  });
});
