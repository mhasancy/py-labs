// @vitest-environment jsdom
/** Flashcards are linked where learning happens (plan V5). */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

vi.mock("../src/actions/quiz-submit", () => ({ beginQuiz: vi.fn(), submitQuiz: vi.fn() }));
vi.mock("../src/app/actions/guest-practice-quiz", () => ({ markGuestPractice: vi.fn() }));
vi.mock("next/navigation", () => ({ usePathname: () => "/quizzes/python-foundations/basics/first-program" }));

import { flashcardsDeckHref } from "../src/lib/course-url";
import { LessonOutro } from "../src/components/lesson-outro";
import { QuizRunner } from "../src/components/quiz-runner";

afterEach(cleanup);

const outroProps = { quizHref: "/quizzes/a/b/c", labHref: "/labs/a/b/c", quizCount: 5, labTasks: 3, references: [] };
const runnerProps = {
  questions: [],
  title: "A quiz",
  scope: "lesson" as const,
  targetId: "lesson-1",
  signedIn: false,
  after: { pass: { href: "/dashboard", label: "Done" }, miss: { href: "/courses", label: "Again" } },
};

describe("flashcardsDeckHref", () => {
  it("opens the deck of one module", () => {
    expect(flashcardsDeckHref("flow")).toBe("/flashcards?deck=flow");
    expect(flashcardsDeckHref("a b")).toBe("/flashcards?deck=a%20b");
  });
});

describe("LessonOutro flashcards link", () => {
  it("links the module's deck when given one", () => {
    render(<LessonOutro {...outroProps} flashcardsHref="/flashcards?deck=flow" />);
    expect(screen.getByRole("link", { name: "Practise with flashcards" }).getAttribute("href")).toBe("/flashcards?deck=flow");
  });

  it("shows no such link without the prop", () => {
    render(<LessonOutro {...outroProps} />);
    expect(screen.queryByRole("link", { name: "Practise with flashcards" })).toBeNull();
  });
});

describe("QuizRunner guest practice link", () => {
  const name = "Practise these questions as flashcards, no ID needed";

  it("offers the deck to a guest on a lesson quiz", () => {
    render(<QuizRunner {...runnerProps} mode="practice" practiceHref="/flashcards?deck=flow" />);
    expect(screen.getByRole("link", { name }).getAttribute("href")).toBe("/flashcards?deck=flow");
  });

  it("shows none on an exam", () => {
    render(<QuizRunner {...runnerProps} mode="exam" practiceHref="/flashcards?deck=flow" />);
    expect(screen.queryByRole("link", { name })).toBeNull();
  });

  it("keeps the sign-in text", () => {
    render(<QuizRunner {...runnerProps} mode="practice" practiceHref="/flashcards?deck=flow" />);
    expect(screen.getByText(/Sign in to take this quiz/)).toBeTruthy();
  });
});
