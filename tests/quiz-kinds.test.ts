import { describe, expect, it } from "vite-plus/test";
import { quizSubmissionSchema, responseOf, reviewSubmissionSchema } from "../src/lib/assessment-contract";
import {
  BLANK,
  CHOICE_KINDS,
  InvalidResponseError,
  QUIZ_KINDS,
  QUIZ_KIND_INFO,
  answerText,
  correctLineOrder,
  correctMatches,
  gradeResponse,
  optionId,
  permutation,
  publicQuestion,
  wasAnswered,
} from "../src/lib/quiz-kinds";
import type { QuizQuestion, QuizResponse } from "../src/lib/quiz-kinds";
import * as content from "../script/content/quiz-questions.mjs";
import { questionPrograms, runMatches } from "../script/validate-quiz.mjs";
import { FULL_LESSONS } from "./helpers/lessons";
import { correctResponse, wrongResponse } from "./helpers/quiz";

const base = { q: "Prompt", explain: "Because.", difficulty: "easy" as const };
const choiceQ: QuizQuestion = { ...base, id: "t-choice", kind: "concept", options: ["a", "b", "c"], answer: 1 };
const truthQ: QuizQuestion = { ...base, id: "t-truth", kind: "true-false", answer: false };
const multiQ: QuizQuestion = { ...base, id: "t-multi", kind: "multi-select", options: ["a", "b", "c", "d"], answer: [0, 2] };
const blankQ: QuizQuestion = { ...base, id: "t-blank", kind: "fill-blank", code: `print(${BLANK}(x))`, answer: ["len", "list"], output: "3" };
const linesQ: QuizQuestion = { ...base, id: "t-lines", kind: "order-lines", lines: ["a = 1", "b = a + 1", "print(b)"], output: "2" };
const matchQ: QuizQuestion = {
  ...base,
  id: "t-match",
  kind: "match-output",
  pairs: [
    { code: "print(1)", output: "1" },
    { code: "print(2)", output: "2" },
    { code: "print(3)", output: "3" },
  ],
};
const ALL = [choiceQ, truthQ, multiQ, blankQ, linesQ, matchQ];
const grade = (question: QuizQuestion, response: QuizResponse) => gradeResponse(question, response).correct;

describe("quiz kinds", () => {
  it("lists every kind once, with a label and instruction, and keeps the content build in step", () => {
    expect(QUIZ_KINDS).toHaveLength(9);
    expect(new Set(QUIZ_KINDS).size).toBe(9);
    for (const kind of QUIZ_KINDS) expect(QUIZ_KIND_INFO[kind].label && QUIZ_KIND_INFO[kind].instruction).toBeTruthy();
    expect(content.QUIZ_KINDS).toEqual([...QUIZ_KINDS]);
    expect(content.CHOICE_KINDS).toEqual([...CHOICE_KINDS]);
    expect(content.BLANK).toBe(BLANK);
  });

  it("shuffles deterministically into a real permutation that is never the authored order", () => {
    for (let count = 2; count <= 12; count += 1) {
      for (const seed of ["a", "for-loop-q19:lines", "x".repeat(50)]) {
        const order = permutation(seed, count);
        expect(order).toEqual(permutation(seed, count));
        expect([...order].sort((a, b) => a - b)).toEqual(Array.from({ length: count }, (_, i) => i));
        expect(order).not.toEqual(Array.from({ length: count }, (_, i) => i));
      }
    }
    expect(permutation("solo", 1)).toEqual([0]);
  });
});

