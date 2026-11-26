import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Award, CheckCircle2, Clock3, FileText, FlaskConical, GraduationCap, ListChecks, Lock } from "lucide-react";
import { Crumbs } from "@/components/crumbs";
import { Eyebrow } from "@/components/run-it";
import { Badge, ButtonLink, Progress } from "@/components/ui";
import { COURSES, getCheatSheet } from "@/content";
import type { Course } from "@/content";
import { FINAL_PASS_RATIO } from "@/lib/assessment-contract";
import { formatStudyTime, releasedCourse, summarizeCourse } from "@/lib/course-catalog";
import { finalTargetId } from "@/lib/courses";
import { COURSES_PATH, courseHref, labModuleHref, placementHref } from "@/lib/course-url";
import { lessonHref } from "@/lib/lesson-url";
import { currentUser } from "@/lib/session";
import { EMPTY_PROGRESS } from "@/lib/scoring";
import { progressSnapshot } from "@/db/queries/analytics";
import { certificateForUser, courseUnlocked } from "@/db/queries/certificates";
import { cn } from "@/lib/utils";

/** Only released courses have a page; any other id is a 404 at routing. */
export const dynamicParams = false;

export function generateStaticParams() {
  return COURSES.filter((course) => course.released).map((course) => ({ courseId: course.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ courseId: string }> }): Promise<Metadata> {
  const { courseId } = await params;
  const course = releasedCourse(courseId);
  if (!course) return { title: "Course not found" };
  return { title: course.name, description: `Modules, lessons, Labs, exams and the certificate of ${course.name}.` };
}

/** The final exam route. Only the legacy course's final exists until the per-course finals ship (P7). */
function finalExamHref(course: Course): string | undefined {
  return course.legacy ? "/exam/final" : undefined;
}

/**
 * A course (R4, Run it): a hero with the next lesson and the course in
 * numbers, the modules as one path down a drawn rail (each with its lessons,
 * Lab, cheat sheet and exam), then the final exam and certificate. Markup stays
 * in this function so the page smoke test sees every link and state.
 */
export default async function CoursePage({ params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = await params;
  const course = releasedCourse(courseId);
  if (!course) notFound();

  const user = await currentUser();
  const progress = user ? await progressSnapshot(user.id) : EMPTY_PROGRESS;
  const summary = summarizeCourse(course, progress);
  const certificate = user ? await certificateForUser(user.id, course.id) : undefined;
  // Display only: the server actions re-check the unlock on primary before serving or grading anything.
  const prerequisite = summary.prerequisite;
  const locked = prerequisite !== undefined && !(user && (await courseUnlocked(user.id, course.id)));
  const finalBest = progress.quizzes[`final:${finalTargetId(course)}`];
  const finalScore = finalBest && finalBest.total > 0 ? Math.round((finalBest.best / finalBest.total) * 100) : undefined;
  const finalHref = finalExamHref(course);
  const allLessonsDone = summary.lessons > 0 && summary.completed === summary.lessons;
  const passPercent = Math.round(FINAL_PASS_RATIO * 100);
  const lessons = summary.modules.flatMap((courseModule) => courseModule.lessons);
  const nextLesson = lessons.find((lesson) => !progress.lessons[lesson.id]?.completed) ?? lessons[0];
  const questions = lessons.reduce((total, lesson) => total + lesson.quizCount, 0);
  const percent = summary.lessons ? Math.round((summary.completed / summary.lessons) * 100) : 0;

  const certificateState = !user
    ? { tone: "neutral" as const, label: "Sign in to track", body: `Sign in to keep your progress, take the final exam and earn the certificate with ${passPercent}% or more.` }
    : certificate && certificate.revoked === 0
      ? { tone: "good" as const, label: "Certificate earned", body: "Your certificate is issued. Anyone can check it with its verification code." }
      : certificate
        ? { tone: "bad" as const, label: "Certificate revoked", body: "This certificate was revoked. Contact support for a review." }
        : allLessonsDone
          ? { tone: "primary" as const, label: "Ready for the final", body: `Every lesson is complete. Score ${passPercent}% or more on the final exam to earn the certificate.` }
          : { tone: "warn" as const, label: "In progress", body: `Complete all ${summary.lessons} lessons, then score ${passPercent}% or more on the final exam to earn the certificate.` };

  const numbers = [
    { value: String(summary.modules.length), label: "modules" },
    { value: String(summary.lessons), label: "lessons" },
    { value: String(questions), label: "quiz questions" },
    { value: formatStudyTime(summary.minutes), label: "of study" },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-12">
      <Crumbs items={[{ label: "Courses", href: COURSES_PATH }, { label: course.name }]} />

      <section aria-labelledby="course-title" className="grid gap-8 rounded-2xl border border-border bg-card p-6 sm:p-8 lg:grid-cols-12 lg:items-center lg:gap-12 lg:p-10">
        <div className="space-y-5 lg:col-span-7">
          <Eyebrow>{course.badge} course</Eyebrow>
          <h1 id="course-title" className="text-3xl font-bold leading-snug tracking-tight sm:text-4xl">
            {course.name}
          </h1>
          <p className="max-w-xl text-base leading-relaxed text-muted-foreground">
            {summary.modules.length} modules and {summary.lessons} lessons, about {formatStudyTime(summary.minutes)} of
            study. Each module has a Lab, a cheat sheet and an exam.
          </p>
          <div className="flex flex-wrap gap-2.5">
            {nextLesson ? (
              <ButtonLink href={lessonHref(nextLesson.id)} size="lg" className="press rounded-full px-6" data-testid="button-course-next">
                {summary.completed > 0 ? `Continue: ${nextLesson.title}` : "Start the first lesson"}
                <ArrowRight size={16} aria-hidden="true" />
              </ButtonLink>
            ) : null}
            {finalHref ? (
              <ButtonLink href={finalHref} size="lg" variant="outline" className="press rounded-full">
                <GraduationCap size={16} aria-hidden="true" /> Final exam
              </ButtonLink>
            ) : null}
            <ButtonLink href="/certificate" size="lg" variant="outline" className="press rounded-full">
              <Award size={16} aria-hidden="true" /> Certificate
            </ButtonLink>
          </div>
        </div>

        <div className="space-y-4 lg:col-span-5">
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border">
            {numbers.map((item) => (
              <div key={item.label} className="bg-background p-4">
                <dt className="sr-only">{item.label}</dt>
                <dd>
                  <span className="block font-mono text-2xl font-medium tabular-nums text-primary-text">{item.value}</span>
                  <span className="text-xs text-muted-foreground" aria-hidden="true">
                    {item.label}
                  </span>
                </dd>
              </div>
            ))}
          </dl>
          {user ? (
            <div className="space-y-2 rounded-xl border border-border bg-background p-4" data-testid="course-progress">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="font-medium">Your progress</span>
                <span className="font-mono tabular-nums text-muted-foreground">
                  {summary.completed}/{summary.lessons} lessons, {percent}%
                </span>
              </div>
              <Progress value={percent} label={`${course.name} progress`} />
            </div>
          ) : null}
        </div>
      </section>

      {locked && prerequisite ? (
        <section
          aria-labelledby="course-locked-title"
          className="flex flex-col gap-4 rounded-xl border border-warning-border bg-warning-subtle p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"
          data-testid="course-locked"
        >
          <div className="flex items-start gap-3">
            <Lock size={18} className="mt-0.5 shrink-0 text-warning-text" aria-hidden="true" />
            <div className="space-y-1">
              <h2 id="course-locked-title" className="font-semibold text-warning-text">
                This course is locked
              </h2>
              <p className="max-w-xl text-sm leading-relaxed text-foreground">
                {user
                  ? `Earn the ${prerequisite.name} certificate, or pass its placement exam, to take this course's Labs, quizzes and exams.`
                  : `Sign in, then earn the ${prerequisite.name} certificate or pass its placement exam, to take this course's Labs, quizzes and exams.`}
              </p>
            </div>
          </div>
          {prerequisite.released ? (
            <div className="flex flex-wrap gap-2 sm:shrink-0">
              <ButtonLink href={courseHref(prerequisite.id)} variant="outline" size="sm" className="press rounded-full">
                {prerequisite.name}
              </ButtonLink>
              <ButtonLink href={placementHref(prerequisite.id)} size="sm" className="press rounded-full" data-testid="button-placement-exam">
                Placement exam <ArrowRight size={14} aria-hidden="true" />
              </ButtonLink>
            </div>
          ) : null}
        </section>
      ) : null}

      <section aria-labelledby="course-modules" className="space-y-6">
        <h2 id="course-modules" className="text-2xl font-bold tracking-tight">
          Modules
        </h2>
        <ol className="rail-draw space-y-8" data-axis="y" aria-label="Modules">
          {summary.modules.map((courseModule, index) => {
            const done = courseModule.lessons.filter((lesson) => progress.lessons[lesson.id]?.completed).length;
            const complete = done === courseModule.lessons.length && done > 0;
            const minutes = courseModule.lessons.reduce((total, lesson) => total + lesson.minutes, 0);
            const moduleQuestions = courseModule.lessons.reduce((total, lesson) => total + lesson.quizCount, 0);
            const sheet = getCheatSheet(courseModule.id);
            return (
              <li key={courseModule.id} className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-4">
                <span
                  className={cn(
                    "relative z-10 flex size-10 items-center justify-center rounded-full font-mono text-sm font-medium",
                    complete ? "bg-primary text-primary-foreground" : "border border-border bg-background text-muted-foreground",
                  )}
                  aria-hidden="true"
                >
                  {complete ? <CheckCircle2 size={18} /> : String(index + 1).padStart(2, "0")}
                </span>
                <article className="overflow-hidden rounded-xl border border-border bg-card shadow-card">
                  <header className="flex flex-wrap items-start gap-4 p-5 sm:p-6">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <h3 className="text-xl font-semibold leading-snug tracking-tight">
                        <Link href={`/module/${courseModule.id}`} className="hover:text-primary-text">
                          <span className="sr-only">Module {index + 1}: </span>
                          {courseModule.title}
                        </Link>
                      </h3>
                      <p className="text-sm leading-relaxed text-muted-foreground">{courseModule.blurb}</p>
                      <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        {user ? (
                          <span className="font-mono tabular-nums">
                            {done}/{courseModule.lessons.length} complete
                          </span>
                        ) : null}
                        <span className="inline-flex items-center gap-1.5">
                          <Clock3 size={13} aria-hidden="true" /> {minutes} min
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <ListChecks size={13} aria-hidden="true" /> {moduleQuestions} questions
                        </span>
                      </p>
                    </div>
                    <ButtonLink
                      href={`/module/${courseModule.id}`}
                      variant="outline"
                      size="sm"
                      className="press shrink-0 rounded-full"
                      data-testid={`button-open-module-${courseModule.id}`}
                    >
                      Open <ArrowRight size={14} aria-hidden="true" />
                    </ButtonLink>
                  </header>
                  {user ? (
                    <div className="px-5 pb-4 sm:px-6">
                      <Progress value={(done / courseModule.lessons.length) * 100} label={`${courseModule.title} progress`} />
                    </div>
                  ) : null}
                  <ul className="grid border-t border-border-subtle sm:grid-cols-2" aria-label={`Lessons in ${courseModule.title}`}>
                    {courseModule.lessons.map((lesson, lessonIndex) => {
                      const lessonDone = Boolean(progress.lessons[lesson.id]?.completed);
                      return (
                        <li key={lesson.id} className="border-b border-border-subtle sm:odd:border-r">
                          <Link
                            href={lessonHref(lesson.id)}
                            className="flex items-center gap-3 px-5 py-3 transition-colors duration-(--motion-quick) ease-crisp hover:bg-primary-subtle sm:px-6"
                            data-testid={`link-lesson-${lesson.id}`}
                          >
                            {lessonDone ? (
                              <CheckCircle2 size={17} className="shrink-0 text-success-text" aria-label="Completed" />
                            ) : (
                              <span
                                className="flex size-5 shrink-0 items-center justify-center rounded-full border border-border font-mono text-3xs text-muted-foreground"
                                aria-hidden="true"
                              >
                                {lessonIndex + 1}
                              </span>
                            )}
                            <span className="min-w-0 flex-1 text-sm font-medium">{lesson.title}</span>
                            <span className="shrink-0 font-mono text-xs text-muted-foreground">{lesson.minutes} min</span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                  <div className="flex flex-wrap gap-2 bg-muted px-5 py-3 sm:px-6">
                    <ButtonLink href={labModuleHref(courseModule.id)} variant="outline" size="sm" className="press rounded-full">
                      <FlaskConical size={14} aria-hidden="true" /> Lab
                    </ButtonLink>
                    {sheet ? (
                      <ButtonLink href={`/cheatsheet/${courseModule.id}`} variant="outline" size="sm" className="press rounded-full">
                        <FileText size={14} aria-hidden="true" /> Cheat sheet
                      </ButtonLink>
                    ) : null}
                    <ButtonLink
                      href={`/exam/module/${courseModule.id}`}
                      variant="outline"
                      size="sm"
                      className="press rounded-full"
                      data-testid={`button-module-exam-${courseModule.id}`}
                    >
                      <GraduationCap size={14} aria-hidden="true" /> Module exam
                    </ButtonLink>
                  </div>
                </article>
              </li>
            );
          })}
        </ol>
      </section>

      <section
        aria-labelledby="course-final-title"
        className="flex flex-col gap-5 rounded-2xl border border-highlight-border bg-highlight-subtle p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8"
        data-testid="course-final"
      >
        <div className="flex items-start gap-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-highlight text-highlight-foreground" aria-hidden="true">
            <Award size={24} />
          </span>
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="course-final-title" className="text-xl font-semibold tracking-tight">
                Final exam and certificate
              </h2>
              <Badge tone={certificateState.tone}>{certificateState.label}</Badge>
            </div>
            <p className="max-w-xl text-sm leading-relaxed text-foreground">{certificateState.body}</p>
            {finalScore !== undefined ? (
              <p className="text-sm text-foreground">
                Best final score: <span className="font-mono font-semibold tabular-nums">{finalScore}%</span>
              </p>
            ) : null}
          </div>
        </div>
        <div className="flex flex-wrap gap-2 sm:shrink-0">
          {finalHref ? (
            <ButtonLink href={finalHref} variant="outline" className="press rounded-full">
              <GraduationCap size={15} aria-hidden="true" /> Final exam
            </ButtonLink>
          ) : null}
          <ButtonLink href="/certificate" className="press rounded-full">
            <Award size={15} aria-hidden="true" /> {certificate && certificate.revoked === 0 ? "View certificate" : "Certificate"}
          </ButtonLink>
        </div>
      </section>
    </div>
  );
}
