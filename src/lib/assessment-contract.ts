/** Shared wire types contain no answer keys until a result is finalized. */
import { z } from "zod";
import { isChoiceQuestion } from "@/content/kinds";
import type { ChoiceQuestion, Lesson, QuizQuestion } from "@/content";
import { FILL_BLANK_MAX, publicNonChoice, type KindResponse, type PublicNonChoice } from "@/lib/quiz-kinds";
export const FINAL_PASS_RATIO = 0.8;
export type AssessmentScope = "lesson" | "module" | "final";
export type PublicChoiceQuestion = Omit<ChoiceQuestion, "answer" | "explain">;
export type PublicQuestion = PublicChoiceQuestion | PublicNonChoice;
export type IssuedAssessment = {
  attemptId: string; expiresAt: number; questions: PublicQuestion[];
};
export const quizSubmissionSchema = z.object({
  attemptId: z.uuid(),
  selections: z.array(z.object({
    questionId: z.string().min(1).max(120),
    // Which field is read depends on the question's own kind, never on the client.
    chosenOptionId: z.string().min(1).max(160).optional(),
    chosenOptionIds: z.array(z.string().min(1).max(160)).max(12).optional(),
    text: z.string().max(FILL_BLANK_MAX).optional(),
    order: z.array(z.string().min(1).max(160)).max(20).optional(),
    pairs: z.array(z.object({ snippetId: z.string().min(1).max(160), outputId: z.string().min(1).max(160) }).strict()).max(12).optional(),
  }).strict()).max(100),
}).strict();
export type QuizSubmission = z.infer<typeof quizSubmissionSchema>;
export type AssessmentResult = {
  attemptId: string; score: number; total: number; seconds: number;
  /** Actual XP added by this committed attempt; null for historical unrecorded awards. */
  xpEarned: number | null;
  /** `chosen` is the option index for single choice and -1 for other kinds, whose true-terms answer is in `response`. */
  answers: { questionId: string; chosen: number; correct: boolean; response?: KindResponse }[];
  questions: QuizQuestion[];
  /** Server-owned target of the finalized attempt (absent on results built elsewhere). */
  scope?: AssessmentScope; targetId?: string;
};
export function publicChoiceQuestion(question: ChoiceQuestion): PublicChoiceQuestion {
  const { id, q, options, difficulty, kind } = question;
  return { id, q, options, difficulty, kind };
}
export function publicQuestion(question: QuizQuestion): PublicQuestion {
  return isChoiceQuestion(question) ? publicChoiceQuestion(question) : publicNonChoice(question);
}
export const optionId = (questionId: string, index: number) => `${questionId}:${index}`;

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
};
export function lessonSummary(lesson: Lesson, position?: { moduleNumber: number; lessonNumber: number }): LessonSummary {
  const { id, title, summary, minutes } = lesson;
  return { id, title, summary, minutes, quizCount: lesson.quiz.length, learn: lesson.extras?.learn, ...position };
}
