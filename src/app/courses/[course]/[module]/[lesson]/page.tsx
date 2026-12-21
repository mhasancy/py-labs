import { QUIZ_ATTEMPT_SIZE } from "@/lib/quiz-draw";
import { flashcardModuleIds } from "@/lib/flashcard-cards";
import { StaleSession } from "@/components/stale-session";
import { lessonSummary } from "@/lib/assessment-contract";
import { notFound } from "next/navigation";
import { List } from "lucide-react";
import { ModuleOutlineList } from "@/components/lesson/module-outline";
import { RememberLesson } from "@/components/remember-lesson";
import type { Metadata } from "next";
import Link from "@/components/link";
import { Crumbs } from "@/components/crumbs";
import { LessonClient } from "@/components/lesson-client";
import { NoteScope } from "@/components/note-scope";
import { OfflineReading } from "@/components/offline-reading";
import { LessonSwitch } from "@/components/lesson-switch";
import { LessonBody } from "@/components/lesson/lesson-body";
import { LessonOutro } from "@/components/lesson-outro";
import { Pointer } from "@/components/run-it";
import { ButtonLink, buttonClass } from "@/components/ui";
import { getLesson, loadLesson, nextLesson, previousLesson, getCheatSheet } from "@/content";
import { currentUser } from "@/lib/session";
import { progressFor } from "@/db/queries/analytics";
import { EMPTY_PROGRESS } from "@/lib/scoring";
import { cheatSheetHref, courseHref, finalExamHref, flashcardsDeckHref, lessonHref, lessonPages, moduleHref } from "@/lib/course-url";
import { canonicalLessonId, firstLessonNumber, lessonParams, lessonPosition, pathForLesson, requireLesson } from "@/lib/routes";
import { lessonCheatRows } from "@/lib/lesson-cheat-sheet";
import { QUIZ_COMPLETED_LESSONS } from "@/lib/lesson-completion";
import { lessonJsonLd, lessonSeoTitle, seoDescription } from "@/lib/lesson-seo";
import { CONTENT_UPDATED } from "@/lib/version";
import { JsonLd } from "@/components/json-ld";

/**
 * Every lesson is known at build time, so they are pre-rendered as static
 * HTML. The per-user badges below are the only dynamic part, and they come from
 * the request's own render, which is why this page is fast but never stale.
 */
export function generateStaticParams() {
  return lessonParams();
}

type Params = Promise<{ course: string; module: string; lesson: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { lesson: segment } = await params;
  const lesson = getLesson(canonicalLessonId(segment));
  if (!lesson) return { title: "Lesson not found" };
  // Search titles lead with the words people type (src/lib/lesson-seo.ts).
  const title = lessonSeoTitle(lesson.id, lesson.title);
  const description = seoDescription(lesson.summary);
  return {
    title,
    description,
    openGraph: { type: "article", title, description, url: pathForLesson(lesson.id) },
  };
}

