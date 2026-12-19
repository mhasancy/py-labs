/**
 * Quiz question kinds: their shapes, the public projection a learner sees
 * before finalization, and the grading rules. Pure and server-free, so client
 * components can use the labels and projections; only the server holds the
 * keyed questions that `gradeResponse` needs.
 *
 * Trust rules: answer keys and explanations never reach the browser before an
 * attempt is finalized. Order-lines and match-output projections use opaque
 * ids in a shuffled display order, so neither the order nor the ids reveal
 * the key. The shuffle is deterministic per question id: grading recomputes
 * it from the stored snapshot, so changing `permutation` would break open
 * attempts and must be treated like a contract change.
 */

/* ------------------------------------------------------------------ kinds */

/** Single-choice kinds: one correct option among `options`. */
export const CHOICE_KINDS = ["concept", "predict-output", "syntax", "spot-the-bug"] as const;
export const QUIZ_KINDS = [...CHOICE_KINDS, "true-false", "multi-select", "fill-blank", "order-lines", "match-output"] as const;
export type ChoiceKind = (typeof CHOICE_KINDS)[number];
export type QuizKind = (typeof QUIZ_KINDS)[number];

export const isQuizKind = (value: unknown): value is QuizKind =>
  typeof value === "string" && (QUIZ_KINDS as readonly string[]).includes(value);
export const isChoiceKind = (value: unknown): value is ChoiceKind =>
  typeof value === "string" && (CHOICE_KINDS as readonly string[]).includes(value);

/** Display label and one-line instruction for each kind, in the plan's order. */
export const QUIZ_KIND_INFO: Record<QuizKind, { label: string; instruction: string }> = {
  concept: { label: "Concept", instruction: "Pick the one correct statement." },
  "predict-output": { label: "Predict the output", instruction: "Read the code and pick what it prints." },
  syntax: { label: "Syntax", instruction: "Pick the snippet that is valid Python." },
  "spot-the-bug": { label: "Spot the bug", instruction: "Find the line or change that is wrong." },
  "true-false": { label: "True or false", instruction: "Decide whether the statement is true." },
  "multi-select": { label: "Choose all", instruction: "Select every option that applies, and only those." },
  "fill-blank": { label: "Fill the blank", instruction: "Type the missing token so the program prints the output shown." },
  "order-lines": { label: "Order the lines", instruction: "Move the lines into the order that makes a working program." },
  "match-output": { label: "Match the output", instruction: "Pair each snippet with the output it prints." },
};

/** The blank in a fill-blank program. Exactly one per question. */
export const BLANK = "____";
/** Longest fill-blank answer the server accepts. */
export const MAX_BLANK_LENGTH = 200;

/* -------------------------------------------------------------- questions */

type QuestionBase = {
  id: string;
  /** Authored HTML prompt (build-time content; may embed a <pre> code block). */
  q: string;
  explain: string;
  difficulty: "easy" | "medium" | "hard";
};

export type ChoiceQuestion = QuestionBase & { kind: ChoiceKind; options: string[]; answer: number };
export type TrueFalseQuestion = QuestionBase & { kind: "true-false"; answer: boolean };
/** `answer` holds the indexes of every correct option, ascending. */
export type MultiSelectQuestion = QuestionBase & { kind: "multi-select"; options: string[]; answer: number[] };
/** `code` contains BLANK once; any accepted `answer` makes it print `output`. */
export type FillBlankQuestion = QuestionBase & { kind: "fill-blank"; code: string; answer: string[]; output: string };
/** `lines` are in the correct order; joined with newlines they print `output`. */
export type OrderLinesQuestion = QuestionBase & { kind: "order-lines"; lines: string[]; output: string };
/** Each snippet prints its own `output`; outputs are unique within a question. */
export type MatchOutputQuestion = QuestionBase & { kind: "match-output"; pairs: { code: string; output: string }[] };

/** A scored quiz question with its key. Server-only until finalization. */
export type QuizQuestion =
  | ChoiceQuestion
  | TrueFalseQuestion
  | MultiSelectQuestion
  | FillBlankQuestion
  | OrderLinesQuestion
  | MatchOutputQuestion;

/* ----------------------------------------------------------------- public */

type PublicBase = { id: string; q: string; difficulty: QuestionBase["difficulty"] };

/** What the browser receives before finalization: no key, no explanation. */
export type PublicQuestion =
  | (PublicBase & { kind: ChoiceKind; options: string[] })
  | (PublicBase & { kind: "true-false" })
  | (PublicBase & { kind: "multi-select"; options: string[] })
  | (PublicBase & { kind: "fill-blank"; code: string; output: string })
  | (PublicBase & { kind: "order-lines"; lines: { id: string; text: string }[]; output: string })
  | (PublicBase & { kind: "match-output"; snippets: { id: string; code: string }[]; outputs: { id: string; text: string }[] });

