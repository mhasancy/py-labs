/**
 * Shape checks for a lesson's scored quiz (content/quizzes/<id>.json). The
 * content build fails on any bad question, so grading never meets a malformed
 * one. Questions are returned unchanged: the generated quiz and its
 * `quizRevision` digest stay byte-identical to the authored file. Running the
 * code in fill-blank, order-lines, match-output and predict-output questions
 * is a separate step: script/validate-quiz.mjs.
 *
 * Kinds and their fields (every kind also has id, q, explain, difficulty, kind):
 * - concept, predict-output, syntax, spot-the-bug: options, answer (index)
 * - true-false: answer (boolean)
 * - multi-select: options, answer (ascending indexes of every correct option)
 * - fill-blank: code (with one ____ blank), answer (accepted tokens), output
 * - order-lines: lines (in the correct order), output
 * - match-output: pairs ({ code, output }, outputs unique)
 * Mirrors the types in src/lib/quiz-kinds.ts.
 */

export const CHOICE_KINDS = ["concept", "predict-output", "syntax", "spot-the-bug"];
export const QUIZ_KINDS = [...CHOICE_KINDS, "true-false", "multi-select", "fill-blank", "order-lines", "match-output"];
/** Same as BLANK and MAX_BLANK_LENGTH in src/lib/quiz-kinds.ts. */
export const BLANK = "____";
const MAX_BLANK_LENGTH = 200;
const DIFFICULTIES = ["easy", "medium", "hard"];
const MAX_QUESTIONS = 40;
const COMMON = ["id", "q", "explain", "difficulty", "kind"];
const FIELDS = {
  choice: ["options", "answer"],
  "true-false": ["answer"],
  "multi-select": ["options", "answer"],
  "fill-blank": ["code", "answer", "output"],
  "order-lines": ["lines", "output"],
  "match-output": ["pairs"],
};

const isText = (value) => typeof value === "string" && value.trim().length > 0;
const unique = (values) => new Set(values).size === values.length;
const isTextList = (value, min, max) =>
  Array.isArray(value) && value.length >= min && value.length <= max && value.every(isText) && unique(value);

/**
 * Checks one lesson's quiz bank.
 * @returns the questions, unchanged, in the shape `QuizQuestion` describes
 */
export function checkQuizQuestions(lessonId, bank) {
  const fail = (message) => {
    throw new Error(`[content] content/quizzes/${lessonId}.json: ${message}`);
  };
  if (!bank || bank.lessonId !== lessonId) fail("lessonId must match the file name");
  const questions = bank.questions;
  if (!Array.isArray(questions) || questions.length === 0) fail("questions must be a non-empty array");
  if (questions.length > MAX_QUESTIONS) fail(`at most ${MAX_QUESTIONS} questions per lesson`);
  const ids = new Set();

  for (const [index, question] of questions.entries()) {
    const where = `question ${index} (${question?.id ?? "no id"})`;
    if (!question || typeof question !== "object") fail(`${where} is not an object`);
    // Question ids start with the lesson id: findQuestion loads only lessons whose id prefixes it.
    if (typeof question.id !== "string" || !question.id.startsWith(lessonId) || question.id.length > 120) {
      fail(`${where} needs an id that starts with "${lessonId}", at most 120 characters`);
    }
    if (ids.has(question.id)) fail(`duplicate question id ${question.id}`);
    ids.add(question.id);
    if (!QUIZ_KINDS.includes(question.kind)) fail(`${where} has unknown kind ${question.kind}`);
    if (!isText(question.q)) fail(`${where} needs a prompt in q`);
    if (!isText(question.explain)) fail(`${where} needs an explanation`);
    if (!DIFFICULTIES.includes(question.difficulty)) fail(`${where} difficulty must be one of ${DIFFICULTIES.join(", ")}`);

    const group = CHOICE_KINDS.includes(question.kind) ? "choice" : question.kind;
    const allowed = new Set([...COMMON, ...FIELDS[group]]);
    const extra = Object.keys(question).filter((key) => !allowed.has(key));
    if (extra.length) fail(`${where} (${question.kind}) has unexpected fields: ${extra.join(", ")}`);
    checkKind(group, question, (message) => fail(`${where} (${question.kind}) ${message}`));
  }
  return questions;
}

function checkKind(group, question, fail) {
  const { answer } = question;
  switch (group) {
    case "choice":
      if (!isTextList(question.options, 2, 6)) fail("needs 2 to 6 unique options");
      if (!Number.isInteger(answer) || answer < 0 || answer >= question.options.length) fail("answer must be an option index");
      return;
    case "true-false":
      if (typeof answer !== "boolean") fail("answer must be true or false");
      return;
    case "multi-select":
      if (!isTextList(question.options, 3, 8)) fail("needs 3 to 8 unique options");
      if (
        !Array.isArray(answer) ||
        answer.length === 0 ||
        answer.length >= question.options.length ||
        !answer.every((value, i) => Number.isInteger(value) && value >= 0 && value < question.options.length && (i === 0 || value > answer[i - 1]))
      ) {
        fail("answer must list ascending option indexes: at least one, and not every option");
      }
      return;
    case "fill-blank":
      if (!isText(question.code) || question.code.split(BLANK).length !== 2) fail(`code must contain exactly one ${BLANK} blank`);
      if (
        !Array.isArray(answer) ||
        answer.length === 0 ||
        !unique(answer) ||
        !answer.every((value) => isText(value) && value === value.trim() && !value.includes("\n") && value.length <= MAX_BLANK_LENGTH)
      ) {
        fail(`answer must list unique one-line tokens without surrounding spaces, at most ${MAX_BLANK_LENGTH} characters`);
      }
      if (typeof question.output !== "string") fail("needs the program's output");
      return;
    case "order-lines":
      if (!isTextList(question.lines, 3, 12)) fail("needs 3 to 12 unique lines (identical lines would make two orders correct)");
      if (typeof question.output !== "string") fail("needs the program's output");
      return;
    case "match-output": {
      const { pairs } = question;
      if (!Array.isArray(pairs) || pairs.length < 2 || pairs.length > 6) fail("needs 2 to 6 pairs");
      for (const pair of pairs) {
        if (!pair || Object.keys(pair).sort().join() !== "code,output" || !isText(pair.code) || typeof pair.output !== "string") {
          fail("each pair is { code, output } with non-empty code");
        }
      }
      if (!unique(pairs.map((pair) => pair.output))) fail("outputs must be unique, or two matchings would be correct");
      if (!unique(pairs.map((pair) => pair.code))) fail("snippets must be unique");
      return;
    }
  }
}

/** Question count per kind, in QUIZ_KINDS order; kinds without questions are left out. */
export function quizKindCounts(questions) {
  const counts = {};
  for (const kind of QUIZ_KINDS) {
    const count = questions.filter((question) => question.kind === kind).length;
    if (count) counts[kind] = count;
  }
  return counts;
}
