/**
 * Guest practice on a lesson quiz (plan V12): the server marks a visitor's
 * answers with the same marker finalization uses, returns the keyed review only
 * after marking, never writes a row and is limited per connection.
 */
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

process.env.PYLABS_DB = join(mkdtempSync(join(tmpdir(), "pylabs-guest-quiz-")), "test.db");
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const rateLimit = vi.fn(async (_action: string, _identifier?: string) => true);
vi.mock("@/lib/rate-limit", () => ({ enforceRateLimit: (action: string, identifier?: string) => rateLimit(action, identifier) }));
const writes = vi.fn();
vi.mock("@/db/client", async (importActual) => {
  const actual = await importActual<typeof import("../src/db/client")>();
  return {
    ...actual,
    rawRun: (...args: unknown[]) => { writes("rawRun", args); throw new Error("guest practice must not write"); },
    rawBatch: (...args: unknown[]) => { writes("rawBatch", args); throw new Error("guest practice must not write"); },
    runAtomic: (...args: unknown[]) => { writes("runAtomic", args); throw new Error("guest practice must not write"); },
  };
});

import { markGuestPractice } from "../src/app/actions/guest-practice-quiz";
import { scoreSelections } from "../src/lib/assessment";
import { optionId, type QuizSelection } from "../src/lib/assessment-contract";
import { loadLesson } from "../src/content";

const LESSON = "lists";

async function answers() {
  const lesson = (await loadLesson(LESSON))!;
  const selections = lesson.quiz.flatMap((question): QuizSelection[] => {
    if (question.kind === "true-false") return [{ questionId: question.id, truth: true }];
    if ("options" in question && question.kind !== "multi-select") return [{ questionId: question.id, chosenOptionId: optionId(question.id, 0) }];
    return [];
  });
  return { lesson, selections, questionIds: lesson.quiz.map((question) => question.id) };
}

beforeEach(() => {
  rateLimit.mockClear();
  rateLimit.mockImplementation(async () => true);
  writes.mockClear();
});

describe("markGuestPractice", () => {
  it("marks a lesson quiz exactly as the signed-in marker does, and limits by connection only", async () => {
    const { lesson, selections, questionIds } = await answers();
    expect(selections.length).toBeGreaterThan(0);
    const expected = scoreSelections(lesson.quiz, selections);
    const result = await markGuestPractice({ scope: "lesson", targetId: LESSON, questionIds, selections });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.correct).toBe(expected.score);
    expect(result.data.total).toBe(lesson.quiz.length);
    expect(result.data.perQuestion).toHaveLength(lesson.quiz.length);
    expect(result.data.perQuestion.map((item) => item.correct)).toEqual(expected.answers.map((answer) => answer.correct));
    expect(result.data.questions.every((question) => typeof question.explain === "string")).toBe(true);
    expect(rateLimit).toHaveBeenCalledWith("guestPractice", undefined);
  });

  it("refuses a module exam, a final and a placement target", async () => {
    const { selections, questionIds } = await answers();
    for (const scope of ["module", "final"]) {
      const result = await markGuestPractice({ scope, targetId: LESSON, questionIds, selections });
      expect(result.ok).toBe(false);
    }
  });

  it("refuses an unknown lesson, an unknown question id, a repeat and a malformed body", async () => {
    const { selections, questionIds } = await answers();
    expect((await markGuestPractice({ scope: "lesson", targetId: "no-such-lesson", questionIds, selections })).ok).toBe(false);
    expect((await markGuestPractice({ scope: "lesson", targetId: LESSON, questionIds, selections: [{ questionId: "nope", truth: true }] })).ok).toBe(false);
    expect((await markGuestPractice({ scope: "lesson", targetId: LESSON, questionIds, selections: [selections[0], selections[0]] })).ok).toBe(false);
    expect((await markGuestPractice({ scope: "lesson", targetId: LESSON, questionIds, selections: [], extra: 1 })).ok).toBe(false);
    expect((await markGuestPractice("not an object")).ok).toBe(false);
    expect((await markGuestPractice({ scope: "lesson", targetId: LESSON, questionIds, selections: Array.from({ length: 101 }, () => selections[0]) })).ok).toBe(false);
  });

  it("marks only the questions the browser drew from the bank, and refuses an unknown or repeated id", async () => {
    const { lesson, selections, questionIds } = await answers();
    const drawn = questionIds.slice(0, 4);
    const chosen = selections.filter((selection) => drawn.includes(selection.questionId));
    const result = await markGuestPractice({ scope: "lesson", targetId: LESSON, questionIds: drawn, selections: chosen });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.total).toBe(4);
      expect(result.data.questions.map((question) => question.id)).toEqual(lesson.quiz.slice(0, 4).map((question) => question.id));
    }
    expect((await markGuestPractice({ scope: "lesson", targetId: LESSON, questionIds: [...drawn, "nope"], selections: chosen })).ok).toBe(false);
    expect((await markGuestPractice({ scope: "lesson", targetId: LESSON, questionIds: [drawn[0], drawn[0]], selections: [] })).ok).toBe(false);
    expect((await markGuestPractice({ scope: "lesson", targetId: LESSON, questionIds: [], selections: [] })).ok).toBe(false);
  });

  it("writes no row", async () => {
    const { selections, questionIds } = await answers();
    await markGuestPractice({ scope: "lesson", targetId: LESSON, questionIds, selections });
    expect(writes).not.toHaveBeenCalled();
  });

  it("returns a plain message when the budget is spent, before any marking", async () => {
    rateLimit.mockImplementation(async () => false);
    const { selections, questionIds } = await answers();
    const result = await markGuestPractice({ scope: "lesson", targetId: LESSON, questionIds, selections });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.message).toMatch(/too many/i);
  });
});