/** Option id of a choice or multi-select option. */
export const optionId = (questionId: string, index: number) => `${questionId}:${index}`;

/** 32-bit FNV-1a hash, the shuffle seed. */
function hash(text: string): number {
  let value = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    value ^= text.charCodeAt(i);
    value = Math.imul(value, 0x01000193) >>> 0;
  }
  return value;
}

/**
 * Display order for `count` authored items: `result[position]` is the authored
 * index shown at that position. Deterministic per seed, and never the authored
 * order when there are two or more items.
 */
export function permutation(seed: string, count: number): number[] {
  const order = Array.from({ length: count }, (_, i) => i);
  let state = hash(seed) || 1;
  const next = () => {
    // xorshift32
    state ^= state << 13;
    state >>>= 0;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 0x1_0000_0000;
  };
  for (let i = count - 1; i > 0; i -= 1) {
    const j = Math.floor(next() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  if (count > 1 && order.every((value, i) => value === i)) order.push(order.shift()!);
  return order;
}

const lineOrder = (question: OrderLinesQuestion) => permutation(`${question.id}:lines`, question.lines.length);
const outputOrder = (question: MatchOutputQuestion) => permutation(`${question.id}:outputs`, question.pairs.length);
const lineId = (position: number) => `line-${position}`;
const snippetId = (index: number) => `snippet-${index}`;
const outputItemId = (position: number) => `output-${position}`;

/** The browser copy of a question. Every kind is listed, so a new kind cannot leak a key by default. */
export function publicQuestion(question: QuizQuestion): PublicQuestion {
  const { id, q, difficulty } = question;
  switch (question.kind) {
    case "true-false":
      return { id, q, difficulty, kind: question.kind };
    case "multi-select":
      return { id, q, difficulty, kind: question.kind, options: question.options };
    case "fill-blank":
      return { id, q, difficulty, kind: question.kind, code: question.code, output: question.output };
    case "order-lines":
      return {
        id,
        q,
        difficulty,
        kind: question.kind,
        lines: lineOrder(question).map((authored, position) => ({ id: lineId(position), text: question.lines[authored] })),
        output: question.output,
      };
    case "match-output":
      return {
        id,
        q,
        difficulty,
        kind: question.kind,
        snippets: question.pairs.map((pair, index) => ({ id: snippetId(index), code: pair.code })),
        outputs: outputOrder(question).map((authored, position) => ({ id: outputItemId(position), text: question.pairs[authored].output })),
      };
    default:
      return { id, q, difficulty, kind: question.kind, options: question.options };
  }
}

/* -------------------------------------------------------------- responses */

/** One answer as the browser sends it; exactly one shape per kind. */
export type QuizResponse =
  | { chosenOptionId: string }
  | { truth: boolean }
  | { chosenOptionIds: string[] }
  | { text: string }
  | { order: string[] }
  | { matches: { snippetId: string; outputId: string }[] };

/**
 * Whether a draft counts as an answer before it is sent: a choice is picked,
 * a blank holds text, at least one box is ticked, and every snippet has an
 * output. A cleared field or a half-made match is still unanswered.
 */
export function isAnswered(question: PublicQuestion, response: QuizResponse | undefined): boolean {
  if (!response) return false;
  if ("text" in response) return response.text.trim().length > 0;
  if ("chosenOptionIds" in response) return response.chosenOptionIds.length > 0;
  if ("matches" in response) {
    if (question.kind !== "match-output") return response.matches.length > 0;
    const paired = new Set(response.matches.map((match) => match.snippetId));
    return question.snippets.every((snippet) => paired.has(snippet.id));
  }
  if ("order" in response) return response.order.length > 0;
  return true;
}

/** The stored, validated answer to one question (quiz_attempts.answers, one per question). */
export type GradedAnswer = {
  questionId: string;
  /** Option index for choice kinds (0 True, 1 False for true-false); -1 otherwise or when unanswered. */
  chosen: number;
  correct: boolean;
  /** The validated response for multi-select, fill-blank, order-lines and match-output. */
  response?: QuizResponse;
};

/** A response that does not fit its question: wrong shape, unknown id or a repeated item. */
export class InvalidResponseError extends Error {}

const invalid = (message = "Answers do not match this attempt."): never => {
  throw new InvalidResponseError(message);
};

function optionIndex(question: { id: string; options: string[] }, id: string): number {
  const index = question.options.findIndex((_, i) => optionId(question.id, i) === id);
  return index < 0 ? invalid("Invalid answer option.") : index;
}

/** Both lists hold unique values. */
const sameSet = (a: number[], b: number[]) => a.length === b.length && a.every((value) => b.includes(value));

/** Line ids in the correct order. */
export function correctLineOrder(question: OrderLinesQuestion): string[] {
  const shown = lineOrder(question);
  return question.lines.map((_, authored) => lineId(shown.indexOf(authored)));
}

/** Snippet id to output id for every correct pair. */
export function correctMatches(question: MatchOutputQuestion): { snippetId: string; outputId: string }[] {
  const shown = outputOrder(question);
  return question.pairs.map((_, index) => ({ snippetId: snippetId(index), outputId: outputItemId(shown.indexOf(index)) }));
}

/**
 * Grades one response against its keyed question. Exact rules:
 * - choice and true-false: the one keyed option;
 * - multi-select: exactly the keyed set, no more and no fewer;
 * - fill-blank: an accepted answer after trimming surrounding whitespace only (case and inner spaces count);
 * - order-lines: the line ids in the keyed order; the response must use every line once;
 * - match-output: every snippet paired with its own output.
 * A response of the wrong shape, with unknown ids or repeated items, throws InvalidResponseError.
 */
export function gradeResponse(question: QuizQuestion, response: QuizResponse): GradedAnswer {
  const base = { questionId: question.id };
  switch (question.kind) {
    case "true-false": {
      if (!("truth" in response)) return invalid();
      return { ...base, chosen: response.truth ? 0 : 1, correct: response.truth === question.answer };
    }
    case "multi-select": {
      if (!("chosenOptionIds" in response)) return invalid();
      const picked = response.chosenOptionIds.map((id) => optionIndex(question, id));
      if (new Set(picked).size !== picked.length) invalid();
      return { ...base, chosen: -1, correct: sameSet(picked, question.answer), response: { chosenOptionIds: [...response.chosenOptionIds] } };
    }
    case "fill-blank": {
      if (!("text" in response)) return invalid();
      const text = response.text.trim();
      return { ...base, chosen: -1, correct: question.answer.includes(text), response: { text } };
    }
    case "order-lines": {
      if (!("order" in response)) return invalid();
      const expected = correctLineOrder(question);
      const given = response.order;
      if (given.length !== expected.length || new Set(given).size !== given.length || given.some((id) => !expected.includes(id))) invalid();
      return { ...base, chosen: -1, correct: given.every((id, i) => id === expected[i]), response: { order: [...given] } };
    }
    case "match-output": {
      if (!("matches" in response)) return invalid();
      const expected = correctMatches(question);
      const snippets = new Set(expected.map((pair) => pair.snippetId));
      const outputs = new Set(expected.map((pair) => pair.outputId));
      const seen = new Set<string>();
      for (const match of response.matches) {
        if (!snippets.has(match.snippetId) || !outputs.has(match.outputId) || seen.has(match.snippetId)) invalid();
        seen.add(match.snippetId);
      }
      const given = new Map(response.matches.map((match) => [match.snippetId, match.outputId]));
      const correct = expected.every((pair) => given.get(pair.snippetId) === pair.outputId);
      return { ...base, chosen: -1, correct, response: { matches: response.matches.map((match) => ({ ...match })) } };
    }
    default: {
      if (!("chosenOptionId" in response)) return invalid();
      const chosen = optionIndex(question, response.chosenOptionId);
      return { ...base, chosen, correct: chosen === question.answer };
    }
  }
}

/** Unanswered: counts wrong, like a missing choice. */
export const unanswered = (question: QuizQuestion): GradedAnswer => ({ questionId: question.id, chosen: -1, correct: false });

/** Whether a stored answer records any response at all. */
export const wasAnswered = (answer: Pick<GradedAnswer, "chosen" | "response"> | undefined) =>
  Boolean(answer && (answer.chosen >= 0 || answer.response !== undefined));

/* ----------------------------------------------------------- answer text */

/** The correct answer as plain text, for flashcards and screen-reader summaries. */
export function answerText(question: QuizQuestion): string {
  switch (question.kind) {
    case "true-false":
      return question.answer ? "True" : "False";
    case "multi-select":
      return question.answer.map((index) => question.options[index]).join("\n");
    case "fill-blank":
      return question.answer[0];
    case "order-lines":
      return question.lines.join("\n");
    case "match-output":
      return question.pairs.map((pair) => `${pair.code}\nprints ${pair.output}`).join("\n\n");
    default:
      return question.options[question.answer];
  }
}
