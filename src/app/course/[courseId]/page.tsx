import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Code2,
  Clock3,
  FileText,
  GraduationCap,
  ListChecks,
} from "lucide-react";
import { ButtonLink, PageHeader, Progress } from "@/components/ui";
import { Crumbs } from "@/components/crumbs";
import { courseSummary } from "@/components/course-cards";
import { cn } from "@/lib/utils";
import { lessonHref } from "@/lib/lesson-url";
import { CHEATSHEETS, courseModules, getCourse } from "@/content";
import { currentUser } from "@/lib/session";
import { progressSnapshot } from "@/db/queries/analytics";
import { EMPTY_PROGRESS } from "@/lib/scoring";

type Params = Promise<{ courseId: string }>;

/** Only released courses have a page; unreleased ones show as "Coming soon" on /courses. */
function releasedCourse(courseId: string) {
  const course = getCourse(courseId);
  return course?.released ? course : undefined;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const course = releasedCourse((await params).courseId);
  if (!course) return { title: "Course not found" };
  return { title: course.name, description: course.blurb };
}

export default async function CoursePage({ params }: { params: Params }) {
  const course = releasedCourse((await params).courseId);
  if (!course) notFound();

  const modules = courseModules(course.id);
  const user = await currentUser();
  const progress = user ? await progressSnapshot(user.id) : EMPTY_PROGRESS;
  const summary = courseSummary(course, progress.lessons);

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <Crumbs items={[{ label: "Courses", href: "/courses" }, { label: course.name }]} />
      <PageHeader
        eyebrow={course.badge}
        title={course.name}
        lead={course.blurb}
        actions={
          <>
            <ButtonLink href="/lab">
              <Code2 size={16} /> Lab
            </ButtonLink>
            <ButtonLink href="/certificate" variant="outline">
              <Award size={16} /> Certificate
            </ButtonLink>
          </>
        }
      />

      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border-subtle bg-border-subtle sm:grid-cols-4">
        {[
          ["modules", summary.modules],
          ["lessons", summary.lessons],
          ["hours, about", summary.hours],
          ["lessons done", user ? `${summary.completed}/${summary.lessons}` : "Sign in"],
        ].map(([label, value]) => (
          <div key={label} className="bg-background p-4">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="font-mono text-2xl font-bold text-foreground">{value}</dd>
          </div>
        ))}
      </dl>

      {user ? (
        <Progress value={summary.lessons ? (summary.completed / summary.lessons) * 100 : 0} label={`${course.name} progress`} />
      ) : null}

      <ol className="grid gap-6 lg:grid-cols-2">
        {modules.map((courseModule, moduleIndex) => {
          const minutes = courseModule.lessons.reduce((total, lesson) => total + lesson.minutes, 0);
          const questions = courseModule.lessons.reduce((total, lesson) => total + lesson.quizCount, 0);
          const hasSheet = CHEATSHEETS.some((item) => item.moduleId === courseModule.id);
          const done = courseModule.lessons.filter((lesson) => progress.lessons[lesson.id]?.completed).length;

          return (
            <li key={courseModule.id} className="flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm">
              <header className="border-b border-border-subtle p-5">
                <div className="flex items-start gap-3">
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-primary-border bg-popover font-mono text-sm font-bold text-primary-text">
                    {String(moduleIndex + 1).padStart(2, "0")}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="text-xl font-bold tracking-tight text-foreground">
                          <Link href={`/module/${courseModule.id}`} className="transition-colors hover:text-primary-text">
                            {courseModule.title}
                          </Link>
                        </h2>
                        <p className="mt-2 line-clamp-2 min-h-10 text-xs leading-relaxed text-muted-foreground">
                          {courseModule.blurb}
                        </p>
                      </div>
                      <ButtonLink
                        href={`/module/${courseModule.id}`}
                        variant="outline"
                        size="sm"
                        className="shrink-0"
                        data-testid={`button-open-module-${courseModule.id}`}
                      >
                        Go <ArrowRight size={14} />
                      </ButtonLink>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 font-mono text-xs text-muted-foreground">
                      {user ? (
                        <span
                          className={cn(
                            "rounded-full border px-2 py-0.5 text-2xs font-semibold",
                            done === courseModule.lessons.length
                              ? "border-success-border bg-success-subtle text-success-text"
                              : "border-primary-border bg-primary-subtle text-primary-text",
                          )}
                        >
                          {done}/{courseModule.lessons.length} complete
                        </span>
                      ) : null}
                      <span className="flex items-center gap-1.5 whitespace-nowrap">
                        <Clock3 size={13} className="shrink-0" /> {minutes} min
                      </span>
                      <span className="flex items-center gap-1.5 whitespace-nowrap">
                        <ListChecks size={13} className="shrink-0" /> {questions} questions
                      </span>
                    </div>
                  </div>
                </div>
              </header>

              <ul className="flex-1 divide-y divide-border-subtle">
                {courseModule.lessons.map((lesson, lessonIndex) => (
                  <li key={lesson.id}>
                    <Link
                      href={lessonHref(lesson.id)}
                      className="flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-muted"
                      data-testid={`link-lesson-${lesson.id}`}
                    >
                      {progress.lessons[lesson.id]?.completed ? (
                        <CheckCircle2 size={17} className="shrink-0 text-success-text" aria-label="Completed" />
                      ) : (
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-border font-mono text-xs text-muted-foreground">
                          {lessonIndex + 1}
                        </span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium">{lesson.title}</span>
                        <span className="mt-0.5 block text-sm text-muted-foreground line-clamp-2">{lesson.summary}</span>
                      </span>
                      <span className="hidden shrink-0 items-center gap-1 font-mono text-xs text-muted-foreground sm:flex">
                        <Clock3 size={13} /> {lesson.minutes} min
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle bg-muted px-5 py-3.5">
                <span className="flex items-center gap-2 font-mono text-xs text-muted-foreground">
                  <BookOpen size={15} /> {courseModule.lessons.length} lessons
                </span>
                <div className="flex flex-wrap gap-2">
                  <ButtonLink href={`/lab/module/${courseModule.id}`} variant="outline" size="sm">
                    <Code2 size={14} /> Lab
                  </ButtonLink>
                  {hasSheet ? (
                    <ButtonLink href={`/cheatsheet/${courseModule.id}`} variant="outline" size="sm">
                      <FileText size={14} /> Cheat sheet
                    </ButtonLink>
                  ) : null}
                  <ButtonLink
                    href={`/exam/module/${courseModule.id}`}
                    variant="outline"
                    size="sm"
                    data-testid={`button-module-exam-${courseModule.id}`}
                  >
                    <GraduationCap size={14} /> Module exam
                  </ButtonLink>
                </div>
              </div>
            </li>
          );
        })}
      </ol>

      <section className="flex flex-col gap-4 rounded-xl border border-primary-border bg-card p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-start gap-3.5">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-primary-border bg-primary-subtle text-primary-text">
            <Award size={22} />
          </span>
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-foreground">{course.name} certificate</h2>
            <p className="max-w-xl text-xs leading-relaxed text-muted-foreground">
              Complete all {summary.lessons} lessons across {summary.modules} modules and pass the final exam with 80% or more to earn your verified certificate.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
          {/* Only the legacy course is released; per-course finals land with the new courses (P8 to P10). */}
          <ButtonLink href="/exam/final" variant="outline" size="sm">
            <GraduationCap size={15} /> Final exam
          </ButtonLink>
          <ButtonLink href="/certificate" size="sm">
            <Award size={15} /> View certificate
          </ButtonLink>
        </div>
      </section>
    </div>
  );
}
