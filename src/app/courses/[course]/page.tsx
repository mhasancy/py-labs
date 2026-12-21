import type { Metadata } from "next";
import { ViewTransition } from "react";
import Link from "@/components/link";
import { notFound } from "next/navigation";
import { Check, FileText, FlaskConical, GraduationCap, Layers } from "lucide-react";
import { Crumbs } from "@/components/crumbs";
import { Minimap, Pointer } from "@/components/run-it";
import { Badge, ButtonLink, Progress } from "@/components/ui";
import { COURSES, getCheatSheet } from "@/content";
import { FINAL_PASS_RATIO } from "@/lib/assessment-contract";
import { formatStudyTime, releasedCourse, summarizeCourse } from "@/lib/course-catalog";
import { finalTargetId } from "@/lib/courses";
import {
  cheatSheetHref,
  COURSES_PATH,
  certificateHref,
  courseHref,
  courseSlug,
  finalExamHref,
  flashcardsDeckHref,
  lessonHref,
  moduleExamHref,
  moduleHref,
  moduleLabHref,
  placementHref,
} from "@/lib/course-url";
import { courseFromSlug, pathForLesson } from "@/lib/routes";
import { currentUser } from "@/lib/session";
import { EMPTY_PROGRESS } from "@/lib/scoring";
import { progressSnapshot } from "@/db/queries/analytics";
import { certificateForUser } from "@/db/queries/certificates";
import { NoteScope } from "@/components/note-scope";
import { courseNoteKey } from "@/lib/note-context";

/** Only released courses have a page; any other id is a 404 at routing. */
export const dynamicParams = false;

export function generateStaticParams() {
  return COURSES.filter((course) => course.released).map((course) => ({ course: courseSlug(course.id) }));
}

const COURSE_SEO: Record<string, { title: string; description: string }> = {
  "python-foundations-v1": {
    title: "Python for beginners: free course with Labs and quizzes",
    description:
      "Learn Python from zero, free in your browser: first programs, loops, strings, lists, dictionaries and functions, with a Lab and a quiz in every lesson.",
  },
  "practical-python-v1": {
    title: "Intermediate Python course: files, errors and classes",
    description:
      "A free intermediate Python course: modules, files, CSV and JSON, exceptions, classes and the standard library, with hands-on Labs, quizzes and projects.",
  },
  "python-in-depth-v1": {
    title: "Advanced Python course: generators, decorators and more",
    description:
      "A free advanced Python course: iterators, generators, decorators, context managers, special methods, type hints, pattern matching and data pipelines.",
  },
};

export async function generateMetadata({ params }: { params: Promise<{ course: string }> }): Promise<Metadata> {
  const { course: slug } = await params;
  const course = releasedCourse(courseFromSlug(slug)?.id ?? "");
  if (!course) return { title: "Course not found" };
  const seo = COURSE_SEO[course.id];
  return {
    title: seo?.title ?? course.name,
    description: seo?.description ?? `Modules, lessons, Labs, exams and the certificate of ${course.name}.`,
  };
}

/**
 * A course: its field in the course's tone with the whole course as a minimap,
 * then the program listing. Lessons are numbered straight through the course,
 * like lines of one file; each module is a block with its Lab, cheat sheet and
 * exam, and the pointer stands on the lesson to do next. Markup stays in this
 * function so the page smoke test sees every link and state.
 */