export default async function LessonPage({ params }: { params: Params }) {
  const segments = await params;
  const { course, courseModule, lesson: meta } = requireLesson(segments.course, segments.module, segments.lesson, lessonHref);
  const lesson = await loadLesson(meta.id);
  if (!lesson) notFound();
  const pages = lessonPages(course.id, courseModule.id, lesson.id);
  const sheet = getCheatSheet(courseModule.id) ? cheatSheetHref(course.id, courseModule.id) : undefined;

  // Content-only lessons read no learner data: the quiz and the lab are separate pages.
  const contentOnly = QUIZ_COMPLETED_LESSONS.has(lesson.id);
  const user = contentOnly ? null : await currentUser();
  // Only this module's lessons and this lesson's quiz best (Phase 8, S5).
  const progress = user
    ? await progressFor(user.id, { lessonIds: courseModule.lessons.map((item) => item.id), quizKeys: [`lesson:${lesson.id}`] })
    : EMPTY_PROGRESS;
  const lessonState = progress.lessons[lesson.id];
  const quizBest = progress.quizzes[`lesson:${lesson.id}`] ?? null;

  const firstNumber = firstLessonNumber(course.id, courseModule.id);
  const completed = new Set(courseModule.lessons.filter((item) => progress.lessons[item.id]?.completed).map((item) => item.id));

  const prev = previousLesson(lesson.id);
  const next = nextLesson(lesson.id);

  const summary = lessonSummary(lesson, lessonPosition(course, courseModule, lesson.id));
  const hasDeck = (await flashcardModuleIds()).has(courseModule.id);
  const labTasks = lesson.labIndex && course.released ? lesson.labIndex.length : 0;
  // Where to go next (completion, quiz, Lab), then searches and references.
  const outro = (
    <LessonOutro
      quizHref={pages.quiz}
      labHref={pages.lab}
      cheatSheetHref={sheet}
      flashcardsHref={hasDeck ? flashcardsDeckHref(courseModule.id) : undefined}
      quizCount={Math.min(lesson.quiz.length, QUIZ_ATTEMPT_SIZE)}
      quizBest={quizBest ? { best: quizBest.best, total: quizBest.total } : null}
      labTasks={labTasks}
      cheatRows={lessonCheatRows(lesson.enriched?.syntax_reference)}
      extras={lesson.extras}
      references={lesson.practice?.references ?? []}
      completion={
        contentOnly ? undefined : (
          <LessonClient
            key={lesson.id}
            lessonId={lesson.id}
            lessonPath={pages.read}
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
    const structured = lessonJsonLd({
      id: lesson.id,
      title: lesson.title,
      summary: lesson.summary,
      minutes: lesson.minutes,
      path: pages.read,
      courseName: course.name,
      coursePath: courseHref(course.id),
      moduleTitle: courseModule.title,
      faq: lesson.enriched.faq,
      dateModified: CONTENT_UPDATED.toISOString(),
    });
    return (
      <article>
        <JsonLd data={structured} />
        <NoteScope noteKey={lesson.id} label={lesson.title} />
        {/* A content-only lesson never reads the session, so a missing user there says nothing about the header. */}
        {user || contentOnly ? null : <StaleSession />}
        <OfflineReading />
        <Crumbs
          items={[
            { label: course.name, href: courseHref(course.id) },
            { label: courseModule.title, href: moduleHref(course.id, courseModule.id) },
            { label: lesson.title },
          ]}
        />
        <RememberLesson href={pathForLesson(lesson.id)} title={lesson.title} />
        {/* On phones the module's lessons wait behind one button at the top (owner's yes, 2026-12-12). */}
        {courseModule.lessons.length > 1 ? (
          <details className="mt-2 mb-4 md:hidden" data-testid="lesson-outline-toggle">
            <summary className={`${buttonClass({ variant: "outline", size: "sm" })} cursor-pointer list-none gap-1.5`}>
              <List aria-hidden="true" className="size-4" />
              Lessons in this module
            </summary>
            <ModuleOutlineList lessons={courseModule.lessons} currentId={lesson.id} completed={completed} firstNumber={firstNumber} testIdPrefix="link-outline-top-" className="mt-2" />
          </details>
        ) : null}

        <LessonBody lesson={summary} enriched={lesson.enriched} signedIn={Boolean(user)} quizHref={pages.quiz} labHref={labTasks ? pages.lab : undefined} switcher={<LessonSwitch pages={pages} current="read" title={lesson.title} />} />

        <div className="lesson-after">
          {outro}

          {/* The whole module at a glance, this lesson marked, as W3Schools and Programiz keep beside a lesson (2026-12-12). */}
          {courseModule.lessons.length > 1 ? (
            <nav aria-labelledby="module-outline-title" className="mt-section" data-testid="lesson-module-outline">
              <h2 id="module-outline-title" className="text-title text-foreground">
                Lessons in {courseModule.title}
              </h2>
              <ModuleOutlineList lessons={courseModule.lessons} currentId={lesson.id} completed={completed} firstNumber={firstNumber} testIdPrefix="link-outline-lesson-" className="mt-4" />
            </nav>
          ) : null}

          <nav className="mt-section grid border-y border-border sm:grid-cols-2" aria-label="Lesson navigation">
            {prev ? (
              <Link
                href={pathForLesson(prev.id)}
                data-dir="back"
        className="row-link flex min-h-20 flex-col justify-center py-4 pr-block hover:bg-muted"
                data-testid="button-prev-lesson"
              >
                <span className="text-sm text-muted-foreground">Previous lesson</span>
                <span className="text-item">{prev.title}</span>
              </Link>
            ) : (
              <span className="max-sm:hidden" />
            )}
            {next ? (
              <Link
                href={pathForLesson(next.id)}
                className="group flex min-h-20 items-center justify-between gap-4 bg-primary py-4 pr-4 pl-4 text-primary-foreground hover:bg-foreground hover:text-background sm:pl-block"
                data-testid="button-next-lesson"
              >
                <span className="min-w-0">
                  <span className="block text-sm">Next lesson</span>
                  <span className="block text-item">{next.title}</span>
                </span>
                <Pointer className="text-subtitle" />
              </Link>
            ) : (
              <div className="flex min-h-20 items-center py-4 sm:justify-end sm:pr-3">
                <ButtonLink href={finalExamHref(course.id)} size="lg">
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
