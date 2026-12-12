/**
 * WI-12: the dashboard's warm-up picks one short thing to do today. Due
 * reviews come first, then an unfinished lesson the hero does not already
 * offer, then flashcards from the module read last.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vite-plus/test";
import { REVIEW_SESSION_CARDS, chooseWarmUp, streakLine, warmUpText, type WarmUpInput } from "@/lib/warm-up";

const LESSONS: Record<string, { title: string; moduleId: string; moduleTitle: string }> = {
  variables: { title: "Variables", moduleId: "m1", moduleTitle: "Python Basics" },
  strings: { title: "Strings", moduleId: "m1", moduleTitle: "Python Basics" },
  lists: { title: "Lists", moduleId: "m3", moduleTitle: "Sequences" },
};
const input = (over: Partial<WarmUpInput>): WarmUpInput => ({
  due: 0,
  lessons: {},
  lessonInfo: (id) => (LESSONS[id] ? { ...LESSONS[id], href: `/lessons/${id}` } : undefined),
  ...over,
});

describe("chooseWarmUp", () => {
  it("offers due reviews first, about a minute a question", () => {
    const warmUp = chooseWarmUp(input({ due: 3, lessons: { lists: { completed: false, viewedAt: 5 } } }));
    expect(warmUp).toEqual({ kind: "review", due: 3, minutes: 3, href: "/review" });
    expect(warmUpText(warmUp)).toBe("3 questions are due for review. About 3 minutes.");
    expect(warmUpText(chooseWarmUp(input({ due: 1 })))).toBe("1 question is due for review. About 1 minute.");
  });

  it("counts minutes only for the questions one session shows", () => {
    const warmUp = chooseWarmUp(input({ due: 45 }));
    expect(warmUp).toMatchObject({ due: 45, minutes: REVIEW_SESSION_CARDS });
    // The review page reads the same number of cards.
    expect(readFileSync(new URL("../src/lib/assessment.ts", import.meta.url), "utf8")).toContain(`ORDER BY r.due_at LIMIT ${REVIEW_SESSION_CARDS}`);
  });

  it("then the unfinished lesson read most recently, skipping the one the dashboard already offers", () => {
    const lessons = {
      variables: { completed: false, viewedAt: 9 },
      strings: { completed: false, viewedAt: 4 },
      lists: { completed: true, viewedAt: 12 },
    };
    expect(chooseWarmUp(input({ lessons }))).toEqual({ kind: "lesson", title: "Variables", href: "/lessons/variables" });
    const warmUp = chooseWarmUp(input({ lessons, nextLessonId: "variables" }));
    expect(warmUp).toEqual({ kind: "lesson", title: "Strings", href: "/lessons/strings" });
    expect(warmUpText(warmUp)).toBe("Pick up where you stopped: Strings.");
  });

  it("then flashcards from the module read last, opening that deck", () => {
    const warmUp = chooseWarmUp(input({ lessons: { variables: { completed: true, viewedAt: 1 }, lists: { completed: true, viewedAt: 8 } } }));
    expect(warmUp).toEqual({ kind: "flashcards", moduleTitle: "Sequences", href: "/flashcards?deck=m3" });
    expect(warmUpText(warmUp)).toBe("Try 5 flashcards from Sequences.");
  });

  it("ignores lessons no longer served", () => {
    const warmUp = chooseWarmUp(input({ lessons: { retired: { completed: false, viewedAt: 99 } } }));
    expect(warmUp).toEqual({ kind: "flashcards", href: "/flashcards" });
    expect(warmUpText(warmUp)).toBe("Try 5 flashcards.");
  });
});

describe("streakLine", () => {
  it("names the streak and what keeps it, never the review", () => {
    expect(streakLine(4)).toBe("You are on a 4-day streak. A lesson, exercise or quiz today keeps it going.");
    expect(streakLine(0)).toBe("A lesson, exercise or quiz today starts a streak.");
  });
});