describe("public projection", () => {
  it("never carries a key, an explanation, match pairs or the authored line order", () => {
    for (const question of ALL) {
      const shown = publicQuestion(question) as Record<string, unknown>;
      expect(shown).not.toHaveProperty("answer");
      expect(shown).not.toHaveProperty("explain");
      expect(shown).not.toHaveProperty("pairs");
      expect(shown.kind).toBe(question.kind);
    }
    const lines = publicQuestion(linesQ);
    if (lines.kind !== "order-lines") throw new Error("kind");
    expect(lines.lines.map((line) => line.text)).not.toEqual(linesQ.kind === "order-lines" ? linesQ.lines : []);
    expect(lines.lines.map((line) => line.id)).toEqual(["line-0", "line-1", "line-2"]);
    const match = publicQuestion(matchQ);
    if (match.kind !== "match-output") throw new Error("kind");
    expect(match.snippets.map((snippet) => snippet.code)).toEqual(["print(1)", "print(2)", "print(3)"]);
    expect(match.outputs.map((output) => output.text)).not.toEqual(["1", "2", "3"]);
  });

  it("keeps a fill-blank program and target output, which are not keys", () => {
    expect(publicQuestion(blankQ)).toMatchObject({ code: `print(${BLANK}(x))`, output: "3" });
  });
});

describe("grading", () => {
  it("grades the keyed response correct and a well-formed other response wrong, for every kind", () => {
    for (const question of ALL) {
      expect(grade(question, correctResponse(question))).toBe(true);
      expect(grade(question, wrongResponse(question))).toBe(false);
    }
  });

  it("maps true and false to chosen 0 and 1", () => {
    expect(gradeResponse(truthQ, { truth: true }).chosen).toBe(0);
    expect(gradeResponse(truthQ, { truth: false })).toMatchObject({ chosen: 1, correct: true });
  });

  it("requires exactly the keyed set for multi-select", () => {
    const ids = (indexes: number[]) => ({ chosenOptionIds: indexes.map((index) => optionId(multiQ.id, index)) });
    expect(grade(multiQ, ids([2, 0]))).toBe(true);
    expect(grade(multiQ, ids([0]))).toBe(false);
    expect(grade(multiQ, ids([0, 1, 2]))).toBe(false);
    expect(grade(multiQ, ids([]))).toBe(false);
    expect(() => grade(multiQ, ids([0, 0]))).toThrow(InvalidResponseError);
    expect(() => grade(multiQ, { chosenOptionIds: ["t-multi:9"] })).toThrow(InvalidResponseError);
  });

  it("trims only the surrounding whitespace of a fill-blank answer", () => {
    expect(grade(blankQ, { text: "  len\t" })).toBe(true);
    expect(grade(blankQ, { text: "list" })).toBe(true);
    expect(grade(blankQ, { text: "LEN" })).toBe(false);
    expect(grade(blankQ, { text: "l en" })).toBe(false);
    expect(gradeResponse(blankQ, { text: " len " }).response).toEqual({ text: "len" });
  });

  it("compares order-lines by line id and rejects anything but a permutation", () => {
    if (linesQ.kind !== "order-lines") throw new Error("kind");
    const order = correctLineOrder(linesQ);
    expect(grade(linesQ, { order })).toBe(true);
    expect(grade(linesQ, { order: [order[1], order[0], order[2]] })).toBe(false);
    expect(() => grade(linesQ, { order: order.slice(0, 2) })).toThrow(InvalidResponseError);
    expect(() => grade(linesQ, { order: [order[0], order[0], order[1]] })).toThrow(InvalidResponseError);
    expect(() => grade(linesQ, { order: [order[0], order[1], "line-9"] })).toThrow(InvalidResponseError);
  });

  it("needs every snippet matched to its own output, and rejects unknown or repeated snippets", () => {
    if (matchQ.kind !== "match-output") throw new Error("kind");
    const pairs = correctMatches(matchQ);
    expect(grade(matchQ, { matches: [...pairs].reverse() })).toBe(true);
    expect(grade(matchQ, { matches: pairs.slice(0, 2) })).toBe(false);
    expect(() => grade(matchQ, { matches: [...pairs, pairs[0]] })).toThrow(InvalidResponseError);
    expect(() => grade(matchQ, { matches: [{ snippetId: "snippet-7", outputId: pairs[0].outputId }] })).toThrow(InvalidResponseError);
    expect(() => grade(matchQ, { matches: [{ snippetId: pairs[0].snippetId, outputId: "output-9" }] })).toThrow(InvalidResponseError);
  });

  it("rejects a response shaped for another kind", () => {
    expect(() => grade(choiceQ, { truth: true })).toThrow(InvalidResponseError);
    expect(() => grade(truthQ, { chosenOptionId: optionId(truthQ.id, 0) })).toThrow(InvalidResponseError);
    expect(() => grade(blankQ, { order: [] })).toThrow(InvalidResponseError);
    expect(() => grade(choiceQ, { chosenOptionId: "t-choice:7" })).toThrow("Invalid answer option.");
  });

  it("tells an answered question from an unanswered one", () => {
    expect(wasAnswered(undefined)).toBe(false);
    expect(wasAnswered({ chosen: -1 })).toBe(false);
    expect(wasAnswered({ chosen: 0 })).toBe(true);
    expect(wasAnswered({ chosen: -1, response: { text: "" } })).toBe(true);
  });

  it("states the correct answer as text for flashcards", () => {
    expect(answerText(choiceQ)).toBe("b");
    expect(answerText(truthQ)).toBe("False");
    expect(answerText(multiQ)).toBe("a\nc");
    expect(answerText(blankQ)).toBe("len");
    expect(answerText(linesQ)).toBe("a = 1\nb = a + 1\nprint(b)");
    expect(answerText(matchQ)).toContain("print(2)\nprints 2");
  });
});

