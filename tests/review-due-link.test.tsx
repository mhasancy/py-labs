// @vitest-environment jsdom
/**
 * WI-16: the header's due-review link. Hidden at 0, named "Review N questions
 * due" at every width, and kept in step in this tab by the review session and
 * the quiz results.
 */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

const actions = vi.hoisted(() => ({ beginQuiz: vi.fn(), submitQuiz: vi.fn() }));
vi.mock("../src/actions/quiz-submit", () => actions);
vi.mock("../src/app/actions/guest-practice-quiz", () => ({ markGuestPractice: vi.fn() }));
vi.mock("next/navigation", () => ({ usePathname: () => "/quizzes/python-foundations/basics/first-program" }));

import { ReviewDueLink, dueLabel } from "../src/components/review-due-link";
import { emitReviewAnswered, emitReviewCount } from "../src/lib/review-events";
import { QuizRunner } from "../src/components/quiz-runner";
import { publicQuestion } from "../src/lib/assessment-contract";
import type { QuizQuestion } from "../src/content";

afterEach(cleanup);

describe("ReviewDueLink", () => {
  it("renders nothing when no card is due", () => {
    const { container } = render(<ReviewDueLink initialCount={0} />);
    expect(container.innerHTML).toBe("");
  });

  it("links to /review with the count in its name", () => {
    render(<ReviewDueLink initialCount={6} />);
    const link = screen.getByTestId("link-review-due");
    expect(link.getAttribute("href")).toBe("/review");
    expect(link.textContent?.replace(/\s+/g, " ").trim()).toBe("Review6 questions due");
    expect(screen.getByTestId("review-due-count").textContent).toBe("6");
    expect(dueLabel(1)).toBe("1 question due");
  });

  it("counts down as cards are answered and takes a fresh count from a quiz", () => {
    render(<ReviewDueLink initialCount={2} />);
    act(() => emitReviewAnswered());
    expect(screen.getByTestId("review-due-count").textContent).toBe("1");
    act(() => emitReviewAnswered());
    expect(screen.queryByTestId("link-review-due")).toBeNull();
    act(() => emitReviewCount(140));
    expect(screen.getByTestId("review-due-count").textContent).toBe("99+");
    act(() => emitReviewCount(-3));
    expect(screen.getByTestId("review-due-count").textContent).toBe("99+");
  });
});

describe("quiz results", () => {
  const questions: QuizQuestion[] = [
    { id: "one", q: "First", options: ["A1", "B1"], answer: 0, explain: "x", difficulty: "easy", kind: "concept" },
    { id: "two", q: "Second", options: ["A2", "B2"], answer: 1, explain: "x", difficulty: "easy", kind: "concept" },
  ];
  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn();
    actions.beginQuiz.mockResolvedValue({ ok: true, data: { attemptId: "attempt", questions: questions.map(publicQuestion) } });
  });

  async function finish(score: number, dueReviews: number | null) {
    actions.submitQuiz.mockResolvedValue({
      ok: true,
      data: {
        attemptId: "attempt", score, total: 2, seconds: 5, xpEarned: 0, questions, dueReviews,
        answers: questions.map((q, i) => ({ questionId: q.id, chosen: 0, correct: i < score })),
      },
    });
    render(
      <>
        <ReviewDueLink initialCount={0} />
        <QuizRunner questions={questions.map(publicQuestion)} title="Quiz" mode="practice" scope="lesson" targetId="first-program" signedIn after={{ pass: { href: "/next", label: "Next lesson" }, miss: { href: "/again", label: "Read the lesson again" } }} />
      </>,
    );
    fireEvent.click(screen.getByTestId("button-start-quiz"));
    await screen.findByTestId("quiz");
    fireEvent.click(screen.getByTestId("option-0"));
    fireEvent.click(screen.getByRole("button", { name: "Go to question 2" }));
    fireEvent.click(screen.getByTestId("button-finish-quiz"));
    await screen.findByTestId("quiz-results");
  }

  it("offers review after mistakes and updates the header count", async () => {
    await finish(1, 3);
    expect(screen.getByTestId("button-practise-review").getAttribute("href")).toBe("/review");
    expect(screen.getByTestId("review-due-count").textContent).toBe("3");
  });

  it("offers nothing extra after a perfect score", async () => {
    await finish(2, null);
    expect(screen.queryByTestId("button-practise-review")).toBeNull();
    expect(screen.queryByTestId("link-review-due")).toBeNull();
  });
});
