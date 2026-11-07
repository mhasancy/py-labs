/**
 * Question kinds beyond single choice: public projection (no answer keys),
 * deterministic presentation shuffles and exact server grading.
 *
 * The shuffle only decides what the learner sees first. It is derived from the
 * question id so the server can map a displayed position back to the true one
 * without storing per-attempt state; the answer keys themselves never leave
 * the server before finalization.
 */
import { QUIZ_KINDS } from "@/content/kinds";
import type { FillBlankQuestion, MatchOutputQuestion, MultiSelectQuestion, OrderLinesQuestion, QuizKind, QuizQuestion } from "@/content";

/** Learner-facing name of each question kind. */
export const QUIZ_KIND_LABEL: Record<QuizKind, string> = {
  concept: "Concept",
  "predict-output": "Predict the output",
  "spot-the-bug": "Spot the bug",
  syntax: "Syntax",
  "true-false": "True or false",
  "multi-select": "Choose all that apply",
  "fill-blank": "Fill the blank",
  "order-lines": "Order the lines",
  "match-output": "Match the output",
};

export const isQuizKind = (value: string | undefined): value is QuizKind => value !== undefined && (QUIZ_KINDS as readonly string[]).includes(value);

export type LabelledItem = { id: string; text: string };
type PublicBase = { id: string; q: string; difficulty: "easy" | "medium" | "hard" };
export type PublicNonChoice =
  | (PublicBase & { kind: "multi-select"; options: string[] })
  | (PublicBase & { kind: "fill-blank"; code: string; expectedOutput: string })
  | (PublicBase & { kind: "order-lines"; lines: LabelledItem[]; expectedOutput: string })
  | (PublicBase & { kind: "match-output"; snippets: LabelledItem[]; outputs: LabelledItem[] });

/** The answer payload for one question; which field is read depends on the question's own kind. */
export type KindAnswer = {
  chosenOptionId?: string;
  chosenOptionIds?: string[];
  text?: string;
  order?: string[];
  pairs?: { snippetId: string; outputId: string }[];
};

/** What the learner submitted, in true (unshuffled) terms, stored for the result view. */
export type KindResponse = number[] | string | string[] | [number, number][];

export const FILL_BLANK_MAX = 200;

/** Deterministic permutation of 0..n-1 that is never the identity for n >= 2. */
export function displayOrder(seed: string, n: number): number[] {
  let state = 2166136261;
  for (let i = 0; i < seed.length; i++) state = Math.imul(state ^ seed.charCodeAt(i), 16777619) >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  if (n > 1 && order.every((value, i) => value === i)) order.push(order.shift()!);
  return order;
}

const lineId = (questionId: string, position: number) => `${questionId}:L${position}`;
const snippetId = (questionId: string, index: number) => `${questionId}:s${index}`;
const outputId = (questionId: string, position: number) => `${questionId}:o${position}`;

export function publicNonChoice(question: Exclude<QuizQuestion, { answer: number }>): PublicNonChoice {
  const base = { id: question.id, q: question.q, difficulty: question.difficulty };
  switch (question.kind) {
    case "multi-select":
      return { ...base, kind: question.kind, options: question.options };
    case "fill-blank":
      return { ...base, kind: question.kind, code: question.code, expectedOutput: question.expectedOutput };
    case "order-lines": {
      const order = displayOrder(question.id, question.lines.length);
      return {
        ...base,
        kind: question.kind,
        expectedOutput: question.expectedOutput,
        lines: order.map((trueIndex, position) => ({ id: lineId(question.id, position), text: question.lines[trueIndex] })),
      };
    }
    case "match-output": {
      const order = displayOrder(question.id, question.pairs.length);
      return {
        ...base,
        kind: question.kind,
        snippets: question.pairs.map((pair, index) => ({ id: snippetId(question.id, index), text: pair.snippet })),
        outputs: order.map((trueIndex, position) => ({ id: outputId(question.id, position), text: question.pairs[trueIndex].output })),
      };
    }
  }
}

/** Thrown for a malformed (not merely wrong) answer so the caller can reject the whole submission. */
export class KindAnswerError extends Error {}

const sameSet = (a: number[], b: number[]) => a.length === b.length && [...a].sort((x, y) => x - y).every((value, i) => value === [...b].sort((x, y) => x - y)[i]);

function parsePosition(id: string, prefix: string, count: number): number {
  if (!id.startsWith(prefix)) throw new KindAnswerError("Invalid answer option.");
  const text = id.slice(prefix.length);
  const value = Number(text);
  if (!/^\d+$/.test(text) || value >= count) throw new KindAnswerError("Invalid answer option.");
  return value;
}

export function gradeMultiSelect(question: MultiSelectQuestion, answer: KindAnswer): { correct: boolean; response: number[] } {
  const ids = answer.chosenOptionIds;
  if (!ids) return { correct: false, response: [] };
  const chosen = ids.map((id) => parsePosition(id, `${question.id}:`, question.options.length));
  if (new Set(chosen).size !== chosen.length) throw new KindAnswerError("Invalid answer option.");
  return { correct: sameSet(chosen, question.answers), response: chosen };
}

export function gradeFillBlank(question: FillBlankQuestion, answer: KindAnswer): { correct: boolean; response: string } {
  const text = (answer.text ?? "").trim();
  if (text.length > FILL_BLANK_MAX) throw new KindAnswerError("Answer too long.");
  return { correct: text.length > 0 && question.accept.includes(text), response: text };
}

export function gradeOrderLines(question: OrderLinesQuestion, answer: KindAnswer): { correct: boolean; response: string[] } {
  if (!answer.order) return { correct: false, response: [] };
  const n = question.lines.length;
  if (answer.order.length !== n) throw new KindAnswerError("Invalid answer option.");
  const order = displayOrder(question.id, n);
  const trueIndexes = answer.order.map((id) => order[parsePosition(id, `${question.id}:L`, n)]);
  if (new Set(trueIndexes).size !== n) throw new KindAnswerError("Invalid answer option.");
  return { correct: trueIndexes.every((value, i) => value === i), response: trueIndexes.map((index) => question.lines[index]) };
}

export function gradeMatchOutput(question: MatchOutputQuestion, answer: KindAnswer): { correct: boolean; response: [number, number][] } {
  if (!answer.pairs) return { correct: false, response: [] };
  const n = question.pairs.length;
  const order = displayOrder(question.id, n);
  const seenSnippets = new Set<number>();
  const seenOutputs = new Set<number>();
  const response: [number, number][] = answer.pairs.map((pair) => {
    const snippet = parsePosition(pair.snippetId, `${question.id}:s`, n);
    const output = order[parsePosition(pair.outputId, `${question.id}:o`, n)];
    if (seenSnippets.has(snippet) || seenOutputs.has(output)) throw new KindAnswerError("Invalid answer option.");
    seenSnippets.add(snippet);
    seenOutputs.add(output);
    return [snippet, output];
  });
  return { correct: response.length === n && response.every(([snippet, output]) => snippet === output), response };
}
