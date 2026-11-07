import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { afterAll, beforeAll, describe, expect, it, vi } from "vite-plus/test";
import { applyLocalMigrations } from "../script/migrations";
import { QUIZ_KINDS, isChoiceQuestion, loadLesson, type QuizQuestion } from "../src/content";
import { publicQuestion } from "../src/lib/assessment-contract";
import { displayOrder, gradeFillBlank, gradeMatchOutput, gradeMultiSelect, gradeOrderLines } from "../src/lib/quiz-kinds";
import { selectionFor, selectionsFor } from "./helpers/quiz-selection";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => undefined, revalidateTag: () => undefined }));
vi.mock("@/lib/rate-limit", () => ({ enforceRateLimit: async () => true }));
vi.mock("@/lib/session", () => ({ currentUser: async () => undefined }));
process.env.PYLABS_DB = join(mkdtempSync(join(tmpdir(), "pylabs-kinds-")), "test.db");

let db: Database.Database;
let closeDb: () => void;
let assessment: typeof import("../src/lib/assessment");
let bank: QuizQuestion[];
const kindOf = (kind: string) => bank.find((question) => question.kind === kind)!;

beforeAll(async () => {
  bank = (await loadLesson("for-loop"))!.quiz;
  db = new Database(process.env.PYLABS_DB);
  db.pragma("foreign_keys = ON");
  applyLocalMigrations(db);
  assessment = await import("../src/lib/assessment");
  closeDb = (await import("../src/db/client")).closeLocalDb;
  for (let id = 1; id <= 4; id++) {
    db.prepare("INSERT INTO users(id,email,username,name,password_hash,active,created_at) VALUES(?,?,?,?,?,1,?)")
      .run(id, `kind${id}@example.test`, `kind${id}`, `Kind ${id}`, "synthetic-test-hash", Date.now());
  }
});
afterAll(() => { closeDb(); db.close(); });

describe("question kind content", () => {
  it("has every kind in the for-loop bank and keeps the bank at 15", () => {
    expect(bank).toHaveLength(15);
    expect([...new Set(bank.map((question) => question.kind))].sort()).toEqual([...QUIZ_KINDS].sort());
  });
});

describe("display shuffle", () => {
  it("is a deterministic non-identity permutation", () => {
    for (let n = 2; n <= 10; n++) {
      const order = displayOrder(`seed-${n}`, n);
      expect([...order].sort((a, b) => a - b)).toEqual(Array.from({ length: n }, (_, i) => i));
      expect(order).not.toEqual(Array.from({ length: n }, (_, i) => i));
      expect(displayOrder(`seed-${n}`, n)).toEqual(order);
    }
  });
});

describe("public projection", () => {
  it("never carries an answer key", () => {
    for (const question of bank) {
      const json = JSON.stringify(publicQuestion(question));
      expect(json).not.toContain(question.explain);
      if (isChoiceQuestion(question)) continue;
      expect(json).not.toMatch(/"(answers|accept|pairs)"/);
    }
    const fill = kindOf("fill-blank");
    expect(JSON.stringify(publicQuestion(fill))).toContain("___");
    const order = publicQuestion(kindOf("order-lines")) as { lines: { id: string; text: string }[] };
    // Shown shuffled, never in the working order.
    expect(order.lines.map((line) => line.text)).not.toEqual((kindOf("order-lines") as { lines: string[] }).lines);
    const match = publicQuestion(kindOf("match-output")) as { snippets: { text: string }[]; outputs: { text: string }[] };
    expect(match.outputs.map((output) => output.text)).not.toEqual((kindOf("match-output") as { pairs: { output: string }[] }).pairs.map((pair) => pair.output));
  });
});

