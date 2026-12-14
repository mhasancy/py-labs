/** Shared wire types contain no answer keys until a result is finalized. */
import { QUIZ_ATTEMPT_SIZE } from "@/lib/quiz-draw";
import { z } from "zod";
import type { Lesson } from "@/content";
import { MAX_BLANK_LENGTH, optionId, publicQuestion } from "@/lib/quiz-kinds";
import type { GradedAnswer, PublicQuestion, QuizQuestion, QuizResponse } from "@/lib/quiz-kinds";

export { optionId, publicQuestion };
export type { GradedAnswer, PublicQuestion, QuizResponse };
export { FINAL_PASS_RATIO } from "@/lib/pass-mark";
export type AssessmentScope = "lesson" | "module" | "final";
export type IssuedAssessment = {
  attemptId: string; expiresAt: number; questions: PublicQuestion[];
};

const choiceId = z.string().min(1).max(160);
const itemId = z.string().min(1).max(40);

/**
 * The answer shapes, one per kind (see gradeResponse in src/lib/quiz-kinds.ts),
 * each strict and merged with `extra` (the question id, or the review fields).
 * Exactly one shape matches a valid answer.
 */
function responseShapes<Extra extends z.ZodRawShape>(extra: Extra) {
  return z.union([
    z.strictObject({ ...extra, chosenOptionId: choiceId }),
    z.strictObject({ ...extra, truth: z.boolean() }),
    z.strictObject({ ...extra, chosenOptionIds: z.array(choiceId).max(12) }),
    z.strictObject({ ...extra, text: z.string().max(MAX_BLANK_LENGTH) }),
    z.strictObject({ ...extra, order: z.array(itemId).max(20) }),
    z.strictObject({ ...extra, matches: z.array(z.strictObject({ snippetId: itemId, outputId: itemId })).max(12) }),
  ]);
}

export const questionIdSchema = z.string().min(1).max(120);
export const selectionSchema = responseShapes({ questionId: questionIdSchema });
export const quizSubmissionSchema = z.strictObject({
  attemptId: z.uuid(),
  selections: z.array(selectionSchema).max(100),
});
export type QuizSubmission = z.infer<typeof quizSubmissionSchema>;
export type QuizSelection = z.infer<typeof selectionSchema>;

/** One spaced-review answer: the card's identity and revision plus one answer shape. */
export const reviewSubmissionSchema = responseShapes({
  id: z.number().int().positive(),
  questionId: questionIdSchema,
  revision: z.number().int().nonnegative(),
  curriculumRevision: z.string().regex(/^[a-f0-9]{64}$/),
});

/** A committed review answer: the graded answer, then the keyed question (with its explanation) to show it. */
export type ReviewResult = { correct: boolean; answer: GradedAnswer; question: QuizQuestion };

/** Drops the identity fields, leaving the answer itself. */
export function responseOf(selection: Record<string, unknown>): QuizResponse {
  const { questionId: _question, id: _id, revision: _revision, curriculumRevision: _curriculum, ...response } = selection;
  return response as QuizResponse;
}

export type AssessmentResult = {
  attemptId: string; score: number; total: number; seconds: number;
  /** Actual XP added by this committed attempt; null for historical unrecorded awards. */
  xpEarned: number | null;
  answers: GradedAnswer[];
  /** Keyed questions, returned only after finalization. */
  questions: QuizQuestion[];
  /** Server-owned target of the finalized attempt (absent on results built elsewhere). */
  scope?: AssessmentScope; targetId?: string;
};

/**
 * Lesson header data for client components. A full `Lesson` carries quiz
 * answer keys and exercise solutions, which must never be serialized to the
 * browser, so client views receive this projection instead.
 */
export type LessonSummary = Pick<Lesson, "id" | "title" | "summary" | "minutes"> & {
  quizCount: number;
  /** Short "what you will learn" titles for the lesson header. */
  learn?: string[];
  /** 1-based position in the course, for the header's module and lesson label. */
  moduleNumber?: number;
  lessonNumber?: number;
  /** True for the first modules of the course with no prerequisite. */
  beginner?: boolean;
};
export function lessonSummary(
  lesson: Lesson,
  position?: { moduleNumber: number; lessonNumber: number; beginner?: boolean },
): LessonSummary {
  const { id, title, summary, minutes } = lesson;
  return { id, title, summary, minutes, quizCount: Math.min(lesson.quiz.length, QUIZ_ATTEMPT_SIZE), learn: lesson.extras?.learn, ...position };
}
