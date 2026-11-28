import { lessonSummary } from "@/lib/assessment-contract";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Crumbs } from "@/components/crumbs";
import { LessonClient } from "@/components/lesson-client";
import { NoteEditor } from "@/components/note-editor";
import { LessonBody } from "@/components/lesson/lesson-body";
import { LessonOutro } from "@/components/lesson-outro";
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
      <article className="mx-auto max-w-5xl">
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

        <div className="mt-4">
          <LessonBody lesson={summary} enriched={lesson.enriched} signedIn={Boolean(user)} />
        </div>

        {contentOnly ? null : <NoteEditor lessonId={lesson.id} initialNote={initialNote} signedIn={Boolean(user)} />}

        {outro}

        <nav className="mt-12 grid gap-3 border-t border-border pt-6 sm:grid-cols-2" aria-label="Lesson navigation">
          {prev ? (
            <Link
              href={lessonHref(prev.id)}
              className="group flex items-center gap-3 rounded-xl border border-border p-4 transition-colors duration-(--motion-quick) ease-crisp hover:border-primary-border"
              data-testid="button-prev-lesson"
            >
              <ArrowLeft size={18} className="shrink-0 text-muted-foreground" aria-hidden="true" />
              <span className="min-w-0">
                <span className="block text-xs text-muted-foreground">Previous lesson</span>
                <span className="block truncate font-medium">{prev.title}</span>
              </span>
            </Link>
          ) : (
            <span />
          )}
          {next ? (
            <Link
              href={lessonHref(next.id)}
              className="group flex items-center justify-end gap-3 rounded-xl border border-primary-border bg-primary-subtle p-4 text-right transition-colors duration-(--motion-quick) ease-crisp hover:border-primary"
              data-testid="button-next-lesson"
            >
              <span className="min-w-0">
                <span className="block text-xs text-primary-text">Next lesson</span>
                <span className="block truncate font-medium">{next.title}</span>
              </span>
              <ArrowRight size={18} className="shrink-0 text-primary-text transition-transform duration-(--motion-quick) ease-crisp group-hover:translate-x-1" aria-hidden="true" />
            </Link>
          ) : (
            <ButtonLink href={finalExamHref(courseModule.course)} size="lg" className="press justify-self-end rounded-full">
              Take the final exam <ArrowRight size={16} aria-hidden="true" />
            </ButtonLink>
          )}
        </nav>
      </article>
    );
  }

  // Every lesson has content/lessons/<id>.json, so this is unreachable for a known lesson.
  notFound();
}
