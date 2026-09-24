import { lessonSummary, publicQuestion } from "@/lib/assessment-contract";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  ListChecks,
  CheckCircle2,
} from "lucide-react";
import { Blocks } from "@/components/blocks";
import { Crumbs } from "@/components/crumbs";
import { LessonClient } from "@/components/lesson-client";
import { NoteEditor } from "@/components/note-editor";
import { PracticeSection } from "@/components/practice";
import { SaveButton } from "@/components/save-button";
import Link from "next/link";
import { LessonV2View } from "@/components/lesson-v2-view";
import { LessonV3View } from "@/components/lesson-v3-view";
import { Badge, ButtonLink } from "@/components/ui";
import {
  LESSONS,
  getLesson,
  moduleForLesson,
  nextLesson,
  previousLesson,
  getCheatSheet,
} from "@/content";
import { currentUser } from "@/lib/session";
import { getNote, isBookmarked } from "@/db/queries/learning";
import { progressSnapshot } from "@/db/queries/analytics";
import { EMPTY_PROGRESS } from "@/lib/scoring";
import { clientExercise } from "@/lib/exercise-projection";

/**
 * All 29 lessons are known at build time, so they are pre-rendered as static
 * HTML. The per-user badges below are the only dynamic part, and they come from
 * the request's own render — which is why this page is fast but never stale.
 */
export function generateStaticParams() {
  const base = LESSONS.map((lesson) => ({ id: lesson.id }));
  base.push({ id: "what-is-python-2" });
  base.push({ id: "what-is-python-3" });
  return base;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const isV2 = id === "what-is-python-2";
  const isV3 = id === "what-is-python-3";
  const targetId = (isV2 || isV3) ? "what-is-python" : id;
  const lesson = getLesson(targetId);
  if (!lesson) return { title: "Lesson not found" };
  const pageTitle = isV3
    ? `${lesson.title} (Version 3 - Next-Gen UI/UX)`
    : isV2
    ? `${lesson.title} (Version 2 - Enhanced)`
    : lesson.title;
  return {
    title: pageTitle,
    description: lesson.summary,
  };
}