describe("grading by kind", () => {
  it("grades multi-select as an exact set", () => {
    const q = kindOf("multi-select") as Extract<QuizQuestion, { kind: "multi-select" }>;
    const id = (i: number) => `${q.id}:${i}`;
    expect(gradeMultiSelect(q, { chosenOptionIds: q.answers.map(id).reverse() }).correct).toBe(true);
    expect(gradeMultiSelect(q, { chosenOptionIds: [id(0)] }).correct).toBe(false);
    expect(gradeMultiSelect(q, { chosenOptionIds: [...q.answers.map(id), id(2)] }).correct).toBe(false);
    expect(gradeMultiSelect(q, {}).correct).toBe(false);
    expect(() => gradeMultiSelect(q, { chosenOptionIds: [id(0), id(0)] })).toThrow();
    expect(() => gradeMultiSelect(q, { chosenOptionIds: [`${q.id}:9`] })).toThrow();
    expect(() => gradeMultiSelect(q, { chosenOptionIds: ["other:0"] })).toThrow();
  });

  it("trims fill-blank text and otherwise compares exactly", () => {
    const q = kindOf("fill-blank") as Extract<QuizQuestion, { kind: "fill-blank" }>;
    expect(gradeFillBlank(q, { text: `  ${q.accept[0]}\n` }).correct).toBe(true);
    expect(gradeFillBlank(q, { text: `${q.accept[0]}0` }).correct).toBe(false);
    expect(gradeFillBlank(q, { text: "" }).correct).toBe(false);
    expect(gradeFillBlank(q, {}).correct).toBe(false);
    expect(() => gradeFillBlank(q, { text: "x".repeat(201) })).toThrow();
  });

  it("maps shown order-lines positions back to the working order", () => {
    const q = kindOf("order-lines") as Extract<QuizQuestion, { kind: "order-lines" }>;
    const right = selectionFor(q, true)!.order as string[];
    expect(gradeOrderLines(q, { order: right })).toEqual({ correct: true, response: q.lines });
    expect(gradeOrderLines(q, { order: [...right].reverse() }).correct).toBe(false);
    expect(() => gradeOrderLines(q, { order: right.slice(1) })).toThrow();
    expect(() => gradeOrderLines(q, { order: [right[0], right[0], ...right.slice(2)] })).toThrow();
    expect(() => gradeOrderLines(q, { order: right.map((id) => `${id}9`) })).toThrow();
  });

  it("grades match-output pairs and rejects reused outputs", () => {
    const q = kindOf("match-output") as Extract<QuizQuestion, { kind: "match-output" }>;
    const right = selectionFor(q, true)!.pairs as { snippetId: string; outputId: string }[];
    expect(gradeMatchOutput(q, { pairs: right }).correct).toBe(true);
    const swapped = right.map((pair, i) => ({ ...pair, outputId: right[(i + 1) % right.length].outputId }));
    expect(gradeMatchOutput(q, { pairs: swapped }).correct).toBe(false);
    expect(gradeMatchOutput(q, { pairs: right.slice(0, 2) }).correct).toBe(false);
    expect(() => gradeMatchOutput(q, { pairs: right.map((pair) => ({ ...pair, outputId: right[0].outputId })) })).toThrow();
    expect(() => gradeMatchOutput(q, { pairs: [...right, right[0]] })).toThrow();
  });

  it("scores a mixed attempt and ignores the field of another kind", () => {
    expect(assessment.scoreSelections(bank, selectionsFor(bank) as never).score).toBe(15);
    const wrongField = bank.map((question) => selectionFor(question, true)!).map((selection, i) => (i === 13 ? { questionId: selection.questionId, text: "x" } : selection));
    expect(assessment.scoreSelections(bank, wrongField as never).score).toBe(14);
    // A choice question still needs a valid option id.
    expect(() => assessment.scoreSelections(bank, [{ questionId: bank[0].id, text: "x" }] as never)).toThrow("Invalid answer option.");
  });
});

describe("assessment pipeline", () => {
  it("finalizes a mixed lesson attempt, stores true-terms responses and never queues non-choice review", async () => {
    const issued = await assessment.createQuizAttempt(1, "lesson", "for-loop");
    expect(JSON.stringify(issued.questions)).not.toMatch(/"(answer|answers|accept|pairs|explain)"/);
    // Misses every question except the five new kinds' answers being right: choice wrong, others right.
    const selections = bank.flatMap((question, i) => {
      const selection = selectionFor(question, !isChoiceQuestion(question) || i === 10);
      return selection ? [selection] : [];
    });
    const result = await assessment.finalizeQuizAttempt(1, { attemptId: issued.attemptId, selections });
    expect(result.score).toBe(5);
    const byId = new Map(result.answers.map((answer) => [answer.questionId, answer]));
    expect(byId.get(kindOf("fill-blank").id)).toMatchObject({ chosen: -1, correct: true, response: "2" });
    expect(byId.get(kindOf("order-lines").id)?.response).toEqual((kindOf("order-lines") as { lines: string[] }).lines);
    expect(byId.get(kindOf("multi-select").id)?.response).toEqual((kindOf("multi-select") as { answers: number[] }).answers);
    const queued = db.prepare("SELECT question_id FROM review_items WHERE user_id=1").all() as { question_id: string }[];
    expect(queued.length).toBeGreaterThan(0);
    const nonChoice = new Set(bank.filter((question) => !isChoiceQuestion(question)).map((question) => question.id));
    expect(queued.some((row) => nonChoice.has(row.question_id))).toBe(false);
    // A missed non-choice question never reaches the due list either.
    const missed = await assessment.createQuizAttempt(2, "lesson", "for-loop");
    await assessment.finalizeQuizAttempt(2, { attemptId: missed.attemptId, selections: [] });
    const due = await assessment.dueAssessmentReviews(2);
    expect(due.map((card) => card.questionId).some((id) => nonChoice.has(id))).toBe(false);
    expect(due).toHaveLength(bank.length - nonChoice.size);
  });

  it("rejects a malformed answer for the whole submission", async () => {
    const issued = await assessment.createQuizAttempt(3, "lesson", "for-loop");
    const fill = kindOf("fill-blank");
    await expect(assessment.finalizeQuizAttempt(3, {
      attemptId: issued.attemptId,
      selections: [{ questionId: kindOf("multi-select").id, chosenOptionIds: [`${kindOf("multi-select").id}:99`] }, selectionFor(fill, true)],
    })).rejects.toThrow("Invalid answer option.");
    await expect(assessment.finalizeQuizAttempt(3, {
      attemptId: issued.attemptId,
      selections: [{ questionId: fill.id, text: "2", extra: true }],
    })).rejects.toThrow("Invalid assessment submission.");
  });

  it("refuses to run a non-choice question through spaced review or flashcards", async () => {
    const learn = await import("../src/app/actions/learn");
    expect(await learn.revealFlashcardAnswer(kindOf("fill-blank").id)).toEqual({ ok: false, message: "Unknown card." });
    expect(await learn.revealFlashcardAnswer(bank[0].id)).toMatchObject({ ok: true });
  });
});
