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
  const toneIndex = Math.max(0, COURSES.findIndex((item) => item.id === course.id)) + 1;
  // Lessons keep their line number in the whole course.
  const firstLine = siblings.slice(0, position).reduce((total, unit) => total + unit.lessons.length, 1);
  const facts = [
    `${lessonCount} lessons`,
    `${minutes} min of reading`,
    `${questions} quiz questions`,
    user ? `${passedExercises} of ${exerciseIds.length} exercises done` : `${exerciseIds.length} coding exercises`,
    `a ${Math.min(MODULE_EXAM_SIZE, questions)}-question exam`,
  ];

  return (
    <div className="space-y-14" data-course-tone={toneIndex}>
      <section aria-labelledby="module-title" className="grid gap-x-16 gap-y-8 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-7">
          <Crumbs
            items={[
              { label: "Courses", href: COURSES_PATH },
              { label: course.name, href: courseHref(course.id) },
              { label: courseModule.title },
            ]}
          />
          <p className="text-base text-muted-foreground">
            Module {position + 1} of {siblings.length}
          </p>
          <ViewTransition name={`module-title-${courseModule.id}`} default="none" share="auto">
            <h1 id="module-title" className="w-fit text-headline">
              {courseModule.title}
            </h1>
          </ViewTransition>
          <p className="mt-4 max-w-2xl text-lede text-muted-foreground">{courseModule.blurb}</p>
          <p className="mt-3 max-w-2xl text-sm text-muted-foreground">{facts.join(", ")}.</p>
          <div className="mt-6 flex flex-wrap gap-2.5">
            {nextLesson ? (
              <ButtonLink href={lessonHref(nextLesson.id)} size="lg" data-testid="button-module-next">
                <Pointer /> {completed > 0 && completed < lessonCount ? "Continue" : "Start the module"}
              </ButtonLink>
            ) : null}
            <ButtonLink href={labModuleHref(courseModule.id)} size="lg" variant="outline" data-testid="button-lab">
              <FlaskConical aria-hidden="true" /> Module Lab
            </ButtonLink>
            <ButtonLink href={`/exam/module/${courseModule.id}`} size="lg" variant="outline" data-testid="button-module-exam">
              <GraduationCap aria-hidden="true" /> Module exam
            </ButtonLink>
            {sheet ? (
              <ButtonLink href={`/cheatsheet/${courseModule.id}`} size="lg" variant="ghost">
                <FileText aria-hidden="true" /> Cheat sheet
              </ButtonLink>
            ) : null}
          </div>
        </div>

        <div className="lg:col-span-5" data-testid="module-checklist">
          <p className="flex items-baseline justify-between gap-3 pb-2 text-sm">
            <span className="font-semibold">To finish this module</span>
            <span className="text-muted-foreground">{user ? "Your progress" : "Sign in to track"}</span>
          </p>
          <ul className="divide-y divide-border-subtle border-y border-border-subtle">
            {checklist.map((row) => {
              const pass = Boolean(user) && row.done >= row.total;
              return (
                <li key={row.label} className="flex items-center gap-3 py-3 text-base">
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
          {user ? (
            <p className="pt-2 text-sm text-muted-foreground">
              {completed}/{lessonCount} complete
              {examBest ? `, best module exam ${examBest.best}/${examBest.total}` : ""}
            </p>
          ) : null}
        </div>
      </section>

      <section aria-labelledby="module-lessons">
        <h2 id="module-lessons" className="pb-4 text-title">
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
                  className="line-hit grid gap-x-10 gap-y-1 py-5 pr-3 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)_auto] lg:items-baseline"
                  data-testid={`link-module-lesson-${lesson.id}`}
                >
                  <span className="text-xl leading-snug font-bold tracking-tight">
                    {lesson.title}
                    {done ? <span className="sr-only">, completed</span> : null}
                  </span>
                  <span className="text-base leading-relaxed text-muted-foreground">{lesson.summary}</span>
                  <span className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground lg:min-w-44 lg:justify-end">
                    {exercise?.passed ? <Badge tone="good">Exercise completed</Badge> : null}
                    {quiz ? (
                      <Badge tone="good">
                        Quiz completed ({quiz.best}/{quiz.total})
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
