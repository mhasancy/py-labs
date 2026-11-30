import { publicQuestion } from "@/lib/assessment-contract";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Crumbs } from "@/components/crumbs";
import { QuizRunner } from "@/components/quiz-runner";
import { LESSONS, getLesson, loadLesson, moduleForLesson, nextLesson, previousLesson } from "@/content";
import Link from "@/components/link";
import { ButtonLink } from "@/components/ui";
import { QUIZ_KIND_INFO, type QuizKind } from "@/lib/quiz-kinds";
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
  const [lesson, user] = await Promise.all([loadLesson(lessonId), currentUser()]);
  const courseModule = lesson ? moduleForLesson(lesson.id) : undefined;
  if (!lesson || !courseModule) notFound();

  const snapshot = user ? await progressSnapshot(user.id) : null;
  const best = snapshot?.quizzes[`lesson:${lesson.id}`] ?? null;

  const prev = previousLesson(lesson.id);
  const next = nextLesson(lesson.id);

  const kinds = Object.keys(getLesson(lesson.id)?.quizKinds ?? {}) as QuizKind[];
  const count = lesson.quiz.length;

  return (
    <div className="quiz-page mx-auto w-full max-w-4xl space-y-5">
      <div className="quiz-head space-y-4">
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
      <header className="page-head border-b border-border pb-5">
        <h1 className="text-page">{lesson.title}</h1>
        <p className="mt-2 max-w-2xl text-base leading-relaxed text-muted-foreground">
          {count} questions. Answers and explanations appear when you finish.
          {best ? (
            <span className="font-semibold text-success-text">
              {" "}
              Best {best.best}/{best.total}.
            </span>
          ) : null}
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          {kinds.map((kind) => QUIZ_KIND_INFO[kind]?.label ?? kind).join(", ")}
        </p>
      </header>
      </div>
      <QuizRunner
        questions={lesson.quiz.map(publicQuestion)}
        title={`${lesson.title} quiz`}
        mode="practice"
        scope="lesson"
        targetId={lesson.id}
        best={best}
        signedIn={Boolean(user)}
        lessonUrl={lessonHref(lesson.id)}
      />
      <nav aria-label="Quiz navigation" className="quiz-foot space-y-3">
        <div className="grid border-y border-border sm:grid-cols-2">
          {prev ? (
            <Link href={`/quiz/${prev.id}`} data-dir="back" className="row-link flex min-h-16 flex-col justify-center py-3 hover:bg-muted" data-testid="button-prev-quiz">
              <span className="text-sm text-muted-foreground">Previous quiz</span>
              <span className="text-base font-bold">{prev.title}</span>
            </Link>
          ) : (
            <span className="max-sm:hidden" />
          )}
          {next ? (
            <Link
              href={`/quiz/${next.id}`}
              className="row-link flex min-h-16 flex-col justify-center border-border py-3 hover:bg-muted max-sm:border-t sm:border-l sm:text-right"
              data-testid="button-next-quiz"
            >
              <span className="text-sm text-muted-foreground">Next quiz</span>
              <span className="text-base font-bold">{next.title}</span>
            </Link>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          <ButtonLink href={lessonHref(lesson.id)} variant="outline" size="sm" data-testid="button-back-to-lesson">
            Back to lesson
          </ButtonLink>
          {next ? (
            <ButtonLink href={lessonHref(next.id)} variant="outline" size="sm" className="max-w-full" data-testid="button-next-lesson">
              <span className="truncate">Next lesson: {next.title}</span>
            </ButtonLink>
          ) : null}
        </div>
      </nav>
    </div>
  );
}
