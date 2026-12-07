import type { Metadata } from "next";
import { QuizHub } from "@/components/quizzes/quiz-hub";

export const metadata: Metadata = {
  title: "Quizzes and exams",
  description: "Practice lesson quizzes, take module exams, and prepare for the final exam.",
};

export default async function QuizzesPage({ searchParams }: { searchParams: Promise<{ kind?: string | string[] }> }) {
  const { kind } = await searchParams;
  return <QuizHub kindParam={kind} />;
}