describe("wire schemas", () => {
  const attemptId = "6f1c2f8e-3a4b-4c5d-8e9f-0a1b2c3d4e5f";
  it("accepts one strict shape per kind and nothing mixed", () => {
    const selections = ALL.map((question) => ({ questionId: question.id, ...correctResponse(question) }));
    expect(quizSubmissionSchema.safeParse({ attemptId, selections }).success).toBe(true);
    for (const bad of [
      { questionId: "q", chosenOptionId: "q:0", truth: true },
      { questionId: "q" },
      { questionId: "q", text: "x".repeat(201) },
      { questionId: "q", order: Array.from({ length: 21 }, (_, i) => `line-${i}`) },
      { questionId: "q", matches: [{ snippetId: "snippet-0", outputId: "output-0", extra: 1 }] },
      { questionId: "q", truth: "yes" },
      { questionId: "q", chosenOptionId: "q:0", correct: true },
    ]) {
      expect(quizSubmissionSchema.safeParse({ attemptId, selections: [bad] }).success).toBe(false);
    }
  });

  it("accepts a review answer of any kind with its card fields, and strips them back to the answer", () => {
    const card = { id: 3, questionId: "q", revision: 0, curriculumRevision: "a".repeat(64) };
    for (const question of ALL) {
      const response = correctResponse(question);
      const parsed = reviewSubmissionSchema.safeParse({ ...card, ...response });
      expect(parsed.success).toBe(true);
      expect(responseOf(parsed.data as Record<string, unknown>)).toEqual(response);
    }
    expect(reviewSubmissionSchema.safeParse({ ...card, truth: true, text: "x" }).success).toBe(false);
  });
});

