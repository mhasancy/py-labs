import type { ReactElement } from "react";
import { describe, expect, it, vi } from "vite-plus/test";
import { answerText } from "@/lib/quiz-kinds";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/session", () => ({ currentUser: async () => null }));

/**
 * Server pages hand props to client components, and every such prop is
 * serialized into the page payload. Module and final exams draw from the lesson
 * quiz bank, so no page may ship answer keys, explanations or exercise
 * solutions/hints to the browser, signed in or not.
 */
type Leak = { path: string; key: string };

function findLeaks(value: unknown, path: string, leaks: Leak[], seen: Set<unknown>): void {
  if (value === null || typeof value !== "object" || seen.has(value)) return;
  seen.add(value);
  if (Array.isArray(value)) {
    value.forEach((item, index) => findLeaks(item, `${path}[${index}]`, leaks, seen));
    return;
  }
  const record = value as Record<string, unknown>;
  // A lesson's "guess" activity is unscored practice that reveals its own answers by design. The
  // content build (script/content/activities.mjs) refuses any guess card that repeats a scored
  // quiz question, so these keys never reach an exam.
  if (record.type === "guess" && Array.isArray(record.questions)) return;
  if ("$$typeof" in record && "props" in record) {
    findLeaks((record as { props: unknown }).props, `${path}.props`, leaks, seen);
    return;
  }
  if ("options" in record && ("answer" in record || "explain" in record)) leaks.push({ path, key: "answer" });
  // Every quiz kind: a question object (q and kind) must not carry a key, an explanation, the
  // match pairs, or order-lines lines as plain strings (the authored, correct order).
  const question = typeof record.q === "string" && typeof record.kind === "string";
  const authoredLines = Array.isArray(record.lines) && record.lines.some((line) => typeof line === "string");
  if (question && ("answer" in record || "explain" in record || "pairs" in record || authoredLines)) leaks.push({ path, key: "quiz-key" });
  if ("solution" in record || ("starter" in record && "hints" in record)) leaks.push({ path, key: "solution" });
  for (const [key, child] of Object.entries(record)) {
    if (key.startsWith("_")) continue;
    findLeaks(child, `${path}.${key}`, leaks, seen);
  }
}

function leaksIn(element: unknown): Leak[] {
  const leaks: Leak[] = [];
  findLeaks(element, "page", leaks, new Set());
  return leaks;
}

// Cold page imports pull in the whole curriculum and exceed 5s when 100+ files run in parallel.
describe("answer-key boundary for guest pages", { timeout: 30_000 }, () => {
  it("ships flashcard decks without answers or explanations", async () => {
    const { default: FlashcardsPage } = await import("@/app/flashcards/page");
    const page = (await FlashcardsPage()) as ReactElement;
    expect(leaksIn(page)).toEqual([]);
  });

  it(
    "renders lesson what-is-python for a guest without answer keys or exercise solutions",
    async () => {
      const { default: LessonPage } = await import("@/app/courses/[course]/[module]/[lesson]/page");
      const [course, module, lesson] = (await import("@/lib/routes")).pathForLesson("what-is-python").split("/").slice(2);
      const page = (await LessonPage({ params: Promise.resolve({ course, module, lesson }) })) as ReactElement;
      expect(leaksIn(page)).toEqual([]);
    },
  );

  it("renders the for-loop quiz, which has every question kind, without keys or authored line order", async () => {
    const { default: QuizPage } = await import("@/app/quizzes/[course]/[module]/[lesson]/page");
    const [course, module, lesson] = (await import("@/lib/routes")).pathForLessonQuiz("for-loop").split("/").slice(2);
    const page = (await QuizPage({ params: Promise.resolve({ course, module, lesson }) })) as ReactElement;
    expect(leaksIn(page)).toEqual([]);
  });

  it("reveals one flashcard answer on request and rejects unknown cards", async () => {
    const { FULL_LESSONS: LESSONS } = await import("../helpers/lessons");
    const question = LESSONS[0].quiz[0];
    const rateLimit = await import("@/lib/rate-limit");
    const spy = vi.spyOn(rateLimit, "enforceRateLimit").mockResolvedValue(true);
    const { revealFlashcardAnswer } = await import("@/app/actions/learn");
    expect(await revealFlashcardAnswer(question.id)).toEqual({
      ok: true,
      data: { answer: answerText(question), explain: question.explain },
    });
    expect(await revealFlashcardAnswer("invented-question")).toEqual({ ok: false, message: "Unknown card." });
    expect(await revealFlashcardAnswer({ id: question.id })).toEqual({ ok: false, message: "Unknown card." });
    spy.mockResolvedValue(false);
    expect((await revealFlashcardAnswer(question.id)).ok).toBe(false);
    spy.mockRestore();
  });
});
