import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vite-plus/test";
import { AnswerInput, AnswerReview, QuestionPrompt, answersOnChoose } from "../src/components/quiz-answer";
import { gradeResponse, publicQuestion, unanswered } from "../src/lib/quiz-kinds";
import type { QuizKind, QuizQuestion } from "../src/lib/quiz-kinds";
import { FULL_LESSONS } from "./helpers/lessons";
import { correctResponse, wrongResponse } from "./helpers/quiz";

const forLoop = FULL_LESSONS.find((lesson) => lesson.id === "for-loop")!;
const ofKind = (kind: QuizKind): QuizQuestion => forLoop.quiz.find((question) => question.kind === kind)!;
const input = (question: QuizQuestion, value = undefined as ReturnType<typeof correctResponse> | undefined) =>
  renderToStaticMarkup(<AnswerInput question={publicQuestion(question)} value={value} onChange={() => {}} labelledBy="prompt" />);

describe("answer controls", () => {
  it("renders the prompt with its kind label, and fill-blank code with a marked blank and its output", () => {
    const html = renderToStaticMarkup(<QuestionPrompt question={publicQuestion(ofKind("fill-blank"))} id="prompt" />);
    expect(html).toContain("Fill the blank");
    expect(html).toContain('id="prompt"');
    expect(html).toContain("(blank)");
    expect(html).toContain("It prints");
    expect(html).not.toContain(">4<"); // the accepted answer for for-loop-q18
  });

  it("offers True and False as toggle buttons", () => {
    const html = input(ofKind("true-false"), { truth: false });
    expect(html).toContain(">True<");
    expect(html).toContain('data-testid="option-1"');
    expect((html.match(/aria-pressed="true"/g) ?? []).length).toBe(1);
  });

  it("lets multi-select toggle several options with check boxes", () => {
    const question = ofKind("multi-select");
    const html = input(question, correctResponse(question));
    expect(html).toContain("Select every option that applies.");
    expect((html.match(/aria-pressed="true"/g) ?? []).length).toBe(3);
  });

  it("labels the fill-blank text box and turns off autocorrect", () => {
    const html = input(ofKind("fill-blank"), { text: "4" });
    expect(html).toContain("Your answer for the blank");
    expect(html).toContain('data-testid="input-blank"');
    expect(html.toLowerCase()).toContain('spellcheck="false"');
    expect(html).toContain('value="4"');
  });

  it("moves order-lines with labelled buttons, the first up and last down disabled", () => {
    const html = input(ofKind("order-lines"));
    expect(html).toContain('aria-label="Move line 1 up"');
    expect(html).toContain('aria-label="Move line 4 down"');
    expect(html).toMatch(/aria-label="Move line 1 up"[^>]*disabled=""|disabled=""[^>]*aria-label="Move line 1 up"/);
    expect(html).toContain('role="status"');
    expect(html).not.toContain("draggable");
  });

  it("gives match-output one labelled select per snippet and lists every output once", () => {
    const question = ofKind("match-output");
    const html = input(question);
    if (question.kind !== "match-output") throw new Error("kind");
    for (let index = 1; index <= question.pairs.length; index += 1) expect(html).toContain(`Snippet ${index} prints`);
    expect((html.match(/Output [A-Z]</g) ?? []).length).toBe(question.pairs.length);
  });

  it("checks one-click kinds on choose and waits for Check answer on the rest", () => {
    expect(answersOnChoose(publicQuestion(ofKind("concept")))).toBe(true);
    expect(answersOnChoose(publicQuestion(ofKind("true-false")))).toBe(true);
    for (const kind of ["multi-select", "fill-blank", "order-lines", "match-output"] as const) {
      expect(answersOnChoose(publicQuestion(ofKind(kind)))).toBe(false);
    }
  });
});

describe("answer review", () => {
  const kinds: QuizKind[] = ["concept", "true-false", "multi-select", "fill-blank", "order-lines", "match-output"];

  it("shows the key and the learner's answer for every kind", () => {
    for (const kind of kinds) {
      const question = ofKind(kind);
      const wrong = renderToStaticMarkup(<AnswerReview question={question} answer={gradeResponse(question, wrongResponse(question))} />);
      expect(wrong).toMatch(/Correct (answer|options|program|pairs)|Accepted answers/);
      expect(wrong).toMatch(/You answered|Your order/);
      expect(wrong).toContain("text-danger-text");
      const right = renderToStaticMarkup(<AnswerReview question={question} answer={gradeResponse(question, correctResponse(question))} />);
      expect(right).not.toContain("text-danger-text");
    }
  });

  it("says when a question was not answered", () => {
    const question = ofKind("order-lines");
    const html = renderToStaticMarkup(<AnswerReview question={question} answer={unanswered(question)} />);
    expect(html).toContain("No answer given. This counts as incorrect.");
    expect(html).toContain("Correct program");
  });
});
