import { QUIZ_COMPLETED_LESSONS } from "@/lib/lesson-completion";
import { publicQuestion } from "@/lib/assessment-contract";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Crumbs } from "@/components/crumbs";
import { QuizRunner } from "@/components/quiz-runner";
import { LESSONS, getLesson, loadLesson, moduleForLesson, nextLesson, previousLesson } from "@/content";
import { ArrowLeft, ArrowRight } from "lucide-react";
import Link from "next/link";
import { ButtonLink } from "@/components/ui";
import { Eyebrow } from "@/components/run-it";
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

  const kinds = Object.keys(getLesson(lesson.id)?.quizKinds ?? {}) as QuizKind[];
  const count = lesson.quiz.length;

  return (
    <div className="mx-auto max-w-4xl space-y-8">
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
      <header className="space-y-5 rounded-2xl border border-border bg-card p-6 sm:p-8">
        <Eyebrow>Practice quiz</Eyebrow>
        <h1 className="text-3xl font-bold leading-snug tracking-tight sm:text-4xl">{lesson.title}</h1>
        <p className="max-w-2xl text-base leading-relaxed text-muted-foreground">
          {count} questions with explanations after submission, so you can correct course as you go. The server marks
          every answer; keys stay hidden until you finish.
        </p>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {kinds.map((kind) => (
            <span key={kind} className="rounded-full border border-border bg-background px-2.5 py-0.5">
              {QUIZ_KIND_INFO[kind]?.label ?? kind}
            </span>
          ))}
          {best ? (
            <span className="rounded-full border border-success-border bg-success-subtle px-2.5 py-0.5 font-mono tabular-nums text-success-text">
              Best {best.best}/{best.total}
            </span>
          ) : null}
        </div>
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
      <nav aria-label="Quiz navigation" className="grid gap-3 border-t border-border pt-6 sm:grid-cols-2">
        {prev ? (
          <Link
            href={`/quiz/${prev.id}`}
            className="flex items-center gap-3 rounded-xl border border-border p-4 transition-colors duration-(--motion-quick) ease-crisp hover:border-primary-border"
            data-testid="button-prev-quiz"
          >
            <ArrowLeft size={18} className="shrink-0 text-muted-foreground" aria-hidden="true" />
            <span className="min-w-0">
              <span className="block text-xs text-muted-foreground">Previous quiz</span>
              <span className="block truncate font-medium">{prev.title}</span>
            </span>
          </Link>
        ) : (
          <span />
        )}
        {next ? (
          <Link
            href={`/quiz/${next.id}`}
            className="flex items-center justify-end gap-3 rounded-xl border border-primary-border bg-primary-subtle p-4 text-right transition-colors duration-(--motion-quick) ease-crisp hover:border-primary"
            data-testid="button-next-quiz"
          >
            <span className="min-w-0">
              <span className="block text-xs text-primary-text">Next quiz</span>
              <span className="block truncate font-medium">{next.title}</span>
            </span>
            <ArrowRight size={18} className="shrink-0 text-primary-text" aria-hidden="true" />
          </Link>
        ) : (
          <span />
        )}
        <div className="flex flex-wrap justify-center gap-2 sm:col-span-2">
          <ButtonLink href={lessonHref(lesson.id)} variant="outline" className="press rounded-full" data-testid="button-back-to-lesson">
            Back to lesson
          </ButtonLink>
          {next ? (
            <ButtonLink href={lessonHref(next.id)} variant="outline" className="press rounded-full" data-testid="button-next-lesson">
              Next lesson: {next.title}
            </ButtonLink>
          ) : null}
        </div>
      </nav>
    </div>
  );
}
