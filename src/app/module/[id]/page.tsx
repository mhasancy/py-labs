import type { Metadata } from "next";
import { ViewTransition } from "react";
import { notFound } from "next/navigation";
import Link from "@/components/link";
import { Check, FileText, FlaskConical, GraduationCap } from "lucide-react";
import { Badge, ButtonLink } from "@/components/ui";
import { Pointer } from "@/components/run-it";
import { ModuleLabs } from "@/components/module-labs";
import { FurtherReading } from "@/components/practice";
import {
  COURSES,
  courseModules,
  exerciseIdsForModule,
  getCheatSheet,
  getModule,
  MODULE_EXAM_SIZE,
  MODULES,
  practiceLabProgressId,
} from "@/content";
import { Crumbs } from "@/components/crumbs";
import { currentUser } from "@/lib/session";
import { lessonHref } from "@/lib/lesson-url";
import { progressSnapshot } from "@/db/queries/analytics";
import { EMPTY_PROGRESS } from "@/lib/scoring";
import { clientLab } from "@/lib/exercise-projection";
import { courseOfModule } from "@/lib/course-catalog";
import { COURSES_PATH, courseHref, finalExamHref, labModuleHref } from "@/lib/course-url";
import { passesAt80 } from "@/lib/xp/rules";

export function generateStaticParams() {
  return MODULES.map((courseModule) => ({ id: courseModule.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const courseModule = getModule(id);
  if (!courseModule) return { title: "Module not found" };
  return { title: courseModule.title, description: courseModule.blurb };
}

/**
 * A module: its title beside a checklist of what finishing it takes, then its
 * lessons as numbered lines with their marks, the module Labs, further reading
 * and the neighbouring modules.
 */
export default async function ModulePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const courseModule = getModule(id);
  if (!courseModule) notFound();

  const course = courseOfModule(courseModule);
  const siblings = courseModules(course.id);
  const position = siblings.findIndex((item) => item.id === courseModule.id);
  const user = await currentUser();
  const progress = user ? await progressSnapshot(user.id) : EMPTY_PROGRESS;
  const lessonCount = courseModule.lessons.length;
  const completed = courseModule.lessons.filter((lesson) => progress.lessons[lesson.id]?.completed).length;
  const quizzed = courseModule.lessons.filter((lesson) => progress.quizzes[`lesson:${lesson.id}`]).length;
  const questions = courseModule.lessons.reduce((total, lesson) => total + lesson.quizCount, 0);
  const minutes = courseModule.lessons.reduce((total, lesson) => total + lesson.minutes, 0);
  const sheet = getCheatSheet(courseModule.id);
  const examBest = progress.quizzes[`module:${courseModule.id}`];
  const examPassed = Boolean(examBest && passesAt80(examBest.best, examBest.total));
  // Previous and next stay inside the course; the last module leads to the course final.
  const prev = siblings[position - 1];
  const next = siblings[position + 1];
  const exerciseIds = exerciseIdsForModule(courseModule);
  const passedExercises = exerciseIds.filter((exerciseId) => progress.exercises[exerciseId]?.passed).length;
  const labs = courseModule.practice?.labs ?? [];
  const passedLabs = Object.fromEntries(
    labs.map((lab) => [lab.id, Boolean(progress.exercises[practiceLabProgressId(lab.id)]?.passed)]),
  );
  const labsPassed = Object.values(passedLabs).filter(Boolean).length;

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
    ? { href: lessonHref(nextLesson.id), label: completed > 0 ? "Continue" : "Start the module" }
    : !examPassed
      ? { href: `/exam/module/${courseModule.id}`, label: "Take the module exam" }
      : next
        ? { href: `/module/${next.id}`, label: "Next module" }
        : { href: finalExamHref(course.id), label: "Final exam" };
  const toneIndex = Math.max(0, COURSES.findIndex((item) => item.id === course.id)) + 1;
  // Lessons keep their line number in the whole course.
  const firstLine = siblings.slice(0, position).reduce((total, unit) => total + unit.lessons.length, 1);
  const facts = [
    `Module ${position + 1} of ${siblings.length}: ${lessonCount} lessons`,
    `${minutes} min of reading`,
    `${questions} quiz questions`,
    user ? `${passedExercises} of ${exerciseIds.length} exercises done` : `${exerciseIds.length} coding exercises`,
    `a ${Math.min(MODULE_EXAM_SIZE, questions)}-question exam`,
  ];

  return (
    <div className="space-y-12" data-course-tone={toneIndex}>
      <section aria-labelledby="module-title" className="page-head mb-0 grid gap-x-16 gap-y-5 border-b border-border pb-5 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-8">
          <Crumbs
            items={[
              { label: "Courses", href: COURSES_PATH },
              { label: course.name, href: courseHref(course.id) },
              { label: courseModule.title },
            ]}
          />
          <ViewTransition name={`module-title-${courseModule.id}`} default="none" share="auto">
            <h1 id="module-title" className="w-fit text-page">
              {courseModule.title}
            </h1>
          </ViewTransition>
          <p className="mt-1 max-w-3xl text-base leading-relaxed text-muted-foreground">{courseModule.blurb}</p>
          <p className="max-w-3xl text-sm text-muted-foreground">{facts.join(", ")}.</p>
          <div className="mt-3 flex flex-wrap gap-2.5">
            <ButtonLink href={action.href} data-testid="button-module-next">
              <Pointer /> {action.label}
            </ButtonLink>
            {read ? (
              <ButtonLink href={lessonHref(courseModule.lessons[0].id)} variant="outline">
                Read again
              </ButtonLink>
            ) : null}
            <ButtonLink href={labModuleHref(courseModule.id)} variant="outline" data-testid="button-lab">
              <FlaskConical aria-hidden="true" /> Module Lab
            </ButtonLink>
            {read && !examPassed ? null : (
              <ButtonLink href={`/exam/module/${courseModule.id}`} variant="outline" data-testid="button-module-exam">
                <GraduationCap aria-hidden="true" /> Module exam
              </ButtonLink>
            )}
            {sheet ? (
              <ButtonLink href={`/cheatsheet/${courseModule.id}`} variant="ghost">
                <FileText aria-hidden="true" /> Cheat sheet
              </ButtonLink>
            ) : null}
          </div>
        </div>

        <div className="lg:col-span-4" data-testid="module-checklist">
          <p className="flex items-baseline justify-between gap-3 pb-2 text-sm">
            <span className="font-semibold">To finish this module</span>
            <span className="text-muted-foreground">{user ? "Your progress" : "Sign in to track"}</span>
          </p>
          <ul className="divide-y divide-border-subtle border-y border-border-subtle">
            {checklist.map((row) => {
              const pass = Boolean(user) && row.done >= row.total;
              return (
                <li key={row.label} className="flex items-center gap-3 py-1.5 text-base">
                  <span className="flex size-4 shrink-0 items-center justify-center" aria-hidden="true">
                    {pass ? <Check size={17} className="text-success-text" /> : <span className="size-1.5 rounded-full bg-border" />}
                  </span>
                  <span className="min-w-0 flex-1">{row.label}</span>
                  <span className="text-sm tabular-nums text-muted-foreground">{user ? `${row.done}/${row.total}` : "-"}</span>
                  <span className="sr-only">{pass ? ", done" : ", not done"}</span>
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
      </section>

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
                  href={lessonHref(lesson.id)}
                  className="line-hit grid gap-x-10 gap-y-1 py-2.5 pr-3 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)_auto] lg:items-baseline"
                  data-testid={`link-module-lesson-${lesson.id}`}
                >
                  <span className="text-lg leading-snug font-bold tracking-tight">
                    {lesson.title}
                    {done ? <span className="sr-only">, completed</span> : null}
                  </span>
                  <span className="text-sm leading-snug text-muted-foreground lg:line-clamp-2">{lesson.summary}</span>
                  <span className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground lg:min-w-44 lg:justify-end">
                    {exercise?.passed ? <Badge tone="good">Exercise completed</Badge> : null}
                    {quiz ? (
                      <Badge tone="good">
                        Quiz {quiz.best}/{quiz.total}
                      </Badge>
                    ) : null}
                    {exercise?.passed || quiz ? null : (
                      <span className="tabular-nums">
                        {lesson.minutes} min, {lesson.quizCount} questions
                      </span>
                    )}
                    {done ? <Check size={17} className="text-success-text" aria-hidden="true" /> : null}
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      </section>

      {labs.length ? (
        <ModuleLabs
          key={courseModule.id}
          moduleId={courseModule.id}
          labs={labs.map(clientLab)}
          signedIn={Boolean(user)}
          initialPassed={passedLabs}
        />
      ) : null}

      {courseModule.practice?.references?.length ? <FurtherReading references={courseModule.practice.references} /> : null}

      <nav className="grid border-y border-border sm:grid-cols-2" aria-label="Module navigation">
        {prev ? (
          <Link href={`/module/${prev.id}`} data-dir="back" className="row-link flex flex-col justify-center py-5 pr-6 hover:bg-muted">
            <span className="text-sm text-muted-foreground">Previous module</span>
            <span className="text-lg font-bold tracking-tight">{prev.title}</span>
          </Link>
        ) : (
          <span className="max-sm:hidden" />
        )}
        {next ? (
          <Link
            href={`/module/${next.id}`}
            className="row-link flex flex-col justify-center border-border py-5 hover:bg-muted max-sm:border-t sm:border-l sm:pl-6 sm:text-right"
          >
            <span className="text-sm text-muted-foreground">Next module</span>
            <span className="text-lg font-bold tracking-tight">{next.title}</span>
          </Link>
        ) : (
          <div className="flex items-center border-border py-5 max-sm:border-t sm:justify-end sm:border-l sm:pr-3">
            <ButtonLink href={finalExamHref(course.id)}>
              <GraduationCap aria-hidden="true" /> Final exam
            </ButtonLink>
          </div>
        )}
      </nav>
    </div>
  );
}
