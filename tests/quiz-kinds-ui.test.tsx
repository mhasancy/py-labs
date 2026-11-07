import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vite-plus/test";
import { NonChoiceInput, NonChoiceReview, hasAnswer } from "../src/components/quiz-kinds";
import { QuizReview } from "../src/components/quiz";
import { publicQuestion } from "../src/lib/assessment-contract";
import { loadLesson, type QuizQuestion } from "../src/content";
import type { PublicNonChoice } from "../src/lib/quiz-kinds";

async function bank() {
  return (await loadLesson("for-loop"))!.quiz;
}
const noop = () => undefined;

describe("non-choice quiz inputs", () => {
  it("renders labelled, keyboard-reachable controls for every kind", async () => {
    const questions = await bank();
    const render = (kind: string) => {
      const question = publicQuestion(questions.find((item) => item.kind === kind)!) as PublicNonChoice;
      return renderToStaticMarkup(<NonChoiceInput question={question} answer={undefined} disabled={false} onChange={noop} />);
    };
    expect(render("multi-select")).toMatch(/<fieldset[^>]*>[\s\S]*<legend[^>]*>Choose all that apply/);
    expect(render("multi-select").match(/type="checkbox"/g)).toHaveLength(4);
    expect(render("fill-blank")).toMatch(/<label[^>]*for="[^"]+"[^>]*>Text for the gap/);
    const order = render("order-lines");
    expect(order.match(/aria-label="Move line \d+ (up|down)"/g)).toHaveLength(8);
    expect(order).toContain("disabled");
    const match = render("match-output");
    expect(match.match(/<select/g)).toHaveLength(4);
    expect(match.match(/Output for snippet \d/g)).toHaveLength(4);
  });

  it("counts an answer only when it is submittable", async () => {
    const questions = await bank();
    const get = (kind: string) => publicQuestion(questions.find((item) => item.kind === kind)!);
    expect(hasAnswer(get("multi-select"), { chosenOptionIds: [] })).toBe(false);
    expect(hasAnswer(get("multi-select"), { chosenOptionIds: ["x:0"] })).toBe(true);
    expect(hasAnswer(get("fill-blank"), { text: "  " })).toBe(false);
    expect(hasAnswer(get("fill-blank"), { text: "2" })).toBe(true);
    expect(hasAnswer(get("order-lines"), undefined)).toBe(false);
    expect(hasAnswer(get("match-output"), { pairs: [] })).toBe(false);
  });

  it("shows the key and the learner's answer only in the finalized review", async () => {
    const questions = await bank();
    const fill = questions.find((item) => item.kind === "fill-blank")!;
    const html = renderToStaticMarkup(<QuizReview questions={[fill] as QuizQuestion[]} answers={[{ questionId: fill.id, chosen: -1, correct: false, response: "3" }]} />);
    expect(html).toContain("Correct answer:");
    expect(html).toContain("You answered:");
    expect(html).toContain(">3<");
    const unanswered = renderToStaticMarkup(<NonChoiceReview question={fill as never} response={undefined} />);
    expect(unanswered).toContain("No answer given");
  });
});