describe("content shape checks", () => {
  const bank = (questions: unknown[]) => ({ lessonId: "t", questions });
  const check = (question: Record<string, unknown>) => () => content.checkQuizQuestions("t", bank([question]));

  it("accepts every authored bank unchanged and counts kinds per lesson", () => {
    for (const lesson of FULL_LESSONS) {
      expect(content.checkQuizQuestions(lesson.id, { lessonId: lesson.id, questions: lesson.quiz })).toBe(lesson.quiz);
      expect(Object.values(lesson.quizKinds).reduce((sum, count) => sum + (count ?? 0), 0)).toBe(lesson.quiz.length);
    }
    const forLoop = FULL_LESSONS.find((lesson) => lesson.id === "for-loop")!;
    expect(Object.keys(forLoop.quizKinds)).toEqual(QUIZ_KINDS.filter((kind) => forLoop.quizKinds[kind]));
    for (const kind of ["true-false", "multi-select", "fill-blank", "order-lines", "match-output"] as const) {
      expect(forLoop.quizKinds[kind]).toBeGreaterThan(0);
    }
  });

  it("accepts a well-formed question of each kind", () => {
    for (const question of ALL) expect(check({ ...question, id: `t-${question.kind}` })).not.toThrow();
  });

  it("rejects malformed questions", () => {
    const cases: [Record<string, unknown>, RegExp][] = [
      [{ ...choiceQ, id: "other-1" }, /starts with "t"/],
      [{ ...choiceQ, kind: "essay" }, /unknown kind/],
      [{ ...choiceQ, difficulty: "trivial" }, /difficulty/],
      [{ ...choiceQ, explain: "" }, /explanation/],
      [{ ...choiceQ, answer: 3 }, /option index/],
      [{ ...choiceQ, options: ["a", "a"] }, /unique options/],
      [{ ...truthQ, answer: 0 }, /true or false/],
      [{ ...truthQ, options: ["True", "False"] }, /unexpected fields: options/],
      [{ ...multiQ, answer: [2, 0] }, /ascending/],
      [{ ...multiQ, answer: [0, 1, 2, 3] }, /not every option/],
      [{ ...blankQ, code: "print(x)" }, /exactly one ____/],
      [{ ...blankQ, code: `${BLANK} ${BLANK}` }, /exactly one ____/],
      [{ ...blankQ, answer: [" len"] }, /surrounding spaces/],
      [{ ...blankQ, output: undefined }, /output/],
      [{ ...linesQ, lines: ["x = 1", "x = 1", "print(x)"] }, /unique lines/],
      [{ ...matchQ, pairs: [{ code: "a", output: "1" }, { code: "b", output: "1" }] }, /outputs must be unique/],
      [{ ...matchQ, pairs: [{ code: "a", output: "1", answer: 0 }, { code: "b", output: "2" }] }, /\{ code, output \}/],
    ];
    for (const [question, message] of cases) expect(check(question)).toThrow(message);
    expect(() => content.checkQuizQuestions("t", { lessonId: "u", questions: [choiceQ] })).toThrow(/lessonId/);
    expect(() => content.checkQuizQuestions("t", bank([{ ...choiceQ, id: "t-1" }, { ...choiceQ, id: "t-1" }]))).toThrow(/duplicate/);
  });

  it("counts kinds in QUIZ_KINDS order and leaves out empty kinds", () => {
    expect(content.quizKindCounts([matchQ, choiceQ, choiceQ, truthQ])).toEqual({ concept: 2, "true-false": 1, "match-output": 1 });
  });
});

describe("validate-quiz programs", () => {
  it("builds one program per accepted blank, the ordered lines, each snippet and predict-output prompt code", () => {
    expect(questionPrograms(blankQ).map((program: { code: string }) => program.code)).toEqual(["print(len(x))", "print(list(x))"]);
    expect(questionPrograms(linesQ)).toEqual([expect.objectContaining({ code: "a = 1\nb = a + 1\nprint(b)", expect: "2" })]);
    expect(questionPrograms(matchQ)).toHaveLength(3);
    const predict = { ...base, id: "t-p", kind: "predict-output", q: "What prints?<pre>x = 1 < 2\nprint(x)</pre>", options: ["True", "False"], answer: 0 };
    expect(questionPrograms(predict)).toEqual([expect.objectContaining({ code: "x = 1 < 2\nprint(x)", expect: "True", predict: true })]);
    expect(questionPrograms(choiceQ)).toEqual([]);
  });

  it("compares output like the Lab checks and lets a predict-output option name a raised error", () => {
    expect(runMatches({ expect: "1\n2" }, { output: "1  \r\n2\n", error: null })).toBe(true);
    expect(runMatches({ expect: "1" }, { output: "2\n", error: null })).toBe(false);
    expect(runMatches({ expect: "TypeError", predict: true }, { output: "", error: "TypeError" })).toBe(true);
    expect(runMatches({ expect: "TypeError" }, { output: "", error: "TypeError" })).toBe(false);
  });
});
