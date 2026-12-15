import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vite-plus/test";
import { QuizOptionButton, QuizReview, QuizXpAward } from "../src/components/quiz";
import { QuizRunner } from "../src/components/quiz-runner";
import { publicQuestion } from "../src/lib/assessment-contract";
import type { QuizQuestion } from "../src/content";

vi.mock("../src/actions/quiz-submit", () => ({ beginQuiz: vi.fn(), submitQuiz: vi.fn() }));
vi.mock("../src/app/actions/guest-practice-quiz", () => ({ markGuestPractice: vi.fn() }));

const questions: QuizQuestion[] = [
  { id: "first", q: 'What does <code>print("Hi")</code> do?', options: ["Shows Hi", "Stores Hi"], answer: 0, explain: "The text is sent to output.", difficulty: "easy", kind: "concept" },
  { id: "second", q: "Choose the number", options: ["apple", "42"], answer: 1, explain: "42 is the number.", difficulty: "easy", kind: "concept" },
  { id: "third", q: "Choose True", options: ["True", "False"], answer: 0, explain: "True is a boolean value.", difficulty: "easy", kind: "concept" },
];

describe("quiz answer and XP presentation", () => {
  it("makes a selection persistent and distinguishable without implying correctness", () => {
    const unselected = renderToStaticMarkup(<QuizOptionButton option="Shows Hi" index={0} selected={false} state="unselected" onChoose={() => {}} />);
    const selected = renderToStaticMarkup(<QuizOptionButton option="Shows Hi" index={0} selected state="selected" onChoose={() => {}} />);
    expect(unselected).toContain('aria-pressed="false"');
    expect(selected).toContain('aria-pressed="true"');
    expect(selected).toContain('data-answer-state="selected"');
    expect(selected).toContain("bg-primary-subtle");
    expect(selected).toContain("Selected");
    expect(selected).not.toMatch(/>Correct<|>Incorrect</);
    expect(unselected).not.toContain("Selected");
  });

  it("keeps multi-line code options on separate readable lines", () => {
    // Indented code triggers the whitespace-token renderer; its newlines must
    // survive as line rows rather than collapsing into one wrapped line.
    const html = renderToStaticMarkup(
      <QuizOptionButton
        option={"if x:\n    print(x)"}
        index={0}
        selected={false}
        state="unselected"
        onChoose={() => {}}
      />,
    );
    expect(html).toContain("flex-col");
    expect((html.match(/inline-flex flex-wrap items-center/g) ?? []).length).toBeGreaterThanOrEqual(2);
  });

  it("keeps green and red feedback with a text label and icon when answer controls lock", () => {
    const correct = renderToStaticMarkup(<QuizOptionButton option="Shows Hi" index={0} selected={false} state="correct" disabled onChoose={() => {}} />);
    const wrong = renderToStaticMarkup(<QuizOptionButton option="Stores Hi" index={1} selected state="incorrect" disabled onChoose={() => {}} />);
    expect(correct).toContain("bg-success-subtle");
    expect(correct).toContain("Correct");
    expect(correct).toContain("lucide-circle-check");
    expect(wrong).toContain("bg-danger-subtle");
    expect(wrong).toContain("Incorrect");
    expect(wrong).toContain("lucide-circle-x");
    expect(wrong).toContain('disabled=""');
  });

  it("matches final answers by question identity and shows the selected and expected answer", () => {
    const html = renderToStaticMarkup(<QuizReview questions={questions} answers={[
      { questionId: "second", chosen: 0, correct: false },
      { questionId: "first", chosen: 0, correct: true },
    ]} />);
    const rows = html.match(/<li\b.*?<\/li>/g)!;
    expect(rows).toHaveLength(3);
    // The missed questions come first, with their own numbers; the right ones are folded under them.
    expect(rows[0]).toContain('data-answer-state="incorrect"');
    expect(rows[0]).toContain("bg-danger-subtle");
    expect(rows[0]).toContain("Correct answer</p>");
    expect(rows[0]).toContain(">42</span>");
    expect(rows[0]).toContain("You answered</p>");
    expect(rows[0]).toContain(">apple</span>");
    expect(rows[1]).toContain("Unanswered");
    expect(rows[1]).toContain("No answer given. This counts as incorrect.");
    expect(rows[2]).toContain('data-answer-state="correct"');
    expect(rows[2]).toContain("bg-success-subtle");
    expect(html.indexOf("<details")).toBeLessThan(html.indexOf(rows[2]));
    expect(html.indexOf("<details")).toBeGreaterThan(html.indexOf(rows[1]));
  });

  it("renders the server award directly instead of deriving XP from the visible score", () => {
    const html = renderToStaticMarkup(<QuizXpAward earnedXp={5} />);
    expect(html).toContain("+5 XP");
  });

  it("distinguishes zero additional XP and historical unknown XP", () => {
    const zero = renderToStaticMarkup(<QuizXpAward earnedXp={0} />);
    const unknown = renderToStaticMarkup(<QuizXpAward earnedXp={null} />);
    expect(zero).toContain("No new XP");
    expect(zero).not.toMatch(/\+\d/);
    expect(unknown).toContain("no recorded XP award");
    expect(unknown).not.toContain("No new XP");
  });

  const after = { pass: { href: "/lesson/variables", label: "Next lesson" }, miss: { href: "/lesson/first-program", label: "Read the lesson again" } };

  it("does not render answer keys or explanations on the signed-in start screen", () => {
    const html = renderToStaticMarkup(<QuizRunner questions={questions.map(publicQuestion)} title="Quiz" mode="practice" scope="lesson" targetId="first-program" signedIn after={after} />);
    expect(html).toContain("Start quiz");
    expect(html).not.toContain(questions[0].explain);
    expect(html).not.toContain("Correct answer:");
    expect(html).not.toContain("Shows Hi");
  });

  it("asks a guest to sign in before a quiz starts and shows no questions or XP", () => {
    const html = renderToStaticMarkup(<QuizRunner questions={questions.map(publicQuestion)} title="Practice" mode="practice" scope="lesson" targetId="first-program" signedIn={false} after={after} />);
    expect(html).toContain('data-testid="quiz-signin"');
    expect(html).toContain("Sign in to start quiz");
    expect(html).not.toContain("XP earned");
    expect(html).not.toContain("Shows Hi");
  });

  it("promises no timer on the start screen", () => {
    const html = renderToStaticMarkup(<QuizRunner questions={questions.map(publicQuestion)} title="Quiz" mode="practice" scope="lesson" targetId="first-program" signedIn after={after} />);
    expect(html).toContain("there is no timer");
    expect(html).not.toMatch(/seconds per question/);
  });
});