export default async function CoursePage({ params }: { params: Promise<{ course: string }> }) {
  const { course: slug } = await params;
  const course = releasedCourse(courseFromSlug(slug)?.id ?? "");
  if (!course) notFound();

  const user = await currentUser();
  const [progress, certificate] = user
    ? await Promise.all([progressSnapshot(user.id), certificateForUser(user.id, course.id)])
    : [EMPTY_PROGRESS, undefined];
  const summary = summarizeCourse(course, progress);
  // Every course is open. A course that builds on another points to it and its placement check.
  const prerequisite = summary.prerequisite;
  const finalBest = progress.quizzes[`final:${finalTargetId(course)}`];
  const finalScore = finalBest && finalBest.total > 0 ? Math.round((finalBest.best / finalBest.total) * 100) : undefined;
  const finalHref = finalExamHref(course.id);
  const allLessonsDone = summary.lessons > 0 && summary.completed === summary.lessons;
  const passPercent = Math.round(FINAL_PASS_RATIO * 100);
  const lessons = summary.modules.flatMap((courseModule) => courseModule.lessons);
  const nextLesson = lessons.find((lesson) => !progress.lessons[lesson.id]?.completed) ?? lessons[0];
  const questions = lessons.reduce((total, lesson) => total + lesson.quizCount, 0);
  const percent = summary.lessons ? Math.round((summary.completed / summary.lessons) * 100) : 0;

  const certificateState = !user
    ? { tone: "neutral" as const, label: "Sign in to track", body: `Sign in to keep your progress, take the final exam and earn a free certificate with ${passPercent}% or more. Anyone can check it with its code.` }
    : certificate && certificate.revoked === 0
      ? { tone: "good" as const, label: "Certificate earned", body: "Your certificate is issued. Anyone can check it with its verification code." }
      : certificate
        ? { tone: "bad" as const, label: "Certificate revoked", body: "This certificate was revoked. Contact support for a review." }
        : allLessonsDone
          ? { tone: "primary" as const, label: "Ready for the final", body: `Every lesson is complete. Score ${passPercent}% or more on the final exam to earn a free certificate anyone can check.` }
          : { tone: summary.completed > 0 ? ("warn" as const) : ("neutral" as const), label: summary.completed > 0 ? "In progress" : "Not started", body: `Complete all ${summary.lessons} lessons, then score ${passPercent}% or more on the final exam to earn a free certificate anyone can check.` };

  const toneIndex = Math.max(0, COURSES.findIndex((item) => item.id === course.id)) + 1;
  // Where each module's lessons start in the course's continuous numbering.
  const firstLine = summary.modules.map((_, index) =>
    summary.modules.slice(0, index).reduce((total, unit) => total + unit.lessons.length, 1),
  );

  return (
    <div className="page-full flush-top" data-top-field={toneIndex}>
      <NoteScope noteKey={courseNoteKey(course.id)} label={course.name} />
      <section aria-labelledby="course-title" className="bleed field" data-course-tone={toneIndex}>
        <div className="frame gap-y-group pt-(--page-y) pb-section lg:items-end">
          <div className="lg:col-span-8">
            <Crumbs items={[{ label: "Courses", href: COURSES_PATH }, { label: course.name }]} />
            <ViewTransition name={`course-title-${course.id}`} default="none" share="auto">
              <h1 id="course-title" className="rise-block w-fit text-headline">
                {course.name}
              </h1>
            </ViewTransition>
            <p className="mt-4 max-w-2xl text-lede">
              {course.badge} level. {summary.modules.length} modules, {summary.lessons} lessons and {questions} quiz
              questions, about {formatStudyTime(summary.minutes)} of study. Each module has a Lab, a cheat sheet and an exam.
            </p>
            {/* A column of full-width buttons on a phone, so two of different lengths line up. */}
            <div className="mt-block flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              {allLessonsDone && finalHref ? (
                // Nothing is left to read: the final is the next line, and the lessons stay below.
                <ButtonLink href={finalHref} size="lg" variant="inverse" data-testid="button-course-next">
                  <Pointer />
                  {finalBest ? "Retake the final exam" : "Take the final exam"}
                </ButtonLink>
              ) : nextLesson ? (
                <ButtonLink href={pathForLesson(nextLesson.id)} size="lg" variant="inverse" className="max-w-full" data-testid="button-course-next">
                  <Pointer />
                  <span className="truncate">
                    {summary.completed > 0 ? `Continue: ${nextLesson.title}` : "Start the first lesson"}
                  </span>
                </ButtonLink>
              ) : null}
              {finalHref && !allLessonsDone ? (
                <ButtonLink href={finalHref} size="lg" variant="inverse-outline">
                  Final exam
                </ButtonLink>
              ) : null}
            </div>
          </div>
          <div className="lg:col-span-4">
            <Minimap
              modules={summary.modules.map((unit) => ({
                id: unit.id,
                title: unit.title,
                lessons: unit.lessons.map((lesson) => ({
                  id: lesson.id,
                  title: lesson.title,
                  done: !user || Boolean(progress.lessons[lesson.id]?.completed),
                })),
              }))}
              nextId={user ? nextLesson?.id : undefined}
              className="mm-enter max-w-sm"
            />
            {user ? (
              <div className="mt-block" data-testid="course-progress">
                <p className="text-base font-semibold">
                  Your progress: {summary.completed}/{summary.lessons} lessons, {percent}%
                </p>
                <Progress value={percent} label={`Lessons done in ${course.name}`} className="mt-2 max-w-sm" />
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {prerequisite ? (
        <section
          aria-labelledby="course-builds-on-title"
          className="mt-group flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
          data-testid="course-builds-on"
        >
          <div>
            <h2 id="course-builds-on-title" className="text-subtitle">
              Builds on {prerequisite.name}
            </h2>
            <p className="max-w-2xl text-base text-muted-foreground">
              Everything here is open. If {prerequisite.name} is new to you, start there, or take its placement exam to check what
              you already know.
            </p>
          </div>
          {prerequisite.released ? (
            <div className="flex flex-wrap gap-2 sm:shrink-0">
              <ButtonLink href={courseHref(prerequisite.id)} variant="outline" size="sm">
                {prerequisite.name}
              </ButtonLink>
              <ButtonLink href={placementHref(prerequisite.id)} variant="outline" size="sm" data-testid="button-placement-exam">
                Placement exam
              </ButtonLink>
            </div>
          ) : null}
        </section>
      ) : null}

      <section aria-labelledby="course-modules" className="mt-section" data-course-tone={toneIndex}>
        <h2 id="course-modules" className="sr-only">
          Modules
        </h2>
        <ol aria-label="Modules">
          {summary.modules.map((courseModule, index) => {
            const done = courseModule.lessons.filter((lesson) => progress.lessons[lesson.id]?.completed).length;
            const complete = done === courseModule.lessons.length && done > 0;
            const minutes = courseModule.lessons.reduce((total, lesson) => total + lesson.minutes, 0);
            // One time for every lesson is said once, on the module line, not down a column of rows.
            const eachMinutes = courseModule.lessons.every((lesson) => lesson.minutes === courseModule.lessons[0]?.minutes)
              ? courseModule.lessons[0]?.minutes
              : undefined;
            const moduleQuestions = courseModule.lessons.reduce((total, lesson) => total + lesson.quizCount, 0);
            const sheet = getCheatSheet(courseModule.id);
            return (
              // 5 / 7: the lessons start a column further left (owner, 2026-12-01).
              <li key={courseModule.id} className="frame gap-y-block border-t border-border py-group">
                <div className="lg:col-span-5">
                  <div className="space-y-3 lg:sticky lg:top-[calc(var(--nav-h)+1.5rem)]">
                    <ViewTransition name={`module-title-${courseModule.id}`} default="none" share="auto">
                      <h3 className="w-fit text-subtitle">
                        <Link
                          href={moduleHref(course.id, courseModule.id)}
                          className="text-link"
                          data-testid={`button-open-module-${courseModule.id}`}
                        >
                          <span className="sr-only">Module {index + 1}: </span>
                          {courseModule.title}
                        </Link>
                      </h3>
                    </ViewTransition>
                    <p className="max-w-md text-base text-muted-foreground">{courseModule.blurb}</p>
                    <p className="text-sm text-muted-foreground">
                      {user ? `${done}/${courseModule.lessons.length} complete, ` : ""}
                      {eachMinutes === undefined
                        ? `${minutes} min, ${moduleQuestions} questions`
                        : `${courseModule.lessons.length} lessons of ${eachMinutes} min, ${moduleQuestions} questions`}
                      {complete ? <Check className="size-3.5 ml-1.5 inline text-success-text" aria-label="Module complete" /> : null}
                    </p>
                    {user ? (
                      <Progress
                        value={courseModule.lessons.length ? (done / courseModule.lessons.length) * 100 : 0}
                        label={`Lessons done in ${courseModule.title}`}
                        className="max-w-xs"
                      />
                    ) : null}
                    <div className="flex flex-wrap gap-2">
                      <ButtonLink href={moduleLabHref(course.id, courseModule.id)} variant="outline" size="sm">
                        <FlaskConical aria-hidden="true" /> Lab<span className="sr-only">: {courseModule.title}</span>
                      </ButtonLink>
                      {sheet ? (
                        <ButtonLink href={cheatSheetHref(course.id, courseModule.id)} variant="outline" size="sm">
                          <FileText aria-hidden="true" /> Cheat sheet<span className="sr-only">: {courseModule.title}</span>
                        </ButtonLink>
                      ) : null}
                      <ButtonLink
                        href={moduleExamHref(course.id, courseModule.id)}
                        variant="outline"
                        size="sm"
                        data-testid={`button-module-exam-${courseModule.id}`}
                      >
                        <GraduationCap aria-hidden="true" /> Module exam<span className="sr-only">: {courseModule.title}</span>
                      </ButtonLink>
                      <ButtonLink href={flashcardsDeckHref(courseModule.id)} variant="outline" size="sm">
                        <Layers aria-hidden="true" /> Flashcards<span className="sr-only">: {courseModule.title}</span>
                      </ButtonLink>
                    </div>
                  </div>
                </div>
                <ul className="lines content-start lg:col-span-7" aria-label={`Lessons in ${courseModule.title}`}>
                  {courseModule.lessons.map((lesson, lessonIndex) => {
                    const lessonDone = Boolean(progress.lessons[lesson.id]?.completed);
                    const isNext = Boolean(user) && !lessonDone && lesson.id === nextLesson?.id;
                    return (
                      <li key={lesson.id} className="line" data-state={lessonDone ? "done" : isNext ? "now" : undefined}>
                        <span className="line-no pl-3" aria-hidden="true">
                          {isNext ? <Pointer className="text-primary-text" /> : firstLine[index] + lessonIndex}
                        </span>
                        <Link
                          href={lessonHref(course.id, courseModule.id, lesson.id)}
                          className="line-hit flex min-h-12 items-center gap-4 py-2 pr-3"
                          data-testid={`link-lesson-${lesson.id}`}
                        >
                          <span className="min-w-0 flex-1 text-item">{lesson.title}</span>
                          {lessonDone ? <Check className="size-4 shrink-0 text-success-text" aria-label="Completed" /> : null}
                          {eachMinutes === undefined ? (
                            <span className="shrink-0 text-sm tabular-nums text-muted-foreground">{lesson.minutes} min</span>
                          ) : null}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </li>
            );
          })}
        </ol>
      </section>

      <section
        aria-labelledby="course-final-title"
        className="frame gap-y-block border-t border-border pt-section"
        data-testid="course-final"
      >
        <div className="space-y-3 lg:col-span-6">
          <h2 id="course-final-title" className="text-title">
            Final exam and certificate
          </h2>
          <Badge tone={certificateState.tone}>{certificateState.label}</Badge>
        </div>
        <div className="space-y-block lg:col-span-6">
          <p className="max-w-2xl text-lede">{certificateState.body}</p>
          {finalScore !== undefined ? (
            <p className="text-base">
              Best final score: <span className="font-semibold tabular-nums">{finalScore}%</span>
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            {finalHref ? (
              <ButtonLink href={finalHref} variant="outline">
                Final exam
              </ButtonLink>
            ) : null}
            <ButtonLink href={certificateHref(course.id)}>
              {certificate && certificate.revoked === 0 ? "View certificate" : "Certificate"}
            </ButtonLink>
          </div>
        </div>
      </section>
    </div>
  );
}
