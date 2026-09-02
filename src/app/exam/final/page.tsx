import type { Metadata } from "next";
import { Crumbs } from "@/components/crumbs";
import { QuizRunner } from "@/components/quiz-runner";
import { FINAL_EXAM_SIZE, LESSONS, sampleQuestions } from "@/content";
import { currentUser } from "@/lib/session";
import { progressSnapshot } from "@/lib/queries";

export const metadata: Metadata = {
  title: "Final exam",
  description: "A full-course Python final exam.",
};

export default async function FinalExamPage() {
  const user = await currentUser();
  const best = user
    ? ((await progressSnapshot(user.id)).quizzes["final:all"] ?? null)
    : null;
  const questions = sampleQuestions(
    LESSONS.flatMap((lesson) => lesson.quiz),
    FINAL_EXAM_SIZE,
  );
  return (
    <div className="mx-auto max-w-3xl">
      <Crumbs
        items={[
          { label: "Quizzes", href: "/quizzes" },
          { label: "Final exam" },
        ]}
      />
      <header className="mb-6 border-b border-border pb-6">
        <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">
          Whole course
        </p>
        <h1 className="mt-2 text-3xl font-semibold">Final exam</h1>
        <p className="mt-2 text-sm text-muted-fg">
          {questions.length} questions drawn from all six modules. Answers stay
          hidden until you finish.
        </p>
      </header>
      <QuizRunner
        questions={questions}
        title="Final exam"
        mode="exam"
        scope="final"
        targetId="all"
        best={best}
        signedIn={Boolean(user)}
      />
    </div>
  );
}
