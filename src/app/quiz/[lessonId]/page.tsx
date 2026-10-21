import { QUIZ_COMPLETED_LESSONS } from "@/lib/lesson-completion";
import { publicQuestion } from "@/lib/assessment-contract";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Crumbs } from "@/components/crumbs";
import { QuizRunner } from "@/components/quiz-runner";
import { LESSONS, getLesson, loadLesson, moduleForLesson, nextLesson, previousLesson } from "@/content";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { ButtonLink } from "@/components/ui";
import { currentUser } from "@/lib/session";
import { lessonHref } from "@/lib/lesson-url";
import { progressSnapshot } from "@/db/queries/analytics";

export function generateStaticParams() {
  return LESSONS.map((lesson) => ({ lessonId: lesson.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lessonId: string }>;
}): Promise<Metadata> {
  const { lessonId } = await params;
  const lesson = getLesson(lessonId);
  return lesson
    ? {
        title: `${lesson.title} quiz`,
        description: `Practice quiz for ${lesson.title}.`,
      }
    : { title: "Quiz not found" };
}

export default async function LessonQuizPage({
  params,
}: {
  params: Promise<{ lessonId: string }>;
}) {
  const { lessonId } = await params;
  const lesson = await loadLesson(lessonId);
  const courseModule = lesson ? moduleForLesson(lesson.id) : undefined;
  if (!lesson || !courseModule) notFound();

  const user = await currentUser();
  const snapshot = user ? await progressSnapshot(user.id) : null;
  const best = snapshot?.quizzes[`lesson:${lesson.id}`] ?? null;
  // Quiz-completed lessons have no complete button: the quiz itself completes them.
  const lessonCompleted = QUIZ_COMPLETED_LESSONS.has(lesson.id) || Boolean(snapshot?.lessons[lesson.id]?.completed);

  const prev = previousLesson(lesson.id);
  const next = nextLesson(lesson.id);

  return (
    <div className="mx-auto max-w-3xl">
      <Crumbs
        items={[
          { label: "Quizzes", href: "/quizzes" },
          {
            label: courseModule.title,
            href: `/module/${courseModule.id}`,
          },
          { label: lesson.title },
        ]}
      />
      <header className="mb-6 border-b border-border pb-6">
        <p className="text-xs font-semibold tracking-[0.14em] text-primary-text uppercase">
          Practice quiz
        </p>
        <h1 className="mt-2 text-3xl font-semibold">{lesson.title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Ten questions with explanations after submission, so you can correct course as
          you go.
        </p>
      </header>
      <QuizRunner
        questions={lesson.quiz.map(publicQuestion)}
        title={`${lesson.title} quiz`}
        mode="practice"
        scope="lesson"
        targetId={lesson.id}
        best={best}
        signedIn={Boolean(user)}
        lessonCompleted={lessonCompleted}
        lessonUrl={lessonHref(lesson.id)}
      />
    <nav
        aria-label="Quiz navigation"
        className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5"
      >
        {prev ? (
          <ButtonLink href={`/quiz/${prev.id}`} variant="outline" className="max-w-[45%]" data-testid="button-prev-quiz">
            <ArrowLeft size={16} className="shrink-0" />
            <span className="truncate">Previous quiz: {prev.title}</span>
          </ButtonLink>
        ) : (
          <span />
        )}
        <ButtonLink href={lessonHref(lesson.id)} variant="outline" data-testid="button-back-to-lesson">
          Back to lesson
        </ButtonLink>
        {next ? (
          <ButtonLink href={`/quiz/${next.id}`} className="max-w-[45%]" data-testid="button-next-quiz">
            <span className="truncate">Next quiz: {next.title}</span>
            <ArrowRight size={16} className="shrink-0" />
          </ButtonLink>
        ) : (
          <span />
        )}
        {next ? (
          <ButtonLink href={lessonHref(next.id)} variant="outline" className="basis-full justify-center" data-testid="button-next-lesson">
            Next lesson: {next.title}
          </ButtonLink>
        ) : null}
      </nav>
    </div>
  );
}
