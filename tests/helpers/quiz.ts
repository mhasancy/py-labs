/**
 * Builds quiz answers from keyed questions for tests, for every kind. Exams
 * sample across lessons, so a test that answers an exam must not assume
 * single-choice questions.
 */
import { correctLineOrder, correctMatches, isChoiceKind, optionId } from "../../src/lib/quiz-kinds";
import type { ChoiceQuestion, QuizQuestion, QuizResponse } from "../../src/lib/quiz-kinds";

/** The response the server grades correct. */
export function correctResponse(question: QuizQuestion): QuizResponse {
  switch (question.kind) {
    case "true-false":
      return { truth: question.answer };
    case "multi-select":
      return { chosenOptionIds: question.answer.map((index) => optionId(question.id, index)) };
    case "fill-blank":
      return { text: question.answer[0] };
    case "order-lines":
      return { order: correctLineOrder(question) };
    case "match-output":
      return { matches: correctMatches(question) };
    default:
      return { chosenOptionId: optionId(question.id, question.answer) };
  }
}

/** A well-formed response the server grades wrong. */
export function wrongResponse(question: QuizQuestion): QuizResponse {
  switch (question.kind) {
    case "true-false":
      return { truth: !question.answer };
    case "multi-select":
      // The key never holds every option, so all of them is always wrong.
      return { chosenOptionIds: question.options.map((_, index) => optionId(question.id, index)) };
    case "fill-blank":
      return { text: "not-the-answer" };
    case "order-lines":
      // Lines are unique and at least three, so the reverse is never the key.
      return { order: [...correctLineOrder(question)].reverse() };
    case "match-output": {
      const pairs = correctMatches(question);
      return { matches: pairs.map((pair, index) => ({ snippetId: pair.snippetId, outputId: pairs[(index + 1) % pairs.length].outputId })) };
    }
    default:
      return { chosenOptionId: optionId(question.id, (question.answer + 1) % question.options.length) };
  }
}

/** One submission entry, right or wrong. */
export const selectionFor = (question: QuizQuestion, correct = true) => ({
  questionId: question.id,
  ...(correct ? correctResponse(question) : wrongResponse(question)),
});

/** Narrows a question a test knows to be single choice (the browser e2e lessons, for example). */
export function choice(question: QuizQuestion): ChoiceQuestion {
  if (!isChoiceKind(question.kind)) throw new Error(`${question.id} is a ${question.kind} question, not single choice`);
  return question as ChoiceQuestion;
}
