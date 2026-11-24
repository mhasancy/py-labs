import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, BookOpen, FlaskConical, Lock } from "lucide-react";
import { Crumbs } from "@/components/crumbs";
import { ExerciseCollection, ModuleLabs, type ExerciseCollectionItem } from "@/components/module-labs";
import { FurtherReading } from "@/components/practice";
import { ButtonLink, Card, PageHeader, Progress } from "@/components/ui";
import { exerciseIdsForModule, getModule, loadLesson, MODULES, practiceLabProgressId } from "@/content";
import { currentUser } from "@/lib/session";
import { lessonHref } from "@/lib/lesson-url";
import { LAB_PATH, labModuleHref } from "@/lib/course-url";
import { progressSnapshot } from "@/db/queries/analytics";
import { EMPTY_PROGRESS } from "@/lib/scoring";
import { clientExercise, clientLab } from "@/lib/exercise-projection";
import { modulePracticeLock } from "@/lib/practice-lock";

export function generateStaticParams() {
  return MODULES.map((courseModule) => ({ moduleId: courseModule.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ moduleId: string }> }): Promise<Metadata> {
  const { moduleId } = await params;
  const courseModule = getModule(moduleId);
  if (!courseModule) return { title: "Lab not found" };
  return {
    title: `${courseModule.title} Lab`,
    description: `Write and check every ${courseModule.title} Lab task in PyLabs.`,
  };
}

export default async function ModuleLabPage({ params }: { params: Promise<{ moduleId: string }> }) {
  const { moduleId } = await params;
  const courseModule = getModule(moduleId);
  if (!courseModule) notFound();

  const user = await currentUser();
  const progress = user ? await progressSnapshot(user.id) : EMPTY_PROGRESS;
  const moduleIndex = MODULES.findIndex((item) => item.id === courseModule.id);
  const previous = MODULES[moduleIndex - 1];
  const next = MODULES[moduleIndex + 1];
  const taskIds = exerciseIdsForModule(courseModule);
  const passed = taskIds.filter((id) => progress.exercises[id]?.passed).length;
  const here = labModuleHref(courseModule.id);

  const { incompleteLessons, incompleteQuizzes, locked } = modulePracticeLock(courseModule, progress);
  const isLabLocked = Boolean(user) && locked;

  // Only lessons that have an exercise load their body.
  const lessonItems: ExerciseCollectionItem[] = (
    await Promise.all(
      courseModule.lessons.map(async (meta, index) => {
        const lesson = meta.hasExercise ? await loadLesson(meta.id) : undefined;
        return lesson?.exercise
          ? [{ progressId: lesson.id, title: `Lesson ${index + 1}: ${lesson.title}`, exercise: clientExercise(lesson.id, lesson.exercise) }]
          : [];
      }),
    )
  ).flat();
  const lessonPassed = Object.fromEntries(
    lessonItems.map((item) => [item.progressId, Boolean(progress.exercises[item.progressId]?.passed)]),
  );
  const labPassed = Object.fromEntries(
    (courseModule.practice?.labs ?? []).map((lab) => [
      practiceLabProgressId(lab.id),
      Boolean(progress.exercises[practiceLabProgressId(lab.id)]?.passed),
    ]),
  );

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <Crumbs items={[{ label: "Lab", href: LAB_PATH }, { label: courseModule.title }]} />
      <PageHeader
        eyebrow={`Lab, module ${moduleIndex + 1}`}
        title={`${courseModule.title} Lab`}
        lead="Start with the lesson drills, then combine the ideas in the capstone tasks. Every task has automatic checks, hints one at a time, reset and a solution."
        actions={
          <ButtonLink href={`/module/${courseModule.id}`} variant="outline">
            <BookOpen size={16} /> Open the module lessons
          </ButtonLink>
        }
      />

      <Card className="space-y-2 border-primary-border bg-primary-subtle">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="font-medium">Module Lab progress</span>
          <span className="tabular-nums text-muted-foreground">
            {user ? `${passed}/${taskIds.length} passed` : `${taskIds.length} tasks`}
          </span>
        </div>
        <Progress value={user && taskIds.length ? (passed / taskIds.length) * 100 : 0} label={`${courseModule.title} Lab progress`} />
      </Card>

      {!user ? (
        <Card className="space-y-4 border-warning-border bg-warning-subtle p-6 text-center sm:p-8" data-testid="lab-locked">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-warning-subtle text-warning-text">
            <Lock className="h-7 w-7" aria-hidden="true" />
          </div>
          <div className="mx-auto max-w-lg space-y-1.5">
            <h2 className="text-xl font-semibold text-foreground">Sign in to use this Lab</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Sign in to write and check the <strong className="text-foreground">{courseModule.title}</strong> drills and capstone tasks. The Lab saves your passes as practice; it does not award XP.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <ButtonLink href={`/signin?next=${encodeURIComponent(here)}`} variant="primary">
              Sign in
            </ButtonLink>
            <ButtonLink href={`/signup?next=${encodeURIComponent(here)}`} variant="outline">
              Create a free ID
            </ButtonLink>
          </div>
        </Card>
      ) : isLabLocked ? (
        <Card className="space-y-4 border-warning-border bg-warning-subtle p-6 text-center sm:p-8" data-testid="lab-locked">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-warning-subtle text-warning-text">
            <Lock className="h-7 w-7" aria-hidden="true" />
          </div>
          <div className="mx-auto max-w-lg space-y-1.5">
            <h2 className="text-xl font-semibold text-foreground">This Lab is locked</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              The <strong className="text-foreground">{courseModule.title}</strong> Lab opens once every lesson in the module is complete and every lesson quiz has a marked attempt ({courseModule.lessons.length - incompleteLessons.length}/{courseModule.lessons.length} lessons complete, {courseModule.lessons.length - incompleteQuizzes.length}/{courseModule.lessons.length} quizzes taken).
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            {incompleteLessons.length > 0 ? (
              <ButtonLink href={lessonHref(incompleteLessons[0].id)}>Next lesson: {incompleteLessons[0].title}</ButtonLink>
            ) : incompleteQuizzes.length > 0 ? (
              <ButtonLink href={`/quiz/${incompleteQuizzes[0].id}`}>Next quiz: {incompleteQuizzes[0].title}</ButtonLink>
            ) : null}
            <ButtonLink href={`/module/${courseModule.id}`} variant="outline">
              Open the module
            </ButtonLink>
          </div>
        </Card>
      ) : (
        <>
          <ExerciseCollection
            key={`lessons:${courseModule.id}`}
            title="Lesson drills"
            description="One focused editor task for every lesson in this module."
            items={lessonItems}
            signedIn={Boolean(user)}
            initialPassed={lessonPassed}
            sectionId="lesson-exercises"
          />
          <ModuleLabs
            key={`labs:${courseModule.id}`}
            moduleId={courseModule.id}
            labs={(courseModule.practice?.labs ?? []).map(clientLab)}
            signedIn={Boolean(user)}
            initialPassed={labPassed}
            showPracticeLink={false}
          />
        </>
      )}

      <FurtherReading references={courseModule.practice?.references ?? []} />

      <nav className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5" aria-label="Lab module navigation">
        {previous ? (
          <ButtonLink href={labModuleHref(previous.id)} variant="outline">
            <ArrowLeft size={16} /> {previous.title}
          </ButtonLink>
        ) : (
          <ButtonLink href={LAB_PATH} variant="outline">
            <ArrowLeft size={16} /> All Labs
          </ButtonLink>
        )}
        {next ? (
          <ButtonLink href={labModuleHref(next.id)} variant="outline">
            {next.title} <ArrowRight size={16} />
          </ButtonLink>
        ) : (
          <ButtonLink href={LAB_PATH} variant="outline">
            All Labs <FlaskConical size={16} />
          </ButtonLink>
        )}
      </nav>
    </div>
  );
}
