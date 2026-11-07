/**
 * Question and Lab task kinds, kept apart from `./index` so client components
 * can import them without bundling the curriculum JSON.
 */
import type { QuizQuestion, ChoiceQuestion } from "./index";

export const QUIZ_KINDS = [
  "concept", "predict-output", "spot-the-bug", "syntax",
  "true-false", "multi-select", "fill-blank", "order-lines", "match-output",
] as const;

export const LAB_TASK_KINDS = ["write", "complete", "fix", "predict", "trace", "refactor", "challenge"] as const;

export const isChoiceQuestion = (question: QuizQuestion): question is ChoiceQuestion => "answer" in question;
