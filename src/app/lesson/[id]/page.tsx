import { lessonSummary, publicQuestion } from "@/lib/assessment-contract";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  ListChecks,
  CheckCircle2,
  FlaskConical,
} from "lucide-react";
import { Crumbs } from "@/components/crumbs";
import { LessonClient } from "@/components/lesson-client";
import { NoteEditor } from "@/components/note-editor";
import { PracticeSection } from "@/components/practice";
import { SaveButton } from "@/components/save-button";
import { LessonBody } from "@/components/lesson/lesson-body";
import { LessonOutro } from "@/components/lesson-outro";
import { Badge, ButtonLink } from "@/components/ui";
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
import { getNote, isBookmarked } from "@/db/queries/learning";
import { progressSnapshot } from "@/db/queries/analytics";
import { EMPTY_PROGRESS } from "@/lib/scoring";
import { clientExercise } from "@/lib/exercise-projection";
import { lessonHref, lessonSlug } from "@/lib/lesson-url";
import { courseOfModule } from "@/lib/course-catalog";
import { courseHref } from "@/lib/course-url";
import { QUIZ_COMPLETED_LESSONS } from "@/lib/lesson-completion";
import { labLessonHref } from "@/lib/lab-tasks";

/**
 * All 29 lessons are known at build time, so they are pre-rendered as static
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
  const [progress, initialNote, isSaved] = user
    ? await Promise.all([
        progressSnapshot(user.id),
        getNote(user.id, lesson.id),
        isBookmarked(user.id, "lesson", lesson.id),
      ])
    : [EMPTY_PROGRESS, "", false];
  const lessonState = progress.lessons[lesson.id];
  const exerciseState = progress.exercises[lesson.id];
  const quizBest = progress.quizzes[`lesson:${lesson.id}`] ?? null;

  const prev = previousLesson(lesson.id);
  const next = nextLesson(lesson.id);

  const moduleNumber = MODULES.findIndex((m) => m.id === courseModule.id) + 1;
  const lessonNumber = courseModule.lessons.findIndex((l) => l.id === lesson.id) + 1;
  const summary = lessonSummary(lesson, { moduleNumber, lessonNumber });
  const nextModule = next ? moduleForLesson(next.id) : undefined;
  // Explore searches, references and the quiz / lab / next-lesson cards that close every lesson.
  const outro = (
    <LessonOutro
      lessonId={lesson.id}
      moduleId={courseModule.id}
      quizCount={lesson.quiz.length}
      extras={lesson.extras}
      references={lesson.practice?.references ?? []}
      next={
        next && nextModule
          ? { id: next.id, title: next.title, number: nextModule.lessons.findIndex((l) => l.id === next.id) + 1 }
          : undefined
      }
    />
  );

  if (lesson.enriched) {
    return (
      <article className="mx-auto max-w-[960px]">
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

        {user ? (
          <div className="mt-4 flex justify-end">
            <SaveButton kind="lesson" targetId={lesson.id} initialSaved={isSaved} />
          </div>
        ) : null}

        <div className="mt-6">
          <LessonBody
            lesson={summary}
            enriched={lesson.enriched}
            signedIn={Boolean(user)}
          />
        </div>

        {lesson.practice && !contentOnly ? (
          <div className="mt-12">
            <PracticeSection practice={lesson.practice} lessonId={lesson.id} showReferences={false} />
          </div>
        ) : null}

        {contentOnly ? null : (<>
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
          exerciseInitialStatus={exerciseState?.status}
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
        </>)}

        {lesson.labIndex && courseOfModule(courseModule).released ? (
          <aside
            className="mt-10 flex flex-col gap-3 rounded-lg border border-primary-border bg-primary-subtle p-5 sm:flex-row sm:items-center sm:justify-between"
            aria-labelledby="lesson-lab-link"
            data-testid="lesson-lab-link"
          >
            <div>
              <h2 id="lesson-lab-link" className="flex items-center gap-2 text-lg font-semibold">
                <FlaskConical size={18} className="text-primary-text" aria-hidden="true" /> Practice this lesson in the Lab
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {lesson.labIndex.length} {lesson.labIndex.length === 1 ? "task" : "tasks"} on this lesson, from writing code to tracing it by hand. Practice only, no XP.
              </p>
            </div>
            <ButtonLink href={labLessonHref(lesson.id)} className="sm:shrink-0">
              Open the lesson Lab <ArrowRight size={16} aria-hidden="true" />
            </ButtonLink>
          </aside>
        ) : null}

        {outro}

        <nav className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {prev ? (
            <ButtonLink
              href={lessonHref(prev.id)}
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
              href={lessonHref(next.id)}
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

  // Every lesson has content/lessons/<id>.json, so this is unreachable for a known lesson.
  notFound();
}
