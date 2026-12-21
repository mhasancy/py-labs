import { passesMark } from "@/lib/pass-mark";
import { flashcardModuleIds } from "@/lib/flashcard-cards";
import type { Metadata } from "next";
import { ViewTransition } from "react";
import Link from "@/components/link";
import { Check, FileText, FlaskConical, GraduationCap, Layers, ListChecks } from "lucide-react";
import { Badge, ButtonLink } from "@/components/ui";
import { PageHero, Pointer } from "@/components/run-it";
import { FurtherReading } from "@/components/practice";
import {
  COURSES,
  courseModules,
  exerciseIdsForModule,
  getCheatSheet,
  getModule,
  MODULE_EXAM_SIZE,
  practiceLabProgressId,
} from "@/content";
import { Crumbs } from "@/components/crumbs";
import { currentUser } from "@/lib/session";
import { progressFor } from "@/db/queries/analytics";
import { EMPTY_PROGRESS } from "@/lib/scoring";
import {
  cheatSheetHref,
  COURSES_PATH,
  courseHref,
  finalExamHref,
  flashcardsDeckHref,
  lessonHref,
  moduleExamHref,
  moduleHref,
  moduleLabHref,
  quizzesHref,
} from "@/lib/course-url";
import { firstLessonNumber, moduleParams, requireModule } from "@/lib/routes";
import { passesAt80 } from "@/lib/xp/rules";
import { NoteScope } from "@/components/note-scope";
import { moduleNoteKey } from "@/lib/note-context";
import { seoDescription } from "@/lib/lesson-seo";

export function generateStaticParams() {
  return moduleParams();
}

export async function generateMetadata({ params }: { params: Promise<{ module: string }> }): Promise<Metadata> {
  const { module: moduleId } = await params;
  const courseModule = getModule(moduleId);
  if (!courseModule) return { title: "Module not found" };
  return {
    title: `${courseModule.title}: Python lessons and practice`,
    description: seoDescription(`${courseModule.blurb} Free lessons with worked examples, Lab tasks and a quiz for each one.`),
  };
}

/**
 * A module: its title beside a checklist of what finishing it takes, then its
 * lessons as numbered lines with their marks, further reading and the
 * neighbouring modules. Lab tasks live in the Labs section and quizzes in the
 * Quizzes section (owner decision 2026-12-07); this page only links to them.
 */
