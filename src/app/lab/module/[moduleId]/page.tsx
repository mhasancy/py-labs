import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BookOpen } from "lucide-react";
import { Crumbs } from "@/components/crumbs";
import { ExerciseCollection, ModuleLabs, type ExerciseCollectionItem } from "@/components/module-labs";
import { FurtherReading } from "@/components/practice";
import { ButtonLink, Progress } from "@/components/ui";
import { PrevNext } from "@/components/run-it";
import { exerciseIdsForModule, getModule, loadLesson, MODULES, practiceLabProgressId } from "@/content";
import { currentUser } from "@/lib/session";
import { LAB_PATH, labModuleHref } from "@/lib/course-url";
import { progressSnapshot } from "@/db/queries/analytics";
import { EMPTY_PROGRESS } from "@/lib/scoring";
import { clientExercise, clientLab } from "@/lib/exercise-projection";
import { SignInPrompt } from "@/components/sign-in-prompt";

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
    <div className="space-y-12">
      <section aria-labelledby="module-lab-title" className="grid gap-x-16 gap-y-6 border-b border-border pb-8 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-8">
          <Crumbs items={[{ label: "Lab", href: LAB_PATH }, { label: courseModule.title }]} />
          <h1 id="module-lab-title" className="text-headline">
            {`${courseModule.title} Lab`}
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted-foreground">
            Start with the lesson drills, then combine the ideas in the capstone tasks. Every task has automatic checks, hints one at a time, reset and a solution.
          </p>
          <ButtonLink href={`/module/${courseModule.id}`} variant="outline" size="sm" className="mt-4">
            <BookOpen aria-hidden="true" /> Open the module lessons
          </ButtonLink>
        </div>
        <div className="space-y-2 lg:col-span-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2 text-base">
            <span className="font-semibold">Module Lab progress</span>
            <span className="tabular-nums text-muted-foreground">
              {user ? `${passed}/${taskIds.length} passed` : `${taskIds.length} tasks`}
            </span>
          </div>
          <Progress value={user && taskIds.length ? (passed / taskIds.length) * 100 : 0} label={`${courseModule.title} Lab progress`} />
        </div>
      </section>

      {!user ? (
        <SignInPrompt
          title="Sign in to use this Lab"
          body={<>Sign in to write and check the <strong className="text-foreground">{courseModule.title}</strong> drills and capstone tasks. The Lab saves your passes as practice; it does not award XP.</>}
          next={here}
          testId="lab-signin"
        />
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

      <PrevNext
        label="Lab module navigation"
        prev={{
          href: previous ? labModuleHref(previous.id) : LAB_PATH,
          kicker: previous ? "Previous module Lab" : "Back to",
          title: previous ? previous.title : "All Labs",
        }}
        next={{
          href: next ? labModuleHref(next.id) : LAB_PATH,
          kicker: next ? "Next module Lab" : "Back to",
          title: next ? next.title : "All Labs",
        }}
      />
    </div>
  );
}
