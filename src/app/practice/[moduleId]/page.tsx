import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, BookOpen, Code2, Lock } from "lucide-react";
import { Crumbs } from "@/components/crumbs";
import {
  ExerciseCollection,
  ModuleLabs,
  type ExerciseCollectionItem,
} from "@/components/module-labs";
import { FurtherReading } from "@/components/practice";
import { ButtonLink, Card, PageHeader, Progress } from "@/components/ui";
import {
  exerciseIdsForModule,
  getModule,
  loadLesson,
  MODULES,
  practiceLabProgressId,
} from "@/content";
import { currentUser } from "@/lib/session";
import { lessonHref } from "@/lib/lesson-url";
import { progressSnapshot } from "@/db/queries/analytics";
import { EMPTY_PROGRESS } from "@/lib/scoring";
import { clientExercise, clientLab } from "@/lib/exercise-projection";
import { modulePracticeLock } from "@/lib/practice-lock";
import { lessonTimerOffIds } from "@/db/queries/learning";

export function generateStaticParams() {
  return MODULES.map((courseModule) => ({ moduleId: courseModule.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ moduleId: string }>;
}): Promise<Metadata> {
  const { moduleId } = await params;
  const courseModule = getModule(moduleId);
  if (!courseModule) return { title: "Practice module not found" };
  return {
    title: `${courseModule.title} coding practice`,
    description: `Write and check every ${courseModule.title} coding exercise in PyLabs.`,
  };
}

export default async function PracticeModulePage({
  params,
}: {
  params: Promise<{ moduleId: string }>;
}) {
  const { moduleId } = await params;
  const courseModule = getModule(moduleId);
  if (!courseModule) notFound();

  const user = await currentUser();
  const [progress, timerOffIds] = user
    ? await Promise.all([progressSnapshot(user.id), lessonTimerOffIds(user.id)])
    : [EMPTY_PROGRESS, []];
  const moduleIndex = MODULES.findIndex((item) => item.id === courseModule.id);
  const previous = MODULES[moduleIndex - 1];
  const next = MODULES[moduleIndex + 1];
  const exerciseIds = exerciseIdsForModule(courseModule);
  const passed = exerciseIds.filter(
    (exerciseId) => progress.exercises[exerciseId]?.passed,
  ).length;

  const { incompleteLessons, incompleteQuizzes, locked } = modulePracticeLock(courseModule, progress, timerOffIds);
  const isPracticeLocked = Boolean(user) && locked;

  // Only lessons that have an exercise load their body.
  const lessonItems: ExerciseCollectionItem[] = (
    await Promise.all(
      courseModule.lessons.map(async (meta, index) => {
        const lesson = meta.hasExercise ? await loadLesson(meta.id) : undefined;
        return lesson?.exercise
          ? [
              {
                progressId: lesson.id,
                title: `Lesson ${index + 1}: ${lesson.title}`,
                exercise: clientExercise(lesson.id, lesson.exercise),
              },
            ]
          : [];
      }),
    )
  ).flat();
  const lessonPassed = Object.fromEntries(
    lessonItems.map((item) => [
      item.progressId,
      Boolean(progress.exercises[item.progressId]?.passed),
    ]),
  );
  const lessonXp = Object.fromEntries(
    lessonItems.map((item) => [
      item.progressId,
      progress.exercises[item.progressId]?.xpEarned ?? 0,
    ]),
  );
  const labPassed = Object.fromEntries(
    (courseModule.practice?.labs ?? []).map((lab) => [
      practiceLabProgressId(lab.id),
      Boolean(progress.exercises[practiceLabProgressId(lab.id)]?.passed),
    ]),
  );
  const labXp = Object.fromEntries(
    (courseModule.practice?.labs ?? []).map((lab) => [
      practiceLabProgressId(lab.id),
      progress.exercises[practiceLabProgressId(lab.id)]?.xpEarned ?? 0,
    ]),
  );

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <Crumbs
        items={[
          { label: "Practice", href: "/practice" },
          { label: courseModule.title },
        ]}
      />
      <PageHeader
        eyebrow={`Practice module ${moduleIndex + 1}`}
        title={`${courseModule.title}: coding practice`}
        lead="Start with the lesson drills, then combine the ideas in the module labs. Every task has automatic checks, progressive hints, reset and a solution."
        actions={
          <ButtonLink href={`/module/${courseModule.id}`} variant="outline">
            <BookOpen size={16} /> Open module lessons
          </ButtonLink>
        }
      />

      <Card className="space-y-2 border-primary-border bg-primary-subtle">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="font-medium">Module coding progress</span>
          <span className="tabular-nums text-muted-foreground">
            {user ? `${passed}/${exerciseIds.length} passed` : `${exerciseIds.length} exercises available`}
          </span>
        </div>
        <Progress
          value={user ? (passed / exerciseIds.length) * 100 : 0}
          label={`${courseModule.title} coding progress`}
        />
      </Card>

      {!user ? (
        <Card className="space-y-4 p-6 sm:p-8 text-center border-warning-border bg-warning-subtle" data-testid="practice-locked">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-warning-subtle text-warning-text">
            <Lock className="h-7 w-7" />
          </div>
          <div className="space-y-1.5 max-w-lg mx-auto">
            <h2 className="text-xl font-semibold text-foreground">Coding Practice Locked</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Sign in to unlock interactive Python coding drills and labs for <strong className="text-foreground">{courseModule.title}</strong>, run automated checks, and earn XP.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <ButtonLink href={`/signin?next=${encodeURIComponent(`/practice/${courseModule.id}`)}`} variant="primary">
              Sign in to practice
            </ButtonLink>
            <ButtonLink href={`/signup?next=${encodeURIComponent(`/practice/${courseModule.id}`)}`} variant="outline">
              Create free account
            </ButtonLink>
          </div>
        </Card>
      ) : isPracticeLocked ? (
        <Card className="space-y-4 p-6 sm:p-8 text-center border-warning-border bg-warning-subtle" data-testid="practice-locked">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-warning-subtle text-warning-text">
            <Lock className="h-7 w-7" />
          </div>
          <div className="space-y-1.5 max-w-lg mx-auto">
            <h2 className="text-xl font-semibold text-foreground">Module Practice Locked</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              To unlock coding practice for <strong className="text-foreground">{courseModule.title}</strong>, you must first complete all lessons (including required reading time) and pass all lesson quizzes in this module ({courseModule.lessons.length - incompleteLessons.length}/{courseModule.lessons.length} lessons complete, {courseModule.lessons.length - incompleteQuizzes.length}/{courseModule.lessons.length} quizzes complete).
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            {incompleteLessons.length > 0 ? (
              <ButtonLink href={lessonHref(incompleteLessons[0].id)}>
                Next lesson: {incompleteLessons[0].title}
              </ButtonLink>
            ) : incompleteQuizzes.length > 0 ? (
              <ButtonLink href={`/quiz/${incompleteQuizzes[0].id}`}>
                Next quiz: {incompleteQuizzes[0].title}
              </ButtonLink>
            ) : null}
            <ButtonLink href={`/module/${courseModule.id}`} variant="outline">
              View module curriculum
            </ButtonLink>
          </div>
        </Card>
      ) : (
        <>
          <ExerciseCollection
            key={`lessons:${courseModule.id}`}
            title="Lesson coding drills"
            description="One focused editor exercise for every lesson in this module."
            items={lessonItems}
            signedIn={Boolean(user)}
            initialPassed={lessonPassed}
            initialXp={lessonXp}
            sectionId="lesson-exercises"
          />

          <ModuleLabs
            key={`labs:${courseModule.id}`}
            moduleId={courseModule.id}
            labs={(courseModule.practice?.labs ?? []).map(clientLab)}
            signedIn={Boolean(user)}
            initialPassed={labPassed}
            initialXp={labXp}
            showPracticeLink={false}
          />
        </>
      )}

      <FurtherReading references={courseModule.practice?.references ?? []} />

      <nav
        className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5"
        aria-label="Practice module navigation"
      >
        {previous ? (
          <ButtonLink href={`/practice/${previous.id}`} variant="outline">
            <ArrowLeft size={16} /> {previous.title}
          </ButtonLink>
        ) : (
          <ButtonLink href="/practice" variant="outline">
            <ArrowLeft size={16} /> All practice
          </ButtonLink>
        )}
        {next ? (
          <ButtonLink href={`/practice/${next.id}`} variant="outline">
            {next.title} <ArrowRight size={16} />
          </ButtonLink>
        ) : (
          <ButtonLink href="/practice" variant="outline">
            All practice <Code2 size={16} />
          </ButtonLink>
        )}
      </nav>
    </div>
  );
}
