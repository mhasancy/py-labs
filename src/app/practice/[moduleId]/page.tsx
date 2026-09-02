import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, BookOpen, Code2 } from "lucide-react";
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
  MODULES,
  practiceLabProgressId,
} from "@/content";
import { currentUser } from "@/lib/session";
import { progressSnapshot } from "@/lib/queries";
import { EMPTY_PROGRESS } from "@/lib/scoring";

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
  const progress = user ? await progressSnapshot(user.id) : EMPTY_PROGRESS;
  const moduleIndex = MODULES.findIndex((item) => item.id === courseModule.id);
  const previous = MODULES[moduleIndex - 1];
  const next = MODULES[moduleIndex + 1];
  const exerciseIds = exerciseIdsForModule(courseModule);
  const passed = exerciseIds.filter(
    (exerciseId) => progress.exercises[exerciseId]?.passed,
  ).length;

  const lessonItems: ExerciseCollectionItem[] = courseModule.lessons.flatMap(
    (lesson, index) =>
      lesson.exercise
        ? [
            {
              progressId: lesson.id,
              title: `Lesson ${index + 1}: ${lesson.title}`,
              exercise: lesson.exercise,
            },
          ]
        : [],
  );
  const lessonPassed = Object.fromEntries(
    lessonItems.map((item) => [
      item.progressId,
      Boolean(progress.exercises[item.progressId]?.passed),
    ]),
  );
  const labPassed = Object.fromEntries(
    (courseModule.practice?.labs ?? []).map((lab) => [
      lab.id,
      Boolean(progress.exercises[practiceLabProgressId(lab.id)]?.passed),
    ]),
  );

  return (
    <div className="mx-auto max-w-4xl space-y-8">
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

      <Card className="space-y-2 border-primary/25 bg-primary/5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="font-medium">Module coding progress</span>
          <span className="tabular-nums text-muted-fg">
            {user ? `${passed}/${exerciseIds.length} passed` : `${exerciseIds.length} exercises available`}
          </span>
        </div>
        <Progress
          value={user ? (passed / exerciseIds.length) * 100 : 0}
          label={`${courseModule.title} coding progress`}
        />
      </Card>

      <ExerciseCollection
        key={`lessons:${courseModule.id}`}
        title="Lesson coding drills"
        description="One focused editor exercise for every lesson in this module."
        items={lessonItems}
        signedIn={Boolean(user)}
        initialPassed={lessonPassed}
        sectionId="lesson-exercises"
      />

      <ModuleLabs
        key={`labs:${courseModule.id}`}
        moduleId={courseModule.id}
        labs={courseModule.practice?.labs ?? []}
        signedIn={Boolean(user)}
        initialPassed={labPassed}
        showPracticeLink={false}
      />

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
