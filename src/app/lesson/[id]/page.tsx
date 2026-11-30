import { lessonSummary } from "@/lib/assessment-contract";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "@/components/link";
import { Crumbs } from "@/components/crumbs";
import { LessonClient } from "@/components/lesson-client";
import { NoteEditor } from "@/components/note-editor";
import { LessonBody } from "@/components/lesson/lesson-body";
import { LessonOutro } from "@/components/lesson-outro";
import { Pointer } from "@/components/run-it";
import { ButtonLink } from "@/components/ui";
import {
  LESSONS,
  MODULES,
  getLesson,
  loadLesson,
  moduleForLesson,
  nextLesson,
  previousLesson,
  getCheatSheet,
} from "@/content";
import { currentUser } from "@/lib/session";
import { getNote } from "@/db/queries/learning";
import { progressSnapshot } from "@/db/queries/analytics";
import { EMPTY_PROGRESS } from "@/lib/scoring";
import { lessonHref, lessonSlug } from "@/lib/lesson-url";
import { courseOfModule } from "@/lib/course-catalog";
import { courseHref, finalExamHref } from "@/lib/course-url";
import { lessonCheatRows } from "@/lib/lesson-cheat-sheet";
import { QUIZ_COMPLETED_LESSONS } from "@/lib/lesson-completion";

/**
 * Every lesson is known at build time, so they are pre-rendered as static
 * HTML. The per-user badges below are the only dynamic part, and they come from
 * the request's own render, which is why this page is fast but never stale.
 */
export function generateStaticParams() {
  return LESSONS.map((lesson) => ({ id: lessonSlug(lesson.id) }));
}

function resolveLessonId(id: string): string {
  if (id === "introduction-to-python") return "what-is-python";
  return id;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const canonicalId = resolveLessonId(id);
  const lesson = getLesson(canonicalId);
  if (!lesson) return { title: "Lesson not found" };
  return {
    title: lesson.title,
    description: lesson.summary,
  };
}

export default async function LessonPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const canonicalId = resolveLessonId(id);

  const lesson = await loadLesson(canonicalId);
  const courseModule = lesson ? moduleForLesson(lesson.id) : undefined;
  if (!lesson || !courseModule) notFound();

  // Content-only lessons read no learner data: the quiz and the lab are separate pages.
  const contentOnly = QUIZ_COMPLETED_LESSONS.has(lesson.id);
  const user = contentOnly ? null : await currentUser();
  const [progress, initialNote] = user
    ? await Promise.all([progressSnapshot(user.id), getNote(user.id, lesson.id)])
    : [EMPTY_PROGRESS, ""];
  const lessonState = progress.lessons[lesson.id];
  const quizBest = progress.quizzes[`lesson:${lesson.id}`] ?? null;

  const prev = previousLesson(lesson.id);
  const next = nextLesson(lesson.id);

  const moduleNumber = MODULES.findIndex((m) => m.id === courseModule.id) + 1;
  const lessonNumber = courseModule.lessons.findIndex((l) => l.id === lesson.id) + 1;
  const summary = lessonSummary(lesson, { moduleNumber, lessonNumber });
  const labTasks = lesson.labIndex && courseOfModule(courseModule).released ? lesson.labIndex.length : 0;
  // Where to go next (completion, quiz, Lab), then searches and references.
  const outro = (
    <LessonOutro
      lessonId={lesson.id}
      moduleId={courseModule.id}
      quizCount={lesson.quiz.length}
      quizBest={quizBest ? { best: quizBest.best, total: quizBest.total } : null}
      labTasks={labTasks}
      hasCheatSheet={Boolean(getCheatSheet(courseModule.id))}
      cheatRows={lessonCheatRows(lesson.enriched?.syntax_reference)}
      extras={lesson.extras}
      references={lesson.practice?.references ?? []}
      completion={
        contentOnly ? undefined : (
          <LessonClient
            key={lesson.id}
            lessonId={lesson.id}
            signedIn={Boolean(user)}
            completed={Boolean(lessonState?.completed)}
            moduleLessonIds={courseModule.lessons.map((item) => item.id)}
            initialModuleCompleted={courseModule.lessons.filter((item) => progress.lessons[item.id]?.completed).length}
          />
        )
      }
    />
  );

  if (lesson.enriched) {
    return (
      <article>
        <Crumbs
          items={[
            { label: courseOfModule(courseModule).name, href: courseHref(courseModule.course) },
            {
              label: courseModule.title,
              href: `/module/${courseModule.id}`,
            },
            { label: lesson.title },
          ]}
        />

        <LessonBody lesson={summary} enriched={lesson.enriched} signedIn={Boolean(user)} />

        <div className="lesson-after">
          {contentOnly ? null : <NoteEditor lessonId={lesson.id} initialNote={initialNote} signedIn={Boolean(user)} />}

          {outro}

          <nav className="mt-16 grid border-y border-border sm:grid-cols-2" aria-label="Lesson navigation">
            {prev ? (
              <Link
                href={lessonHref(prev.id)}
                data-dir="back"
        className="row-link flex min-h-20 flex-col justify-center py-4 pr-6 hover:bg-muted"
                data-testid="button-prev-lesson"
              >
                <span className="text-sm text-muted-foreground">Previous lesson</span>
                <span className="text-lg leading-snug font-bold tracking-tight">{prev.title}</span>
              </Link>
            ) : (
              <span className="max-sm:hidden" />
            )}
            {next ? (
              <Link
                href={lessonHref(next.id)}
                className="group flex min-h-20 items-center justify-between gap-4 bg-primary py-4 pr-4 pl-4 text-primary-foreground hover:bg-foreground hover:text-background sm:pl-6"
                data-testid="button-next-lesson"
              >
                <span className="min-w-0">
                  <span className="block text-sm">Next lesson</span>
                  <span className="block text-lg leading-snug font-bold tracking-tight">{next.title}</span>
                </span>
                <Pointer className="text-xl" />
              </Link>
            ) : (
              <div className="flex min-h-20 items-center py-4 sm:justify-end sm:pr-3">
                <ButtonLink href={finalExamHref(courseModule.course)} size="lg">
                  <Pointer /> Take the final exam
                </ButtonLink>
              </div>
            )}
          </nav>
        </div>
      </article>
    );
  }

  // Every lesson has content/lessons/<id>.json, so this is unreachable for a known lesson.
  notFound();
}
