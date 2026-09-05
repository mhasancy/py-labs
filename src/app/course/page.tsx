import type { Metadata } from "next";
import Link from "next/link";
import {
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
import { CHEATSHEETS, LESSONS, MODULES } from "@/content";
import { currentUser } from "@/lib/session";
import { progressSnapshot } from "@/lib/queries";
import { EMPTY_PROGRESS } from "@/lib/scoring";

export const metadata: Metadata = {
  title: "Course Curriculum & Outline",
  description:
    "Browse all PyLabs modules, lessons, cheat sheets and module exams.",
};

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
        lead="Six modules that move from your first expressions to programs you can structure, test and improve."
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
              <span className="tabular-nums text-muted-fg">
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

      <ol className="space-y-6">
        {MODULES.map((courseModule, moduleIndex) => {
          const done = courseModule.lessons.filter(
            (lesson) => progress.lessons[lesson.id]?.completed,
          ).length;
          const minutes = courseModule.lessons.reduce(
            (total, lesson) => total + lesson.minutes,
            0,
          );
          const questions = courseModule.lessons.reduce(
            (total, lesson) => total + lesson.quiz.length,
            0,
          );
          const sheet = CHEATSHEETS.find(
            (item) => item.moduleId === courseModule.id,
          );

          return (
            <li key={courseModule.id} className={`float-up float-up-${(moduleIndex % 9) + 1}`}>
              <Card className="overflow-hidden p-0 hover-lift card-glow-top border-border/80 transition-all hover:border-primary/45">
                <header className="flex flex-col gap-4 border-b border-border bg-gradient-to-r from-card via-card to-primary/5 p-5 sm:p-6 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex min-w-0 gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 font-bold text-primary border border-primary/20">
                      {moduleIndex + 1}
                    </span>
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-xl font-bold text-fg">
                          <Link
                            href={`/module/${courseModule.id}`}
                            className="hover:text-primary transition-colors"
                          >
                            {courseModule.title}
                          </Link>
                        </h2>
                        {user ? (
                          <Badge tone="primary">
                            {done}/{courseModule.lessons.length} complete
                          </Badge>
                        ) : null}
                      </div>
                      <p className="text-xs leading-relaxed text-muted-fg">
                        {courseModule.blurb}
                      </p>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <Badge>
                          <Clock3 size={12} /> {minutes} min
                        </Badge>
                        <Badge>
                          <ListChecks size={12} /> {questions} questions
                        </Badge>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 sm:shrink-0">
                    <ButtonLink
                      href={`/practice/${courseModule.id}`}
                      variant="outline"
                      size="sm"
                    >
                      <Code2 size={14} /> Practice
                    </ButtonLink>
                    {sheet ? (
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

                <ul className="mt-2 divide-y divide-border/60">
                  {courseModule.lessons.map((lesson, lessonIndex) => (
                    <li key={lesson.id}>
                      <Link
                        href={`/lesson/${lesson.id}`}
                        className="flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-primary/5"
                        data-testid={`link-lesson-${lesson.id}`}
                      >
                        {progress.lessons[lesson.id]?.completed ? (
                          <CheckCircle2
                            size={17}
                            className="shrink-0 text-good"
                            aria-label="Completed"
                          />
                        ) : (
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-border text-xs font-medium text-muted-fg">
                            {lessonIndex + 1}
                          </span>
                        )}
                        <span className="min-w-0 flex-1">
                          <span className="block font-medium">
                            {lesson.title}
                          </span>
                          <span className="mt-0.5 block text-sm text-muted-fg">
                            {lesson.summary}
                          </span>
                        </span>
                        <span className="hidden shrink-0 items-center gap-1 text-xs text-muted-fg sm:flex">
                          <Clock3 size={13} /> {lesson.minutes} min
                        </span>
                        <span className="hidden shrink-0 items-center gap-1 text-xs text-muted-fg md:flex">
                          <ListChecks size={13} /> {lesson.quiz.length}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <div className="flex items-center gap-2 px-5 py-3 text-sm text-muted-fg">
                  <BookOpen size={15} /> {courseModule.lessons.length} lessons
                  in this module
                </div>
              </Card>
            </li>
          );
        })}
      </ol>

      {/* Capstone Graduation & Certificate Card */}
      <Card className="overflow-hidden border-primary/30 bg-gradient-to-r from-card via-card to-primary/10 p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary border border-primary/25">
              <Award size={22} />
            </span>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold text-fg">PyLabs Course Certificate</h2>
                <Badge tone="primary">Capstone & Graduation</Badge>
              </div>
              <p className="text-xs leading-relaxed text-muted-fg max-w-xl">
                Complete all 29 lessons across 6 modules and pass the Comprehensive Final Exam with 80%+ to earn your verified PyLabs certificate.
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
