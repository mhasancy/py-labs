import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Award, CheckCircle2, Clock3, FileText, FlaskConical, GraduationCap, Lock } from "lucide-react";
import { Badge, ButtonLink, Card, PageHeader, Progress } from "@/components/ui";
import { Crumbs } from "@/components/crumbs";
import { CHEATSHEETS, COURSES, courseModules, getCourse } from "@/content";
import { currentUser } from "@/lib/session";
import { progressSnapshot } from "@/db/queries/analytics";
import { certificateForUser } from "@/db/queries/certificates";
import { EMPTY_PROGRESS } from "@/lib/scoring";
import { courseSummary } from "@/lib/course-summary";
import { lessonHref } from "@/lib/lesson-url";

type Params = Promise<{ courseId: string }>;

/** Released courses only; an unreleased or unknown id is 404. */
const releasedCourse = (courseId: string) => {
  const course = getCourse(courseId);
  return course?.released ? course : undefined;
};

/**
 * Only released courses have pages. Unlisted ids 404 at routing; a notFound()
 * inside the page would arrive after loading.tsx had already streamed a 200.
 */
export const dynamicParams = false;

export function generateStaticParams() {
  return COURSES.filter((course) => course.released).map((course) => ({ courseId: course.id }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const course = releasedCourse((await params).courseId);
  if (!course) return {};
  return { title: course.name, description: `${course.name}: modules, lessons, Labs, quizzes, the final exam and the certificate.` };
}

export default async function CoursePage({ params }: { params: Params }) {
  const course = releasedCourse((await params).courseId);
  if (!course) notFound();

  const user = await currentUser();
  const progress = user ? await progressSnapshot(user.id) : EMPTY_PROGRESS;
  const [summary, certificate] = await Promise.all([
    courseSummary(course, user?.id ?? null, progress),
    user ? certificateForUser(user.id, course.id) : undefined,
  ]);
  const modules = courseModules(course.id);
  const sheets = new Set(CHEATSHEETS.map((sheet) => sheet.moduleId));
  // The legacy course keeps the historical single final and certificate routes.
  const finalHref = course.legacy ? "/exam/final" : undefined;
  const nextLesson = modules.flatMap((courseModule) => courseModule.lessons).find((lesson) => !progress.lessons[lesson.id]?.completed);
  const issued = certificate && !certificate.revoked;

  return (
    <div className="space-y-8">
      <Crumbs items={[{ label: "Courses", href: "/courses" }, { label: course.name }]} />
      <PageHeader
        eyebrow={course.badge}
        title={course.name}
        lead={`${summary.modules} modules and ${summary.lessons} lessons, about ${Math.round(summary.minutes / 60)} hours. Every lesson has a Lab and a quiz.`}
        actions={
          summary.state === "open" && nextLesson ? (
            <ButtonLink href={lessonHref(nextLesson.id)} className="press">
              {summary.completed > 0 ? "Continue" : "Start lesson one"}
            </ButtonLink>
          ) : undefined
        }
      />

      {summary.state === "locked" ? (
        <Card className="flex items-start gap-3 border-warning-border bg-warning-subtle">
          <Lock size={18} className="mt-0.5 shrink-0 text-warning-text" aria-hidden="true" />
          <p className="text-sm text-foreground">
            This course is locked. Earn the {summary.prerequisite?.name} certificate or pass its placement exam to open it.
          </p>
        </Card>
      ) : null}

      {user && summary.lessons > 0 ? (
        <section aria-label="Your progress" className="space-y-2">
          <p className="flex justify-between text-sm">
            <span className="font-medium">Your progress</span>
            <span className="tabular-nums text-muted-foreground">
              {summary.completed}/{summary.lessons} lessons
            </span>
          </p>
          <Progress value={(summary.completed / summary.lessons) * 100} label={`${course.name} progress`} />
        </section>
      ) : null}

      <section aria-labelledby="course-modules" className="space-y-4">
        <h2 id="course-modules" className="text-xl font-semibold tracking-tight">
          Modules
        </h2>
        <ol className="grid gap-4 lg:grid-cols-2">
          {modules.map((courseModule, index) => {
            const done = courseModule.lessons.filter((lesson) => progress.lessons[lesson.id]?.completed).length;
            const minutes = courseModule.lessons.reduce((total, lesson) => total + lesson.minutes, 0);
            return (
              <li key={courseModule.id} className="min-w-0">
                <Card className="flex h-full flex-col gap-3" data-testid={`course-module-${courseModule.id}`}>
                  <div className="flex items-start gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-subtle text-sm font-semibold text-primary-text">
                      {index + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-semibold leading-snug">
                        <Link href={`/module/${courseModule.id}`} className="hover:text-primary-text">
                          {courseModule.title}
                        </Link>
                      </h3>
                      <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{courseModule.blurb}</p>
                    </div>
                  </div>
                  <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <span>
                      {user ? `${done}/${courseModule.lessons.length} lessons done` : `${courseModule.lessons.length} lessons`}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock3 size={12} aria-hidden="true" /> {minutes} min
                    </span>
                    {user && done === courseModule.lessons.length ? (
                      <span className="inline-flex items-center gap-1 text-success-text">
                        <CheckCircle2 size={12} aria-hidden="true" /> Complete
                      </span>
                    ) : null}
                  </p>
                  <div className="mt-auto flex flex-wrap gap-2">
                    <ButtonLink href={`/lab/module/${courseModule.id}`} variant="outline" size="sm">
                      <FlaskConical size={14} /> Lab
                    </ButtonLink>
                    <ButtonLink href={`/exam/module/${courseModule.id}`} variant="outline" size="sm">
                      <GraduationCap size={14} /> Module exam
                    </ButtonLink>
                    {sheets.has(courseModule.id) ? (
                      <ButtonLink href={`/cheatsheet/${courseModule.id}`} variant="ghost" size="sm">
                        <FileText size={14} /> Cheat sheet
                      </ButtonLink>
                    ) : null}
                  </div>
                </Card>
              </li>
            );
          })}
        </ol>
      </section>

      <Card className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between" data-testid="course-final">
        <div className="flex items-start gap-3">
          <Award size={22} className="mt-0.5 shrink-0 text-highlight-text" aria-hidden="true" />
          <div className="space-y-1">
            <h2 className="flex flex-wrap items-center gap-2 text-lg font-semibold">
              Final exam and certificate
              {issued ? <Badge tone="good">Certificate issued</Badge> : null}
            </h2>
            <p className="max-w-xl text-sm text-muted-foreground">
              Complete all {summary.lessons} lessons, then score 80% or more on the final exam to earn this course&apos;s certificate.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 sm:shrink-0">
          {finalHref ? (
            <ButtonLink href={finalHref} variant="outline" size="sm">
              <GraduationCap size={15} /> Final exam
            </ButtonLink>
          ) : null}
          <ButtonLink href="/certificate" size="sm">
            <Award size={15} /> {issued ? "View certificate" : "Certificate"}
          </ButtonLink>
        </div>
      </Card>
    </div>
  );
}
