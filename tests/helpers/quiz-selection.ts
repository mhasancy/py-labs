import { isChoiceQuestion, type QuizQuestion } from "../../src/content";
import { optionId } from "../../src/lib/assessment-contract";
import { displayOrder } from "../../src/lib/quiz-kinds";

export type TestSelection = { questionId: string } & Record<string, unknown>;

/**
 * The submission a learner would send for any question kind. `right: false`
 * sends a wrong answer for single choice and leaves other kinds unanswered
 * (which also counts wrong), so callers can score exact counts.
 */
export function selectionFor(question: QuizQuestion, right: boolean): TestSelection | undefined {
  if (isChoiceQuestion(question)) {
    const index = right ? question.answer : (question.answer + 1) % question.options.length;
    return { questionId: question.id, chosenOptionId: optionId(question.id, index) };
  }
  if (!right) return undefined;
  switch (question.kind) {
    case "multi-select":
      return { questionId: question.id, chosenOptionIds: question.answers.map((index) => optionId(question.id, index)) };
    case "fill-blank":
      return { questionId: question.id, text: question.accept[0] };
    case "order-lines": {
      const order = displayOrder(question.id, question.lines.length);
      return { questionId: question.id, order: question.lines.map((_, trueIndex) => `${question.id}:L${order.indexOf(trueIndex)}`) };
    }
    case "match-output": {
      const order = displayOrder(question.id, question.pairs.length);
      return {
        questionId: question.id,
        pairs: question.pairs.map((_, index) => ({ snippetId: `${question.id}:s${index}`, outputId: `${question.id}:o${order.indexOf(index)}` })),
      };
    }
  }
}

/** Selections for a list of questions: the first `correctCount` right, the rest wrong or unanswered. */
export function selectionsFor(questions: QuizQuestion[], correctCount = Infinity): TestSelection[] {
  return questions.flatMap((question, index) => {
    const selection = selectionFor(question, index < correctCount);
    return selection ? [selection] : [];
  });
}
