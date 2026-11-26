import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Award, BookOpen, CheckCircle2, Clock3, FileText, FlaskConical, GraduationCap, ListChecks, Lock } from "lucide-react";
import { Crumbs } from "@/components/crumbs";
import { Badge, ButtonLink, Card, PageHeader, Progress } from "@/components/ui";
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

  const certificateState = !user
    ? { tone: "neutral" as const, label: "Sign in to track", body: `Sign in to keep your progress, take the final exam and earn the certificate with ${passPercent}% or more.` }
    : certificate && certificate.revoked === 0
      ? { tone: "good" as const, label: "Certificate earned", body: "Your certificate is issued. Anyone can check it with its verification code." }
      : certificate
        ? { tone: "bad" as const, label: "Certificate revoked", body: "This certificate was revoked. Contact support for a review." }
        : allLessonsDone
          ? { tone: "primary" as const, label: "Ready for the final", body: `Every lesson is complete. Score ${passPercent}% or more on the final exam to earn the certificate.` }
          : { tone: "warn" as const, label: "In progress", body: `Complete all ${summary.lessons} lessons, then score ${passPercent}% or more on the final exam to earn the certificate.` };

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <Crumbs items={[{ label: "Courses", href: COURSES_PATH }, { label: course.name }]} />
      <PageHeader
        eyebrow={`${course.badge} course`}
        title={course.name}
        lead={`${summary.modules.length} modules and ${summary.lessons} lessons, about ${formatStudyTime(summary.minutes)} of study. Each module has a Lab, a cheat sheet and an exam.`}
        actions={
          <>
            {finalHref ? (
              <ButtonLink href={finalHref} variant="outline">
                <GraduationCap size={16} /> Final exam
              </ButtonLink>
            ) : null}
            <ButtonLink href="/certificate" variant="outline">
              <Award size={16} /> Certificate
            </ButtonLink>
          </>
        }
      />

      {locked && prerequisite ? (
        <Card className="flex flex-col gap-4 border-warning-border bg-warning-subtle p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6" data-testid="course-locked">
          <div className="flex items-start gap-3">
            <Lock size={18} className="mt-0.5 shrink-0 text-warning-text" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="font-semibold">This course is locked</h2>
              <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">
                {user
                  ? `Earn the ${prerequisite.name} certificate, or pass its placement exam, to take this course's Labs, quizzes and exams.`
                  : `Sign in, then earn the ${prerequisite.name} certificate or pass its placement exam, to take this course's Labs, quizzes and exams.`}
              </p>
            </div>
          </div>
          {prerequisite.released ? (
            <div className="flex flex-wrap gap-2 sm:shrink-0">
              <ButtonLink href={courseHref(prerequisite.id)} variant="outline" size="sm">
                {prerequisite.name}
              </ButtonLink>
              <ButtonLink href={placementHref(prerequisite.id)} size="sm" data-testid="button-placement-exam">
                Placement exam <ArrowRight size={14} aria-hidden="true" />
              </ButtonLink>
            </div>
          ) : null}
        </Card>
      ) : null}

      {user ? (
        <Card className="space-y-3" data-testid="course-progress">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="font-medium">Your progress</span>
            <span className="tabular-nums text-muted-foreground">
              {summary.completed}/{summary.lessons} lessons
            </span>
          </div>
          <Progress value={summary.lessons ? (summary.completed / summary.lessons) * 100 : 0} label={`${course.name} progress`} />
        </Card>
      ) : null}

      <ol className="space-y-6" aria-label="Modules">
        {summary.modules.map((courseModule, index) => {
          const done = courseModule.lessons.filter((lesson) => progress.lessons[lesson.id]?.completed).length;
          const minutes = courseModule.lessons.reduce((total, lesson) => total + lesson.minutes, 0);
          const questions = courseModule.lessons.reduce((total, lesson) => total + lesson.quizCount, 0);
          const sheet = getCheatSheet(courseModule.id);
          return (
            <li key={courseModule.id}>
              <Card className="overflow-hidden p-0">
                <header className="flex flex-wrap items-start gap-4 border-b border-border p-5 sm:p-6">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-primary-border bg-primary-subtle text-sm font-bold text-primary-text" aria-hidden="true">
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <h2 className="text-xl font-semibold tracking-tight">
                      <Link href={`/module/${courseModule.id}`} className="hover:text-primary-text">
                        <span className="sr-only">Module {index + 1}: </span>
                        {courseModule.title}
                      </Link>
                    </h2>
                    <p className="text-sm leading-relaxed text-muted-foreground">{courseModule.blurb}</p>
                    <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      {user ? (
                        <span className="tabular-nums">
                          {done}/{courseModule.lessons.length} complete
                        </span>
                      ) : null}
                      <span className="inline-flex items-center gap-1.5">
                        <Clock3 size={13} aria-hidden="true" /> {minutes} min
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <ListChecks size={13} aria-hidden="true" /> {questions} questions
                      </span>
                    </p>
                  </div>
                  <ButtonLink href={`/module/${courseModule.id}`} variant="outline" size="sm" className="shrink-0" data-testid={`button-open-module-${courseModule.id}`}>
                    Open <ArrowRight size={14} />
                  </ButtonLink>
                </header>
                {user ? (
                  <div className="px-5 pt-4 sm:px-6">
                    <Progress value={(done / courseModule.lessons.length) * 100} label={`${courseModule.title} progress`} />
                  </div>
                ) : null}
                <ul className="divide-y divide-border-subtle">
                  {courseModule.lessons.map((lesson, lessonIndex) => (
                    <li key={lesson.id}>
                      <Link
                        href={lessonHref(lesson.id)}
                        className="flex items-center gap-3 px-5 py-3 transition-colors duration-(--motion-quick) ease-crisp hover:bg-primary-subtle sm:px-6"
                        data-testid={`link-lesson-${lesson.id}`}
                      >
                        {progress.lessons[lesson.id]?.completed ? (
                          <CheckCircle2 size={17} className="shrink-0 text-success-text" aria-label="Completed" />
                        ) : (
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-border text-xs font-medium text-muted-foreground" aria-hidden="true">
                            {lessonIndex + 1}
                          </span>
                        )}
                        <span className="min-w-0 flex-1 font-medium">{lesson.title}</span>
                        <span className="hidden shrink-0 items-center gap-1 text-xs text-muted-foreground sm:flex">
                          <Clock3 size={13} aria-hidden="true" /> {lesson.minutes} min
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <div className="flex flex-wrap gap-2 border-t border-border bg-muted px-5 py-3 sm:px-6">
                  <ButtonLink href={labModuleHref(courseModule.id)} variant="outline" size="sm">
                    <FlaskConical size={14} /> Lab
                  </ButtonLink>
                  {sheet ? (
                    <ButtonLink href={`/cheatsheet/${courseModule.id}`} variant="outline" size="sm">
                      <FileText size={14} /> Cheat sheet
                    </ButtonLink>
                  ) : null}
                  <ButtonLink href={`/exam/module/${courseModule.id}`} variant="outline" size="sm" data-testid={`button-module-exam-${courseModule.id}`}>
                    <GraduationCap size={14} /> Module exam
                  </ButtonLink>
                  <span className="ml-auto inline-flex items-center gap-1.5 self-center text-xs text-muted-foreground">
                    <BookOpen size={14} aria-hidden="true" /> {courseModule.lessons.length} lessons
                  </span>
                </div>
              </Card>
            </li>
          );
        })}
      </ol>

      <Card className="flex flex-col gap-4 border-primary-border p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6" data-testid="course-final">
        <div className="flex items-start gap-3.5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-primary-border bg-primary-subtle text-primary-text" aria-hidden="true">
            <Award size={22} />
          </span>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold">Final exam and certificate</h2>
              <Badge tone={certificateState.tone}>{certificateState.label}</Badge>
            </div>
            <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">{certificateState.body}</p>
            {finalScore !== undefined ? (
              <p className="text-sm text-muted-foreground">
                Best final score: <span className="font-semibold tabular-nums text-foreground">{finalScore}%</span>
              </p>
            ) : null}
          </div>
        </div>
        <div className="flex flex-wrap gap-2 sm:shrink-0">
          {finalHref ? (
            <ButtonLink href={finalHref} variant="outline" size="sm">
              <GraduationCap size={15} /> Final exam
            </ButtonLink>
          ) : null}
          <ButtonLink href="/certificate" size="sm">
            <Award size={15} /> {certificate && certificate.revoked === 0 ? "View certificate" : "Certificate"}
          </ButtonLink>
        </div>
      </Card>
    </div>
  );
}
