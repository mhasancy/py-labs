import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Code2,
  Clock3,
  FileText,
  GraduationCap,
  ListChecks,
  Lock,
} from "lucide-react";
import {
  Badge,
  ButtonLink,
  Card,
  PageHeader,
  Progress,
  Stat,
} from "@/components/ui";
import { ModuleLabs } from "@/components/module-labs";
import { FurtherReading } from "@/components/practice";
import {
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
import { lessonTimerOffIds } from "@/db/queries/learning";

export function generateStaticParams() {
  return MODULES.map((courseModule) => ({ id: courseModule.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const courseModule = getModule(id);
  if (!courseModule) return { title: "Module not found" };
  return { title: courseModule.title, description: courseModule.blurb };
}

export default async function ModulePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const courseModule = getModule(id);
  if (!courseModule) notFound();

  const user = await currentUser();
  const index = MODULES.findIndex((item) => item.id === courseModule.id);
  const [progress, timerOffIds] = user
    ? await Promise.all([progressSnapshot(user.id), lessonTimerOffIds(user.id)])
    : [EMPTY_PROGRESS, []];
  const completed = courseModule.lessons.filter(
    (lesson) => progress.lessons[lesson.id]?.completed,
  ).length;
  const questions = courseModule.lessons.reduce(
    (total, lesson) => total + lesson.quizCount,
    0,
  );
  const minutes = courseModule.lessons.reduce(
    (total, lesson) => total + lesson.minutes,
    0,
  );
  const sheet = getCheatSheet(courseModule.id);
  const examBest = progress.quizzes[`module:${courseModule.id}`];
  const prev = MODULES[index - 1];
  const next = MODULES[index + 1];
  const exerciseIds = exerciseIdsForModule(courseModule);
  const passedExercises = exerciseIds.filter(
    (exerciseId) => progress.exercises[exerciseId]?.passed,
  ).length;
  const practiceLock = modulePracticeLock(courseModule, progress, timerOffIds);
  const passedLabs = Object.fromEntries(
    (courseModule.practice?.labs ?? []).map((lab) => [
      lab.id,
      Boolean(progress.exercises[practiceLabProgressId(lab.id)]?.passed),
    ]),
  );
  const labXp = Object.fromEntries(
    (courseModule.practice?.labs ?? []).map((lab) => [
      lab.id,
      progress.exercises[practiceLabProgressId(lab.id)]?.xpEarned ?? 0,
    ]),
  );

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Crumbs
        items={[
          { label: "Course", href: "/course" },
          { label: courseModule.title },
        ]}
      />
      <PageHeader
        eyebrow={`Module ${index + 1}`}
        title={courseModule.title}
        lead={courseModule.blurb}
        actions={
          <>
            <ButtonLink
              href={`/practice/${courseModule.id}`}
              data-testid="button-practice"
            >
              <Code2 size={16} /> Coding practice
            </ButtonLink>
            <ButtonLink
              href={`/exam/module/${courseModule.id}`}
              variant="outline"
              data-testid="button-module-exam"
            >
              <GraduationCap size={16} /> Module exam
            </ButtonLink>
            {sheet ? (
              <ButtonLink
                href={`/cheatsheet/${courseModule.id}`}
                variant="outline"
              >
                <FileText size={16} /> Cheat sheet
              </ButtonLink>
            ) : null}
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Stat label="Lessons" value={courseModule.lessons.length} />
        <Stat label="Quiz questions" value={questions} />
        <Stat label="Reading time" value={`${minutes} min`} />
        <Stat
          label="Exam length"
          value={`${Math.min(MODULE_EXAM_SIZE, questions)} Q`}
        />
        <Stat
          label="Coding exercises"
          value={user ? `${passedExercises}/${exerciseIds.length}` : exerciseIds.length}
        />
      </div>

      {user ? (
        <Card className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="font-medium">Module progress</span>
            <span className="tabular-nums text-muted-foreground">
              {completed}/{courseModule.lessons.length} complete
            </span>
          </div>
          <Progress
            value={(completed / courseModule.lessons.length) * 100}
            label={`${courseModule.title} progress`}
          />
          {examBest ? (
            <p className="text-xs text-muted-foreground">
              Best module exam: {examBest.best}/{examBest.total}
            </p>
          ) : null}
        </Card>
      ) : null}

      <ol className="grid gap-3 sm:grid-cols-2">
        {courseModule.lessons.map((lesson, position) => {
          const lessonState = progress.lessons[lesson.id];
          const exercise = progress.exercises[lesson.id];
          const quiz = progress.quizzes[`lesson:${lesson.id}`];
          return (
            <li key={lesson.id}>
              <Link href={lessonHref(lesson.id)} className="block h-full">
                <Card className="flex h-full gap-3 transition-colors hover:border-primary-border hover:bg-primary-subtle">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-sm font-semibold text-muted-foreground">
                    {position + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{lesson.title}</span>
                      {lessonState?.completed ? (
                        <CheckCircle2
                          size={16}
                          className="text-success-text"
                          aria-label="Completed"
                        />
                      ) : null}
                      {exercise?.passed ? (
                        <Badge tone="good">
                          Exercise completed ({exercise.xpEarned ?? 10} XP)
                        </Badge>
                      ) : null}
                      {quiz ? (
                        <Badge tone="good">
                          Quiz completed ({quiz.best}/{quiz.total})
                        </Badge>
                      ) : null}
                    </span>
                    <span className="mt-1 block text-sm leading-relaxed text-muted-foreground">
                      {lesson.summary}
                    </span>
                    <span className="mt-2 flex flex-wrap gap-3 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Clock3 size={13} /> {lesson.minutes} min
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <ListChecks size={13} /> {lesson.quizCount} questions
                      </span>
                    </span>
                  </span>
                  <ArrowRight
                    size={17}
                    className="mt-1 shrink-0 text-muted-foreground"
                  />
                </Card>
              </Link>
            </li>
          );
        })}
      </ol>

      {courseModule.practice?.labs.length && user && practiceLock.locked ? (
        <Card id="coding-practice" className="space-y-3 border-warning-border bg-warning-subtle" data-testid="labs-locked">
          <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
            <Lock size={18} className="text-warning-text" aria-hidden="true" /> Coding practice locked
          </h2>
          <p className="text-sm text-muted-foreground">
            {LAB_LOCKED_MESSAGE} ({courseModule.lessons.length - practiceLock.incompleteLessons.length}/{courseModule.lessons.length} lessons complete, {courseModule.lessons.length - practiceLock.incompleteQuizzes.length}/{courseModule.lessons.length} quizzes complete)
          </p>
          <ButtonLink href={`/practice/${courseModule.id}`} variant="outline" size="sm">
            See what is left <ArrowRight size={15} />
          </ButtonLink>
        </Card>
      ) : courseModule.practice?.labs.length ? (
        <ModuleLabs
          key={courseModule.id}
          moduleId={courseModule.id}
          labs={courseModule.practice.labs.map(clientLab)}
          signedIn={Boolean(user)}
          initialPassed={passedLabs}
          initialXp={labXp}
        />
      ) : null}

      {courseModule.practice?.references?.length ? (
        <FurtherReading references={courseModule.practice.references} />
      ) : null}

      <nav
        className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5"
        aria-label="Module navigation"
      >
        {prev ? (
          <ButtonLink href={`/module/${prev.id}`} variant="outline">
            <ArrowLeft size={16} />{" "}
            <span className="max-w-52 truncate">{prev.title}</span>
          </ButtonLink>
        ) : (
          <span />
        )}
        {next ? (
          <ButtonLink href={`/module/${next.id}`} variant="outline">
            <span className="max-w-52 truncate">{next.title}</span>{" "}
            <ArrowRight size={16} />
          </ButtonLink>
        ) : (
          <ButtonLink href="/exam/final">Final exam</ButtonLink>
        )}
      </nav>
    </div>
  );
}
