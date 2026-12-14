// @vitest-environment jsdom
/** A guest practises a lesson quiz in QuizRunner: marked by the server action, never saved (plan V12). */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

const beginQuiz = vi.fn();
const submitQuiz = vi.fn();
const markGuestPractice = vi.fn();
vi.mock("../src/actions/quiz-submit", () => ({ beginQuiz: (...a: unknown[]) => beginQuiz(...a), submitQuiz: (...a: unknown[]) => submitQuiz(...a) }));
vi.mock("../src/app/actions/guest-practice-quiz", () => ({ markGuestPractice: (...a: unknown[]) => markGuestPractice(...a) }));
vi.mock("next/navigation", () => ({ usePathname: () => "/quizzes/python-foundations/basics/first-program" }));

import { QuizRunner } from "../src/components/quiz-runner";

Element.prototype.scrollIntoView = vi.fn();

afterEach(() => { cleanup(); vi.clearAllMocks(); });

const props = {
  questions: [{ id: "q1", q: "Is Python case sensitive?", kind: "true-false" as const, difficulty: "easy" as const }],
  title: "A quiz",
  scope: "lesson" as const,
  targetId: "lesson-1",
  signedIn: false,
  after: { pass: { href: "/dashboard", label: "Done" }, miss: { href: "/courses", label: "Again" } },
};

describe("QuizRunner guest practice", () => {
  it("offers Practise this quiz above the sign-in prompt on a lesson quiz", () => {
    render(<QuizRunner {...props} mode="practice" />);
    expect(screen.getByRole("button", { name: /Practise this quiz/ })).toBeTruthy();
    expect(screen.getByText(/Sign in to take this quiz/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Start quiz/ })).toBeNull();
  });

  it("keeps an exam sign-in only", () => {
    render(<QuizRunner {...props} mode="exam" scope="module" />);
    expect(screen.queryByRole("button", { name: /Practise this quiz/ })).toBeNull();
    expect(screen.getByTestId("quiz-signin")).toBeTruthy();
  });

  it("marks on the server and says nothing was saved", async () => {
    markGuestPractice.mockResolvedValue({
      ok: true,
      data: { correct: 1, total: 1, perQuestion: [], questions: [{ id: "q1", q: "Is Python case sensitive?", kind: "true-false", answer: true, explain: "Yes.", difficulty: "easy" }], answers: [{ questionId: "q1", chosen: 0, correct: true }] },
    });
    render(<QuizRunner {...props} mode="practice" />);
    fireEvent.click(screen.getByRole("button", { name: /Practise this quiz/ }));
    expect(beginQuiz).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /True/ }));
    await act(async () => { fireEvent.click(screen.getByTestId("button-finish-quiz")); });
    expect(markGuestPractice).toHaveBeenCalledWith({ scope: "lesson", targetId: "lesson-1", questionIds: ["q1"], selections: [{ questionId: "q1", truth: true }] });
    expect(submitQuiz).not.toHaveBeenCalled();
    expect(screen.getByTestId("quiz-guest-result-note").textContent).toBe("Practice only: nothing was saved and no XP was earned. Sign in to keep your score.");
  });
});
