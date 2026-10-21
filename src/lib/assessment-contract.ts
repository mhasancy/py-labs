/** Shared wire types contain no answer keys until a result is finalized. */
import { z } from "zod";
import type { Lesson, QuizQuestion } from "@/content";
export const FINAL_PASS_RATIO = 0.8;
export const COURSE_ID = "python-from-scratch-v1";
export const COURSE_NAME = "PyLabs | Python from scratch";
export type AssessmentScope = "lesson" | "module" | "final";
export type PublicQuestion = Omit<QuizQuestion, "answer" | "explain">;
export type IssuedAssessment = {
  attemptId: string; expiresAt: number; questions: PublicQuestion[];
};
export const quizSubmissionSchema = z.object({
  attemptId: z.uuid(),
  selections: z.array(z.object({
    questionId: z.string().min(1).max(120),
    chosenOptionId: z.string().min(1).max(160),
  }).strict()).max(100),
}).strict();
export type QuizSubmission = z.infer<typeof quizSubmissionSchema>;
export type AssessmentResult = {
  attemptId: string; score: number; total: number; seconds: number;
  /** Actual XP added by this committed attempt; null for historical unrecorded awards. */
  xpEarned: number | null;
  answers: { questionId: string; chosen: number; correct: boolean }[];
  questions: QuizQuestion[];
  /** Server-owned target of the finalized attempt (absent on results built elsewhere). */
  scope?: AssessmentScope; targetId?: string;
};
export function publicQuestion(question: QuizQuestion): PublicQuestion {
  const { id, q, options, difficulty, kind } = question;
  return { id, q, options, difficulty, kind };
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
