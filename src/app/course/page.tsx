import type { Metadata } from "next";
import Link from "next/link";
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
import { Badge, ButtonLink, Card, PageHeader, Progress } from "@/components/ui";
import { cn } from "@/lib/utils";
import { lessonHref } from "@/lib/lesson-url";
import { CHEATSHEETS, LESSONS, MODULES, STATS } from "@/content";
import { currentUser } from "@/lib/session";
import { progressSnapshot } from "@/db/queries/analytics";
import { EMPTY_PROGRESS } from "@/lib/scoring";

export const metadata: Metadata = {
  title: "Course Curriculum & Outline",
  description:
    "Browse all PyLabs modules, lessons, cheat sheets and module exams.",
};

const MODULE_METAS = new Map(
  MODULES.map((courseModule) => [
    courseModule.id,
    {
      minutes: courseModule.lessons.reduce(
        (total, lesson) => total + lesson.minutes,
        0,
      ),
      questions: courseModule.lessons.reduce(
        (total, lesson) => total + lesson.quizCount,
        0,
      ),
      hasSheet: CHEATSHEETS.some(
        (item) => item.moduleId === courseModule.id,
      ),
    },
  ]),
);

export default async function CoursePage() {
  const user = await currentUser();
  const progress = user ? await progressSnapshot(user.id) : EMPTY_PROGRESS;
  const completed = LESSONS.filter(
    (lesson) => progress.lessons[lesson.id]?.completed,
  ).length;

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <PageHeader
        eyebrow="Course Curriculum"
        title="Course Curriculum & Outline"
        lead={`${STATS.modules} comprehensive modules that take you from your first expression to production applications, protocols, algorithms, and capstones.`}
        actions={
          <>
            <ButtonLink href="/practice">
              <Code2 size={16} /> Coding practice
            </ButtonLink>
            <ButtonLink href="/certificate" variant="outline">
              <Award size={16} /> Certificate
            </ButtonLink>
            <ButtonLink href="/playground" variant="outline">
              Open playground
            </ButtonLink>
          </>
        }
      />

      {user ? (
        <Card className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="font-medium">Your course progress</span>
            <div className="flex items-center gap-3">
              <span className="tabular-nums text-muted-foreground">
                {completed}/{LESSONS.length} lessons
              </span>
              <ButtonLink href="/certificate" size="sm" variant="outline">
                <Award size={14} /> Course Certificate
              </ButtonLink>
            </div>
          </div>
          <Progress
            value={(completed / LESSONS.length) * 100}
            label="Your course progress"
          />
        </Card>
      ) : null}

      <ol className="grid gap-6 lg:grid-cols-2">
        {MODULES.map((courseModule, moduleIndex) => {
          const meta = MODULE_METAS.get(courseModule.id)!;
          const done = courseModule.lessons.filter(
            (lesson) => progress.lessons[lesson.id]?.completed,
          ).length;
          const { minutes, questions, hasSheet } = meta;

          return (
            <li key={courseModule.id} className={`float-up float-up-${(moduleIndex % 9) + 1}`}>
              <Card className="flex h-full flex-col overflow-hidden p-0 hover-lift border-border border-y-2 border-y-primary-border transition-all hover:border-primary-border">
                <header className="border-b border-border bg-gradient-to-r from-card via-card to-primary-subtle p-5 pb-3 sm:p-6 sm:pb-4">
                  {/* Fixed header skeleton shared by every card: number, title
                      row (with the Go button on the right), a two-line blurb and
                      the meta line, so headers line up across the grid. */}
                  <div className="flex items-start gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-primary-border bg-primary-subtle text-sm font-bold text-primary-text">
                      {moduleIndex + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h2 className="text-xl font-bold tracking-tight text-foreground">
                            <Link
                              href={`/module/${courseModule.id}`}
                              className="transition-colors hover:text-primary-text"
                            >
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
                      {/* Three fixed columns so progress stays left, time
                          stays centred and the question count stays right on
                          every card, signed in or not. */}
                      <div className="mt-3 grid grid-cols-1 gap-1.5 text-xs text-muted-foreground sm:grid-cols-3 sm:items-center sm:gap-2">
                        <span className="justify-self-start">
                          {user ? (
                            <span
                              className={cn(
                                "inline-flex items-center rounded-full border px-2 py-0.5 text-2xs font-semibold",
                                done === courseModule.lessons.length
                                  ? "border-success-border bg-success-subtle text-success-text"
                                  : "border-primary-border bg-primary-subtle text-primary-text",
                              )}
                            >
                              {done}/{courseModule.lessons.length} complete
                            </span>
                          ) : null}
                        </span>
                        <span className="flex items-center gap-1.5 whitespace-nowrap sm:justify-self-center">
                          <Clock3 size={13} className="shrink-0" /> {minutes} min
                        </span>
                        <span className="flex items-center gap-1.5 whitespace-nowrap sm:justify-self-end">
                          <ListChecks size={13} className="shrink-0" /> {questions} questions
                        </span>
                      </div>
                    </div>
                  </div>
                </header>

                {user ? (
                  <div className="px-5 pt-4">
                    <Progress
                      className="progress-shimmer"
                      value={(done / courseModule.lessons.length) * 100}
                      label={`${courseModule.title} progress`}
                    />
                  </div>
                ) : null}

                <ul className="mt-2 flex-1 divide-y divide-border-subtle">
                  {courseModule.lessons.map((lesson, lessonIndex) => (
                    <li key={lesson.id}>
                      <Link
                        href={lessonHref(lesson.id)}
                        className="flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-primary-subtle"
                        data-testid={`link-lesson-${lesson.id}`}
                      >
                        {progress.lessons[lesson.id]?.completed ? (
                          <CheckCircle2
                            size={17}
                            className="shrink-0 text-success-text"
                            aria-label="Completed"
                          />
                        ) : (
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-border text-xs font-medium text-muted-foreground">
                            {lessonIndex + 1}
                          </span>
                        )}
                        <span className="min-w-0 flex-1">
                          <span className="block font-medium">
                            {lesson.title}
                          </span>
                          <span className="mt-0.5 block text-sm text-muted-foreground line-clamp-2">
                            {lesson.summary}
                          </span>
                        </span>
                        <span className="hidden shrink-0 items-center gap-1 text-xs text-muted-foreground sm:flex">
                          <Clock3 size={13} /> {lesson.minutes} min
                        </span>
                        <span className="hidden shrink-0 items-center gap-1 text-xs text-muted-foreground md:flex">
                          <ListChecks size={13} /> {lesson.quizCount}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-muted px-5 py-3.5">
                  <span className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                    <BookOpen size={15} /> {courseModule.lessons.length} lessons
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <ButtonLink
                      href={`/practice/${courseModule.id}`}
                      variant="outline"
                      size="sm"
                    >
                      <Code2 size={14} /> Practice
                    </ButtonLink>
                    {hasSheet ? (
                      <ButtonLink
                        href={`/cheatsheet/${courseModule.id}`}
                        variant="outline"
                        size="sm"
                      >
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
              </Card>
            </li>
          );
        })}
      </ol>

      {/* Capstone Graduation & Certificate Card */}
      <Card className="overflow-hidden border-primary-border bg-gradient-to-r from-card via-card to-primary-subtle p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-subtle text-primary-text border border-primary-border">
              <Award size={22} />
            </span>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold text-foreground">PyLabs Course Certificate</h2>
                <Badge tone="primary">Capstone & Graduation</Badge>
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground max-w-xl">
                Complete all {STATS.lessons} lessons across {STATS.modules} modules and pass the Comprehensive Final Exam with 80%+ to earn your verified PyLabs certificate.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
            <ButtonLink href="/exam/final" variant="outline" size="sm">
              <GraduationCap size={15} /> Final Exam
            </ButtonLink>
            <ButtonLink href="/certificate" size="sm">
              <Award size={15} /> View Certificate
            </ButtonLink>
          </div>
        </div>
      </Card>
    </div>
  );
}
