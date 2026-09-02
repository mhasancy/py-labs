import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Crumbs } from "@/components/crumbs";
import { QuizRunner } from "@/components/quiz-runner";
import {
  MODULES,
  MODULE_EXAM_SIZE,
  getModule,
  moduleQuestions,
  sampleQuestions,
} from "@/content";
import { currentUser } from "@/lib/session";
import { progressSnapshot } from "@/lib/queries";

export function generateStaticParams() {
  return MODULES.map((courseModule) => ({ id: courseModule.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const courseModule = getModule(id);
  return courseModule
    ? {
        title: `${courseModule.title} exam`,
        description: `A module exam for ${courseModule.title}.`,
      }
    : { title: "Exam not found" };
}

export default async function ModuleExamPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const courseModule = getModule(id);
  if (!courseModule) notFound();
  const user = await currentUser();
  const best = user
    ? ((await progressSnapshot(user.id)).quizzes[`module:${courseModule.id}`] ?? null)
    : null;
  const questions = sampleQuestions(
    moduleQuestions(courseModule.id),
    MODULE_EXAM_SIZE,
  );

  return (
    <div className="mx-auto max-w-3xl">
      <Crumbs
        items={[
          { label: "Quizzes", href: "/quizzes" },
          {
            label: courseModule.title,
            href: `/module/${courseModule.id}`,
          },
          { label: "Module exam" },
        ]}
      />
      <header className="mb-6 border-b border-border pb-6">
        <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">
          Module exam
        </p>
        <h1 className="mt-2 text-3xl font-semibold">
          {courseModule.title}
        </h1>
        <p className="mt-2 text-sm text-muted-fg">
          {questions.length} questions shuffled from every lesson in this
          module. Answers stay hidden until you finish.
        </p>
      </header>
      <QuizRunner
        questions={questions}
        title={`${courseModule.title} exam`}
        mode="exam"
        scope="module"
        targetId={courseModule.id}
        best={best}
        signedIn={Boolean(user)}
      />
    </div>
  );
}
