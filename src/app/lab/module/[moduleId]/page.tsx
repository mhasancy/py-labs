import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, BookOpen, FlaskConical } from "lucide-react";
import { Crumbs } from "@/components/crumbs";
import { ExerciseCollection, ModuleLabs, type ExerciseCollectionItem } from "@/components/module-labs";
import { FurtherReading } from "@/components/practice";
import Link from "next/link";
import { ButtonLink, Progress } from "@/components/ui";
import { Eyebrow } from "@/components/run-it";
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
    <div className="mx-auto max-w-6xl space-y-10">
      <Crumbs items={[{ label: "Lab", href: LAB_PATH }, { label: courseModule.title }]} />

      <section aria-labelledby="module-lab-title" className="studio-header grid gap-8 rounded-xl border border-border bg-card p-6 sm:p-8 lg:grid-cols-12 lg:items-center lg:gap-12">
        <div className="space-y-4 lg:col-span-8">
          <Eyebrow>Lab, module {moduleIndex + 1}</Eyebrow>
          <h1 id="module-lab-title" className="text-3xl font-bold leading-snug tracking-tight sm:text-4xl">
            {`${courseModule.title} Lab`}
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-muted-foreground">
            Start with the lesson drills, then combine the ideas in the capstone tasks. Every task has automatic checks, hints one at a time, reset and a solution.
          </p>
          <ButtonLink href={`/module/${courseModule.id}`} variant="outline" className="press rounded-full">
            <BookOpen size={16} aria-hidden="true" /> Open the module lessons
          </ButtonLink>
        </div>
        <div className="space-y-2 rounded-xl border border-border bg-popover p-4 lg:col-span-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="font-medium">Module Lab progress</span>
            <span className="font-mono tabular-nums text-muted-foreground">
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

      <nav className="grid gap-3 border-t border-border pt-6 sm:grid-cols-2" aria-label="Lab module navigation">
        <Link
          href={previous ? labModuleHref(previous.id) : LAB_PATH}
          className="flex items-center gap-3 rounded-xl border border-border p-4 transition-colors duration-(--motion-quick) ease-crisp hover:border-primary-border"
        >
          <ArrowLeft size={18} className="shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="min-w-0">
            <span className="block text-xs text-muted-foreground">{previous ? "Previous module Lab" : "Back to"}</span>
            <span className="block truncate font-medium">{previous ? previous.title : "All Labs"}</span>
          </span>
        </Link>
        <Link
          href={next ? labModuleHref(next.id) : LAB_PATH}
          className="flex items-center justify-end gap-3 rounded-xl border border-primary-border bg-primary-subtle p-4 text-right transition-colors duration-(--motion-quick) ease-crisp hover:border-primary"
        >
          <span className="min-w-0">
            <span className="block text-xs text-primary-text">{next ? "Next module Lab" : "Back to"}</span>
            <span className="block truncate font-medium">{next ? next.title : "All Labs"}</span>
          </span>
          {next ? (
            <ArrowRight size={18} className="shrink-0 text-primary-text" aria-hidden="true" />
          ) : (
            <FlaskConical size={18} className="shrink-0 text-primary-text" aria-hidden="true" />
          )}
        </Link>
      </nav>
    </div>
  );
}
