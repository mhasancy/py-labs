// @vitest-environment jsdom
/**
 * The question map of a running quiz: every question is a step that can be
 * pressed, an answer survives moving away and back, and an answered step says
 * so in its name. Grading stays with the server action, stubbed here.
 */
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

const actions = vi.hoisted(() => ({ beginQuiz: vi.fn(), submitQuiz: vi.fn() }));
vi.mock("../src/actions/quiz-submit", () => actions);
vi.mock("../src/app/actions/guest-practice-quiz", () => ({ markGuestPractice: vi.fn() }));

import { QuizRunner } from "../src/components/quiz-runner";
import { publicQuestion } from "../src/lib/assessment-contract";
import type { QuizQuestion } from "../src/content";

const questions: QuizQuestion[] = [
  { id: "one", q: "First", options: ["A1", "B1"], answer: 0, explain: "x", difficulty: "easy", kind: "concept" },
  { id: "two", q: "Second", options: ["A2", "B2"], answer: 1, explain: "x", difficulty: "easy", kind: "concept" },
  { id: "three", q: "Third", options: ["A3", "B3"], answer: 0, explain: "x", difficulty: "easy", kind: "concept" },
];

const map = () => screen.getByRole("navigation", { name: "Questions" });
const step = (name: string) => within(map()).getByRole("button", { name });

async function startQuiz() {
  render(<QuizRunner questions={questions.map(publicQuestion)} title="Quiz" mode="practice" scope="lesson" targetId="first-program" signedIn after={{ pass: { href: "/lesson/variables", label: "Next lesson" }, miss: { href: "/lesson/first-program", label: "Read the lesson again" } }} />);
  fireEvent.click(screen.getByTestId("button-start-quiz"));
  await screen.findByTestId("quiz");
}

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  actions.beginQuiz.mockResolvedValue({ ok: true, data: { attemptId: "attempt", questions: questions.map(publicQuestion) } });
  actions.submitQuiz.mockReset();
});
afterEach(cleanup);

describe("quiz question map", () => {
  it("lists every question and marks the one on screen", async () => {
    await startQuiz();
    expect(within(map()).getAllByRole("button")).toHaveLength(3);
    expect(step("Go to question 1").getAttribute("aria-current")).toBe("step");
    expect(step("Go to question 2").getAttribute("aria-current")).toBeNull();
  });

  it("goes straight to a question and keeps the answer given before", async () => {
    await startQuiz();
    fireEvent.click(screen.getByTestId("option-1"));
    fireEvent.click(step("Go to question 3"));
    expect(screen.getByText("Question 3 of 3")).toBeTruthy();
    expect(screen.getByTestId("button-finish-quiz")).toBeTruthy();

    fireEvent.click(step("Go to question 1, answered"));
    expect(screen.getByTestId("option-1").getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText(/1 of 3 answered/)).toBeTruthy();
  });

  it("sends only the chosen answers to the server and locks the map while it waits", async () => {
    actions.submitQuiz.mockReturnValue(new Promise(() => {}));
    await startQuiz();
    fireEvent.click(screen.getByTestId("option-0"));
    fireEvent.click(step("Go to question 3"));
    fireEvent.click(screen.getByTestId("button-finish-quiz"));
    expect(actions.submitQuiz).toHaveBeenCalledTimes(1);
    expect(actions.submitQuiz.mock.calls[0][0]).toMatchObject({ attemptId: "attempt", selections: [{ questionId: "one" }] });
    expect((step("Go to question 2") as HTMLButtonElement).disabled).toBe(true);
  });
});