export default async function LessonPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const isV2 = id === "what-is-python-2";
  const isV3 = id === "what-is-python-3";
  const targetId = (isV2 || isV3) ? "what-is-python" : id;
  const lesson = getLesson(targetId);
  const courseModule = lesson ? moduleForLesson(lesson.id) : undefined;
  if (!lesson || !courseModule) notFound();

  const user = await currentUser();
  const progress = user ? await progressSnapshot(user.id) : EMPTY_PROGRESS;
  const lessonState = progress.lessons[lesson.id];
  const exerciseState = progress.exercises[lesson.id];
  const quizBest = progress.quizzes[`lesson:${lesson.id}`] ?? null;
  const initialNote = user ? await getNote(user.id, lesson.id) : "";
  const isSaved = user ? await isBookmarked(user.id, "lesson", lesson.id) : false;

  const prev = previousLesson(lesson.id);
  const next = nextLesson(lesson.id);

  if (isV3) {
    return (
      <article className="mx-auto max-w-[960px]">
        <Crumbs
          items={[
            { label: "Course", href: "/course" },
            {
              label: courseModule.title,
              href: `/module/${courseModule.id}`,
            },
            { label: `${lesson.title} (Version 3)` },
          ]}
        />

        <div className="mt-6">
          <LessonV3View lesson={lessonSummary(lesson)} />
        </div>

        {lesson.practice ? (
          <div className="mt-12">
            <PracticeSection practice={lesson.practice} lessonId={lesson.id} showReferences={false} />
          </div>
        ) : null}

        <NoteEditor
          lessonId={lesson.id}
          initialNote={initialNote}
          signedIn={Boolean(user)}
        />

        <LessonClient
          key="what-is-python-3"
          lessonId={lesson.id}
          lessonTitle={lesson.title}
          moduleId={courseModule.id}
          signedIn={Boolean(user)}
          exercise={lesson.exercise ? clientExercise(lesson.id, lesson.exercise) : undefined}
          exercisePassed={Boolean(exerciseState?.passed)}
          exerciseEarnedXp={exerciseState?.xpEarned}
          exerciseInitialStatus={exerciseState?.status}
          requiredMinutes={lesson.minutes}
          questions={lesson.quiz.map(publicQuestion)}
          quizBest={
            quizBest ? { best: quizBest.best, total: quizBest.total } : null
          }
          completed={Boolean(lessonState?.completed)}
          hasCheatSheet={Boolean(getCheatSheet(courseModule.id))}
          moduleLessonIds={courseModule.lessons.map((item) => item.id)}
          initialModuleCompleted={courseModule.lessons.filter(
            (item) => progress.lessons[item.id]?.completed,
          ).length}
        />

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
              variant="outline"
              className="max-w-[45%]"
              data-testid="button-prev-lesson"
            >
              <ArrowLeft size={16} className="shrink-0" />
              <span className="truncate">{prev.title}</span>
            </ButtonLink>
          ) : (
            <span />
          )}
          {next ? (
            <ButtonLink
              href={`/lesson/${next.id}`}
              className="max-w-[52%]"
              data-testid="button-next-lesson"
            >
              <span className="truncate">{next.title}</span>
              <ArrowRight size={16} className="shrink-0" />
            </ButtonLink>
          ) : (
            <ButtonLink href="/exam/final">Take the final exam</ButtonLink>
          )}
        </nav>
      </article>
    );
  }

  if (isV2) {
    return (
      <article className="mx-auto max-w-5xl">
        <Crumbs
          items={[
            { label: "Course", href: "/course" },
            {
              label: courseModule.title,
              href: `/module/${courseModule.id}`,
            },
            { label: `${lesson.title} (Version 2)` },
          ]}
        />

        <div className="mt-6">
          <LessonV2View lesson={lessonSummary(lesson)} />
        </div>

        {lesson.practice ? (
          <div className="mt-12">
            <PracticeSection practice={lesson.practice} lessonId={lesson.id} showReferences={false} />
          </div>
        ) : null}

        <NoteEditor
          lessonId={lesson.id}
          initialNote={initialNote}
          signedIn={Boolean(user)}
        />

        <LessonClient
          key="what-is-python-2"
          lessonId={lesson.id}
          lessonTitle={lesson.title}
          moduleId={courseModule.id}
          signedIn={Boolean(user)}
          exercise={lesson.exercise ? clientExercise(lesson.id, lesson.exercise) : undefined}
          exercisePassed={Boolean(exerciseState?.passed)}
          exerciseEarnedXp={exerciseState?.xpEarned}
          exerciseInitialStatus={exerciseState?.status}
          requiredMinutes={lesson.minutes}
          questions={lesson.quiz.map(publicQuestion)}
          quizBest={
            quizBest ? { best: quizBest.best, total: quizBest.total } : null
          }
          completed={Boolean(lessonState?.completed)}
          hasCheatSheet={Boolean(getCheatSheet(courseModule.id))}
          moduleLessonIds={courseModule.lessons.map((item) => item.id)}
          initialModuleCompleted={courseModule.lessons.filter(
            (item) => progress.lessons[item.id]?.completed,
          ).length}
        />

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={`/lesson/${prev.id}`}
              variant="outline"
              className="max-w-[45%]"
              data-testid="button-prev-lesson"
            >
              <ArrowLeft size={16} className="shrink-0" />
              <span className="truncate">{prev.title}</span>
            </ButtonLink>
          ) : (
            <span />
          )}
          {next ? (
            <ButtonLink
              href={`/lesson/${next.id}`}
              className="max-w-[52%]"
              data-testid="button-next-lesson"
            >
              <span className="truncate">{next.title}</span>
              <ArrowRight size={16} className="shrink-0" />
            </ButtonLink>
          ) : (
            <ButtonLink href="/exam/final">Take the final exam</ButtonLink>
          )}
        </nav>
      </article>
    );
  }

  return (
    <article className="mx-auto max-w-5xl">
      <Crumbs
        items={[
          { label: "Course", href: "/course" },
          {
            label: courseModule.title,
            href: `/module/${courseModule.id}`,
          },
          { label: lesson.title },
        ]}
      />

      {lesson.id === "what-is-python" ? (
        <div className="my-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-3.5 sm:px-5 shadow-xs">
          <div className="flex items-center gap-2 text-xs text-muted-fg">
            <span className="font-semibold text-foreground">Layout Comparison Mode:</span>
            <span>Currently viewing Version 1 (Standard Layout)</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-border bg-bg-subtle/70 p-1 text-xs">
            <span className="px-3 py-1 rounded-lg bg-card text-foreground font-semibold shadow-xs border border-border">
              Version 1 (Standard)
            </span>
            <Link
              href="/lesson/what-is-python-2"
              className="px-3 py-1 rounded-lg text-primary hover:underline transition-colors font-medium flex items-center gap-1"
            >
              Version 2 (Enhanced)
            </Link>
            <Link
              href="/lesson/what-is-python-3"
              className="px-3 py-1 rounded-lg text-primary hover:underline transition-colors font-medium flex items-center gap-1"
            >
              Version 3 (Next-Gen) ✨
            </Link>
          </div>
        </div>
      ) : null}

      <header>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">
              {lesson.title}
            </h1>
            <p className="mt-2 text-lg text-muted-fg">{lesson.summary}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {user ? (
              <SaveButton
                kind="lesson"
                targetId={lesson.id}
                initialSaved={isSaved}
              />
            ) : null}
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Badge className="gap-1">
            <Clock size={12} /> {lesson.minutes} min read
          </Badge>
          <Badge className="gap-1">
            <ListChecks size={12} /> {lesson.quiz.length} quiz questions
          </Badge>
          {lessonState?.completed ? <Badge tone="good">Completed</Badge> : null}
          {quizBest ? (
            <Badge tone="primary" className="tabular-nums">
              Best quiz {quizBest.best}/{quizBest.total}
            </Badge>
          ) : null}
        </div>
      </header>

      <div className="prose-lesson mt-6 w-full max-w-none">
        <Blocks blocks={lesson.blocks} lessonId={lesson.id} />
      </div>

      {lesson.keyPoints?.length ? (
        <section className="my-8 rounded-xl border border-primary/30 bg-primary/5 p-4 sm:p-5">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <CheckCircle2 size={16} className="text-primary" /> Key points
          </h2>
          <ul className="mt-3 space-y-1.5 text-[15px]">
            {lesson.keyPoints.map((point) => (
              <li key={point} className="flex gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                <span dangerouslySetInnerHTML={{ __html: point }} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {lesson.practice ? (
        <PracticeSection practice={lesson.practice} lessonId={lesson.id} />
      ) : null}

      <NoteEditor
        lessonId={lesson.id}
        initialNote={initialNote}
        signedIn={Boolean(user)}
      />

      <LessonClient
        key={lesson.id}
        lessonId={lesson.id}
        lessonTitle={lesson.title}
        moduleId={courseModule.id}
        signedIn={Boolean(user)}
        exercise={lesson.exercise ? clientExercise(lesson.id, lesson.exercise) : undefined}
        exercisePassed={Boolean(exerciseState?.passed)}
        exerciseEarnedXp={exerciseState?.xpEarned}
        exerciseInitialStatus={exerciseState?.status}
        requiredMinutes={lesson.minutes}
        questions={lesson.quiz.map(publicQuestion)}
        quizBest={
          quizBest ? { best: quizBest.best, total: quizBest.total } : null
        }
        completed={Boolean(lessonState?.completed)}
        hasCheatSheet={Boolean(getCheatSheet(courseModule.id))}
        moduleLessonIds={courseModule.lessons.map((item) => item.id)}
        initialModuleCompleted={courseModule.lessons.filter(
          (item) => progress.lessons[item.id]?.completed,
        ).length}
      />

      <nav className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
        {prev ? (
          <ButtonLink
            href={`/lesson/${prev.id}`}
            variant="outline"
            className="max-w-[45%]"
            data-testid="button-prev-lesson"
          >
            <ArrowLeft size={16} className="shrink-0" />
            <span className="truncate">{prev.title}</span>
          </ButtonLink>
        ) : (
          <span />
        )}
        {next ? (
          <ButtonLink
            href={`/lesson/${next.id}`}
            className="max-w-[52%]"
            data-testid="button-next-lesson"
          >
            <span className="truncate">{next.title}</span>
            <ArrowRight size={16} className="shrink-0" />
          </ButtonLink>
        ) : (
          <ButtonLink href="/exam/final">Take the final exam</ButtonLink>
        )}
      </nav>
    </article>
  );
}