export default async function ModulePage({ params }: { params: Promise<{ course: string; module: string }> }) {
  const { course: courseSegment, module: moduleId } = await params;
  const { course, courseModule } = requireModule(courseSegment, moduleId, moduleHref);
  const siblings = courseModules(course.id);
  const position = siblings.findIndex((item) => item.id === courseModule.id);
  const user = await currentUser();
  const exerciseIds = exerciseIdsForModule(courseModule);
  const labs = courseModule.practice?.labs ?? [];
  // Only this module's lessons, quizzes, exam and exercises (Phase 8, S5).
  const progress = user
    ? await progressFor(user.id, {
        lessonIds: courseModule.lessons.map((lesson) => lesson.id),
        quizKeys: [...courseModule.lessons.map((lesson) => `lesson:${lesson.id}`), `module:${courseModule.id}`],
        exerciseIds: [...exerciseIds, ...labs.map((lab) => practiceLabProgressId(lab.id)), ...courseModule.lessons.map((lesson) => lesson.id)],
      })
    : EMPTY_PROGRESS;
  const lessonCount = courseModule.lessons.length;
  const completed = courseModule.lessons.filter((lesson) => progress.lessons[lesson.id]?.completed).length;
  const quizzed = courseModule.lessons.filter((lesson) => progress.quizzes[`lesson:${lesson.id}`]).length;
  const questions = courseModule.lessons.reduce((total, lesson) => total + lesson.quizCount, 0);
  const minutes = courseModule.lessons.reduce((total, lesson) => total + lesson.minutes, 0);
  const sheet = getCheatSheet(courseModule.id);
  const hasDeck = (await flashcardModuleIds()).has(courseModule.id);
  const examBest = progress.quizzes[`module:${courseModule.id}`];
  const examPassed = Boolean(examBest && passesAt80(examBest.best, examBest.total));
  // Previous and next stay inside the course; the last module leads to the course final.
  const prev = siblings[position - 1];
  const next = siblings[position + 1];
  const passedExercises = exerciseIds.filter((exerciseId) => progress.exercises[exerciseId]?.passed).length;
  const labsPassed = labs.filter((lab) => progress.exercises[practiceLabProgressId(lab.id)]?.passed).length;

  const checklist = [
    { label: "Lessons complete", done: completed, total: lessonCount },
    { label: "Lesson quizzes taken", done: quizzed, total: lessonCount },
    ...(labs.length ? [{ label: "Module Labs passed", done: labsPassed, total: labs.length }] : []),
    { label: "Module exam passed at 80%", done: examPassed ? 1 : 0, total: 1 },
  ];

  const nextLesson = courseModule.lessons.find((lesson) => !progress.lessons[lesson.id]?.completed) ?? courseModule.lessons[0];
  // What to do next: the lessons, then the exam, then the module after this one.
  const read = Boolean(user) && completed === lessonCount;
  const action = !read
    ? { href: lessonHref(course.id, courseModule.id, nextLesson.id), label: completed > 0 ? "Continue" : "Start the module" }
    : !examPassed
      ? { href: moduleExamHref(course.id, courseModule.id), label: "Take the module exam" }
      : next
        ? { href: moduleHref(course.id, next.id), label: "Next module" }
        : { href: finalExamHref(course.id), label: "Final exam" };
  const toneIndex = Math.max(0, COURSES.findIndex((item) => item.id === course.id)) + 1;
  // Lessons keep their line number in the whole course.
  const firstLine = firstLessonNumber(course.id, courseModule.id);
  const facts = [
    `Module ${position + 1} of ${siblings.length}: ${lessonCount} lessons`,
    `${minutes} min of reading`,
    `${questions} quiz questions`,
    user ? `${passedExercises} of ${exerciseIds.length} exercises done` : `${exerciseIds.length} coding exercises`,
    `a ${Math.min(MODULE_EXAM_SIZE, questions)}-question exam`,
  ];

  return (
    <div className="page-stack" data-course-tone={toneIndex}>
      <NoteScope noteKey={moduleNoteKey(courseModule.id)} label={courseModule.title} />
      <PageHero
        id="module-title"
        ledeSize="lede"
        crumbs={
          <Crumbs
            items={[
              { label: "Courses", href: COURSES_PATH },
              { label: course.name, href: courseHref(course.id) },
              { label: courseModule.title },
            ]}
          />
        }
        title={
          <ViewTransition name={`module-title-${courseModule.id}`} default="none" share="auto">
            <span className="block w-fit">{courseModule.title}</span>
          </ViewTransition>
        }
        lede={courseModule.blurb}
        facts={`${facts.join(", ")}.`}
        actions={
          <>
            <ButtonLink href={action.href} data-testid="button-module-next">
              <Pointer /> {action.label}
            </ButtonLink>
            {read ? (
              <ButtonLink href={lessonHref(course.id, courseModule.id, courseModule.lessons[0].id)} variant="outline">
                Read again
              </ButtonLink>
            ) : null}
            <ButtonLink href={moduleLabHref(course.id, courseModule.id)} variant="outline" data-testid="button-lab">
              <FlaskConical aria-hidden="true" /> Module Lab
            </ButtonLink>
            <ButtonLink href={quizzesHref(course.id, courseModule.id)} variant="outline" data-testid="button-module-quizzes">
              <ListChecks aria-hidden="true" /> Module quizzes
            </ButtonLink>
            {read && !examPassed ? null : (
              <ButtonLink href={moduleExamHref(course.id, courseModule.id)} variant="outline" data-testid="button-module-exam">
                <GraduationCap aria-hidden="true" /> Module exam
              </ButtonLink>
            )}
            {/* What to revise with stands on its own line, so the row never leaves one button alone. */}
            {sheet || hasDeck ? (
              <div className="mt-1 flex basis-full flex-wrap items-center gap-2" data-testid="module-revise">
                <span className="text-sm text-muted-foreground">Revise with</span>
                {sheet ? (
                  <ButtonLink href={cheatSheetHref(course.id, courseModule.id)} variant="outline" size="sm">
                    <FileText aria-hidden="true" /> Cheat sheet
                  </ButtonLink>
                ) : null}
                {hasDeck ? (
                  <ButtonLink href={flashcardsDeckHref(courseModule.id)} variant="outline" size="sm" data-testid="button-module-flashcards">
                    <Layers aria-hidden="true" /> Flashcards
                  </ButtonLink>
                ) : null}
              </div>
            ) : null}
          </>
        }
        panel={
          <div data-testid="module-checklist">
            <p className="pb-1 text-base font-semibold">To finish this module</p>
            <ul className="divide-y divide-border-subtle">
              {checklist.map((row) => {
                const pass = Boolean(user) && row.done >= row.total;
                return (
                  <li key={row.label} className="flex items-center gap-3 py-1.5 text-base">
                    {user ? (
                      <span className="flex size-4 shrink-0 items-center justify-center" aria-hidden="true">
                        {pass ? <Check className="size-4 text-success-text" /> : <span className="size-1.5 rounded-full bg-border" />}
                      </span>
                    ) : null}
                    <span className="min-w-0 flex-1">{row.label}</span>
                    {user || row.total > 1 ? (
                      <span className="text-sm tabular-nums text-muted-foreground">{user ? `${row.done}/${row.total}` : row.total}</span>
                    ) : null}
                    {user ? <span className="sr-only">{pass ? ", done" : ", not done"}</span> : null}
                  </li>
                );
              })}
            </ul>
            {user && examBest ? (
              <p className="pt-2 text-sm text-muted-foreground">
                Best module exam {examBest.best}/{examBest.total}
              </p>
            ) : null}
          </div>
        }
      />

      <section aria-labelledby="module-lessons">
        {/* The list under a module's own head needs no second heading to the eye. */}
        <h2 id="module-lessons" className="sr-only">
          Lessons
        </h2>
        <ol className="lines" aria-label={`Lessons in ${courseModule.title}`}>
          {courseModule.lessons.map((lesson, lessonIndex) => {
            const lessonState = progress.lessons[lesson.id];
            const exercise = progress.exercises[lesson.id];
            const quiz = progress.quizzes[`lesson:${lesson.id}`];
            const done = Boolean(lessonState?.completed);
            const isNext = Boolean(user) && !done && lesson.id === nextLesson?.id;
            return (
              <li key={lesson.id} className="line" data-state={done ? "done" : isNext ? "now" : undefined}>
                <span className="line-no pl-3" aria-hidden="true">
                  {isNext ? <Pointer className="text-primary-text" /> : firstLine + lessonIndex}
                </span>
                <Link
                  href={lessonHref(course.id, courseModule.id, lesson.id)}
                  className="line-hit grid gap-x-column gap-y-1 py-3 pr-3 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)_auto] lg:items-baseline"
                  data-testid={`link-module-lesson-${lesson.id}`}
                >
                  <span className="text-item">
                    {lesson.title}
                    {done ? <span className="sr-only">, completed</span> : null}
                  </span>
                  <span className="text-base text-muted-foreground lg:line-clamp-2">{lesson.summary}</span>
                  <span className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground lg:min-w-44 lg:justify-end">
                    {exercise?.passed ? <Badge tone="good">Exercise completed</Badge> : null}
                    {quiz ? (
                      <Badge tone={passesMark(quiz) ? "good" : "neutral"}>
                        Quiz {quiz.best}/{quiz.total}
                      </Badge>
                    ) : null}
                    {exercise?.passed || quiz ? null : (
                      <span className="tabular-nums">
                        {lesson.minutes} min, {lesson.quizCount} questions
                      </span>
                    )}
                    {done ? <Check className="size-4 text-success-text" aria-hidden="true" /> : null}
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      </section>

      {courseModule.practice?.references?.length ? <FurtherReading references={courseModule.practice.references} /> : null}

      <nav className="grid border-y border-border sm:grid-cols-2" aria-label="Module navigation">
        {prev ? (
          <Link href={moduleHref(course.id, prev.id)} data-dir="back" className="row-link flex flex-col justify-center py-panel pr-block hover:bg-muted">
            <span className="text-sm text-muted-foreground">Previous module</span>
            <span className="text-item">{prev.title}</span>
          </Link>
        ) : (
          <span className="max-sm:hidden" />
        )}
        {next ? (
          <Link
            href={moduleHref(course.id, next.id)}
            className="row-link flex flex-col justify-center border-border py-panel hover:bg-muted max-sm:border-t sm:border-l sm:pl-block sm:text-right"
          >
            <span className="text-sm text-muted-foreground">Next module</span>
            <span className="text-item">{next.title}</span>
          </Link>
        ) : (
          <div className="flex items-center border-border py-panel max-sm:border-t sm:justify-end sm:border-l sm:pr-3">
            <ButtonLink href={finalExamHref(course.id)}>
              <GraduationCap aria-hidden="true" /> Final exam
            </ButtonLink>
          </div>
        )}
      </nav>
    </div>
  );
}
