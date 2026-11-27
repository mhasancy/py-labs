import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CheckCircle2, Circle, Clock3, FileText, FlaskConical, GraduationCap, ListChecks, Lock } from "lucide-react";
import { Badge, ButtonLink, Progress } from "@/components/ui";
import { Eyebrow } from "@/components/run-it";
import { ModuleLabs } from "@/components/module-labs";
import { FurtherReading } from "@/components/practice";
import {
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
import { LAB_LOCKED_MESSAGE, modulePracticeLock } from "@/lib/practice-lock";
import { courseOfModule } from "@/lib/course-catalog";
import { COURSES_PATH, courseHref, finalExamHref, labModuleHref } from "@/lib/course-url";
import { passesAt80 } from "@/lib/xp/rules";
import { cn } from "@/lib/utils";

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
 * A module (R4, Run it): a hero with the module's actions and a checklist
 * that reads like Lab tests (lessons, quizzes, Labs, exam), the module in
 * numbers, its lessons down the drawn rail, the Labs (or why they are
 * locked), further reading and the neighbouring modules.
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
  const practiceLock = modulePracticeLock(courseModule, progress);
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

  const numbers = [
    { value: String(lessonCount), label: "lessons" },
    { value: String(questions), label: "quiz questions" },
    { value: `${minutes} min`, label: "reading time" },
    { value: `${Math.min(MODULE_EXAM_SIZE, questions)} Q`, label: "exam length" },
    { value: user ? `${passedExercises}/${exerciseIds.length}` : String(exerciseIds.length), label: "coding exercises" },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-12">
      <Crumbs
        items={[
          { label: "Courses", href: COURSES_PATH },
          { label: course.name, href: courseHref(course.id) },
          { label: courseModule.title },
        ]}
      />

      <section aria-labelledby="module-title" className="grid gap-8 rounded-2xl border border-border bg-card p-6 sm:p-8 lg:grid-cols-12 lg:items-start lg:gap-12 lg:p-10">
        <div className="space-y-5 lg:col-span-7">
          <Eyebrow>
            Module {position + 1} of {siblings.length}, {course.name}
          </Eyebrow>
          <h1 id="module-title" className="text-3xl font-bold leading-snug tracking-tight sm:text-4xl">
            {courseModule.title}
          </h1>
          <p className="max-w-xl text-base leading-relaxed text-muted-foreground">{courseModule.blurb}</p>
          <div className="flex flex-wrap gap-2.5">
            <ButtonLink href={labModuleHref(courseModule.id)} size="lg" className="press rounded-full px-6" data-testid="button-lab">
              <FlaskConical size={16} aria-hidden="true" /> Module Lab
            </ButtonLink>
            <ButtonLink
              href={`/exam/module/${courseModule.id}`}
              size="lg"
              variant="outline"
              className="press rounded-full"
              data-testid="button-module-exam"
            >
              <GraduationCap size={16} aria-hidden="true" /> Module exam
            </ButtonLink>
            {sheet ? (
              <ButtonLink href={`/cheatsheet/${courseModule.id}`} size="lg" variant="outline" className="press rounded-full">
                <FileText size={16} aria-hidden="true" /> Cheat sheet
              </ButtonLink>
            ) : null}
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-border bg-popover shadow-card lg:col-span-5" data-testid="module-checklist">
          <p className="flex items-center justify-between gap-3 border-b border-border-subtle px-4 py-2.5 text-xs">
            <span className="font-mono text-muted-foreground">module checks</span>
            <span className="text-muted-foreground">{user ? "Your progress" : "Sign in to track"}</span>
          </p>
          <ul className="divide-y divide-border-subtle">
            {checklist.map((row) => {
              const pass = Boolean(user) && row.done >= row.total;
              return (
                <li key={row.label} className="flex items-center gap-3 px-4 py-3 text-sm">
                  {pass ? (
                    <CheckCircle2 size={18} className="shrink-0 text-success-text" aria-hidden="true" />
                  ) : (
                    <Circle size={18} className="shrink-0 text-muted-foreground" aria-hidden="true" />
                  )}
                  <span className="min-w-0 flex-1">{row.label}</span>
                  <span className="font-mono text-xs tabular-nums text-muted-foreground">
                    {user ? `${row.done}/${row.total}` : "-"}
                  </span>
                  <span className="sr-only">{pass ? ", done" : ", not done"}</span>
                </li>
              );
            })}
          </ul>
          {user ? (
            <div className="space-y-1.5 border-t border-border-subtle px-4 py-3">
              <Progress value={(completed / lessonCount) * 100} label={`${courseModule.title} progress`} />
              <p className="text-xs text-muted-foreground">
                {completed}/{lessonCount} complete
                {examBest ? `, best module exam ${examBest.best}/${examBest.total}` : ""}
              </p>
            </div>
          ) : null}
        </div>
      </section>

      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-3 lg:grid-cols-5">
        {numbers.map((item) => (
          <div key={item.label} className="bg-background p-4">
            <dt className="text-xs text-muted-foreground">{item.label}</dt>
            <dd className="mt-1 font-mono text-xl font-medium tabular-nums text-primary-text">{item.value}</dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="module-lessons" className="space-y-6">
        <h2 id="module-lessons" className="text-2xl font-bold tracking-tight">
          Lessons
        </h2>
        <ol className="rail-draw space-y-4" data-axis="y" aria-label={`Lessons in ${courseModule.title}`}>
          {courseModule.lessons.map((lesson, lessonIndex) => {
            const lessonState = progress.lessons[lesson.id];
            const exercise = progress.exercises[lesson.id];
            const quiz = progress.quizzes[`lesson:${lesson.id}`];
            const done = Boolean(lessonState?.completed);
            return (
              <li key={lesson.id} className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-4">
                <span
                  className={cn(
                    "relative z-10 mt-4 flex size-10 items-center justify-center rounded-full font-mono text-sm font-medium",
                    done ? "bg-primary text-primary-foreground" : "border border-border bg-background text-muted-foreground",
                  )}
                  aria-hidden="true"
                >
                  {done ? <CheckCircle2 size={18} /> : lessonIndex + 1}
                </span>
                <Link
                  href={lessonHref(lesson.id)}
                  className="group flex gap-4 rounded-xl border border-border bg-card p-5 transition-colors duration-(--motion-quick) ease-crisp hover:border-primary-border hover:bg-primary-subtle"
                  data-testid={`link-module-lesson-${lesson.id}`}
                >
                  <span className="min-w-0 flex-1 space-y-1.5">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="text-lg font-semibold leading-snug tracking-tight">{lesson.title}</span>
                      {done ? <span className="sr-only">Completed</span> : null}
                      {exercise?.passed ? <Badge tone="good">Exercise completed</Badge> : null}
                      {quiz ? (
                        <Badge tone="good">
                          Quiz completed ({quiz.best}/{quiz.total})
                        </Badge>
                      ) : null}
                    </span>
                    <span className="block text-sm leading-relaxed text-muted-foreground">{lesson.summary}</span>
                    <span className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Clock3 size={13} aria-hidden="true" /> {lesson.minutes} min
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <ListChecks size={13} aria-hidden="true" /> {lesson.quizCount} questions
                      </span>
                    </span>
                  </span>
                  <ArrowRight
                    size={18}
                    className="mt-1 shrink-0 text-muted-foreground transition-transform duration-(--motion-quick) ease-crisp group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            );
          })}
        </ol>
      </section>

      {labs.length && user && practiceLock.locked ? (
        <section
          id="coding-practice"
          aria-labelledby="module-labs-locked"
          className="space-y-3 rounded-xl border border-warning-border bg-warning-subtle p-5 sm:p-6"
          data-testid="labs-locked"
        >
          <h2 id="module-labs-locked" className="flex items-center gap-2 text-xl font-semibold tracking-tight text-warning-text">
            <Lock size={18} aria-hidden="true" /> Lab locked
          </h2>
          <p className="text-sm text-foreground">
            {LAB_LOCKED_MESSAGE} ({lessonCount - practiceLock.incompleteLessons.length}/{lessonCount} lessons complete,{" "}
            {lessonCount - practiceLock.incompleteQuizzes.length}/{lessonCount} quizzes complete)
          </p>
          <ButtonLink href={labModuleHref(courseModule.id)} variant="outline" size="sm" className="press rounded-full">
            See what is left <ArrowRight size={15} aria-hidden="true" />
          </ButtonLink>
        </section>
      ) : labs.length ? (
        <ModuleLabs
          key={courseModule.id}
          moduleId={courseModule.id}
          labs={labs.map(clientLab)}
          signedIn={Boolean(user)}
          initialPassed={passedLabs}
        />
      ) : null}

      {courseModule.practice?.references?.length ? <FurtherReading references={courseModule.practice.references} /> : null}

      <nav className="grid gap-3 border-t border-border pt-6 sm:grid-cols-2" aria-label="Module navigation">
        {prev ? (
          <Link
            href={`/module/${prev.id}`}
            className="group flex items-center gap-3 rounded-xl border border-border p-4 transition-colors duration-(--motion-quick) ease-crisp hover:border-primary-border"
          >
            <ArrowLeft size={18} className="shrink-0 text-muted-foreground" aria-hidden="true" />
            <span className="min-w-0">
              <span className="block text-xs text-muted-foreground">Previous module</span>
              <span className="block truncate font-medium">{prev.title}</span>
            </span>
          </Link>
        ) : (
          <span />
        )}
        {next ? (
          <Link
            href={`/module/${next.id}`}
            className="group flex items-center justify-end gap-3 rounded-xl border border-border p-4 text-right transition-colors duration-(--motion-quick) ease-crisp hover:border-primary-border"
          >
            <span className="min-w-0">
              <span className="block text-xs text-muted-foreground">Next module</span>
              <span className="block truncate font-medium">{next.title}</span>
            </span>
            <ArrowRight size={18} className="shrink-0 text-muted-foreground" aria-hidden="true" />
          </Link>
        ) : (
          <ButtonLink href={finalExamHref(course.id)} className="press justify-self-end rounded-full">
            <GraduationCap size={16} aria-hidden="true" /> Final exam
          </ButtonLink>
        )}
      </nav>
    </div>
  );
}
