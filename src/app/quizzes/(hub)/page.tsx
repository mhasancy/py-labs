import type { Metadata } from "next";
import { QuizHub } from "@/components/quizzes/quiz-hub";

export const metadata: Metadata = {
  title: "Quizzes and exams",
  description: "Free Python quizzes for every lesson, with explanations when you finish, plus module exams and a final exam for each course. No sign-up needed to practise.",
};

export default async function QuizzesPage({ searchParams }: { searchParams: Promise<{ kind?: string | string[] }> }) {
  const { kind } = await searchParams;
  return <QuizHub kindParam={kind} />;
}
