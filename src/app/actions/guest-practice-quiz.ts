"use server";

/**
 * Guest practice on a lesson quiz (plan V12, owner answer R3, 2026-12-14).
 *
 * A visitor without an account marks a lesson quiz. The server marks it with the
 * same marker finalization uses (`scoreSelections`) against the current keys, and
 * returns the keyed review only after marking, as it does for a signed-in learner.
 * Nothing is stored: no attempt row, no XP, no review card, no progress. Module
 * exams, course finals and placement exams are never offered to guests. Limited per
 * connection with the same budget as the guest Lab checks.
 */
import { z } from "zod";
import { enforceRateLimit } from "@/lib/rate-limit";
import { AssessmentError, scoreSelections } from "@/lib/assessment";
import { selectionSchema } from "@/lib/assessment-contract";
import type { QuizQuestion } from "@/lib/quiz-kinds";
import type { ActionResult } from "@/lib/scoring";
import { loadLesson } from "@/content";

const BUSY = "Too many checks from this connection. Please wait a little, or sign in.";

/** The request: lesson scope only, a bounded lesson id, and at most the answers one quiz can hold. */
const guestPracticeSchema = z.strictObject({
  scope: z.literal("lesson"),
  targetId: z.string().min(1).max(100),
  /** The questions the browser drew from the bank (plan V13); only these are marked. */
  questionIds: z.array(z.string().min(1).max(100)).min(1).max(100),
  selections: z.array(selectionSchema).max(100),
});

export type GuestPracticeResult = {
  correct: number;
  total: number;
  perQuestion: { id: string; correct: boolean; explanation: string; answer: unknown }[];
  /** Keyed questions, returned only after marking, for the same review the signed-in result shows. */
  questions: QuizQuestion[];
  answers: ReturnType<typeof scoreSelections>["answers"];
};

/** Marks a lesson quiz for a visitor. Never writes anything. */
export async function markGuestPractice(input: unknown): Promise<ActionResult<GuestPracticeResult>> {
  if (!await enforceRateLimit("guestPractice")) return { ok: false, message: BUSY };
  const parsed = guestPracticeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "This quiz cannot be practised here." };
  const bank = (await loadLesson(parsed.data.targetId))?.quiz;
  const wanted = new Set(parsed.data.questionIds);
  const questions = bank?.filter((question) => wanted.has(question.id));
  if (!bank || !questions || questions.length === 0 || wanted.size !== parsed.data.questionIds.length || questions.length !== wanted.size || parsed.data.selections.length > questions.length) {
    return { ok: false, message: "This quiz cannot be practised here." };
  }
  try {
    const marked = scoreSelections(questions, parsed.data.selections);
    return {
      ok: true,
      data: {
        correct: marked.score,
        total: marked.total,
        perQuestion: marked.answers.map((answer, position) => ({
          id: answer.questionId,
          correct: answer.correct,
          explanation: questions[position].explain,
          answer,
        })),
        questions,
        answers: marked.answers,
      },
    };
  } catch (error) {
    if (error instanceof AssessmentError) return { ok: false, message: "Those answers do not match this quiz. Reload the page and try again." };
    throw error;
  }
}
