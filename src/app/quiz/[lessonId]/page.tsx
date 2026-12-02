import { publicQuestion } from "@/lib/assessment-contract";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Crumbs } from "@/components/crumbs";
import { PageHero } from "@/components/run-it";
import { QuizRunner } from "@/components/quiz-runner";
import { LESSONS, getLesson, loadLesson, moduleForLesson, nextLesson, previousLesson } from "@/content";
import Link from "@/components/link";
import { ButtonLink } from "@/components/ui";
import { currentUser } from "@/lib/session";
import { lessonHref } from "@/lib/lesson-url";
import { quizBestFor } from "@/db/queries/analytics";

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

  // Only this quiz's best is shown: one primary-key read, not the whole snapshot.
  const best = user ? await quizBestFor(user.id, "lesson", lesson.id) : null;

  const prev = previousLesson(lesson.id);
  const next = nextLesson(lesson.id);

  const count = lesson.quiz.length;

  return (
    <div className="quiz-page page-stack">
      <PageHero
        id="quiz-title"
        className="quiz-head"
        crumbs={
          <Crumbs
            items={[
              { label: "Quizzes", href: "/quizzes" },
              { label: courseModule.title, href: `/module/${courseModule.id}` },
              { label: lesson.title },
            ]}
          />
        }
        title={lesson.title}
        lede={
          <p>
            {count} questions. Answers and explanations appear when you finish.
            {best ? (
              <span className="font-semibold text-success-text">
                {" "}
                Best {best.best}/{best.total}.
              </span>
            ) : null}
          </p>
        }
      />
      <QuizRunner
        questions={lesson.quiz.map(publicQuestion)}
        title={`${lesson.title} quiz`}
        mode="practice"
        scope="lesson"
        targetId={lesson.id}
        best={best}
        signedIn={Boolean(user)}
        lessonUrl={lessonHref(lesson.id)}
        after={{
          pass: next ? { href: lessonHref(next.id), label: `Next lesson: ${next.title}` } : { href: "/dashboard", label: "Open the dashboard" },
          miss: { href: lessonHref(lesson.id), label: "Read the lesson again" },
        }}
      />
      <nav aria-label="Quiz navigation" className="quiz-foot space-y-3">
        <div className="grid border-y border-border sm:grid-cols-2">
          {prev ? (
            <Link href={`/quiz/${prev.id}`} data-dir="back" className="row-link flex min-h-16 flex-col justify-center py-3 hover:bg-muted" data-testid="button-prev-quiz">
              <span className="text-sm text-muted-foreground">Previous quiz</span>
              <span className="text-base font-semibold">{prev.title}</span>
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
              <span className="text-base font-semibold">{next.title}</span>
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
