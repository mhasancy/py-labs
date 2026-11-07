import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BookOpen } from "lucide-react";
import { Crumbs } from "@/components/crumbs";
import { ExerciseCollection, type ExerciseCollectionItem } from "@/components/module-labs";
import { ButtonLink, EmptyState, PageHeader } from "@/components/ui";
import { labTaskProgressId, LESSONS, loadLesson, moduleForLesson } from "@/content";
import { progressSnapshot } from "@/db/queries/analytics";
import { clientLabTask } from "@/lib/exercise-projection";
import { lessonHref } from "@/lib/lesson-url";
import { EMPTY_PROGRESS } from "@/lib/scoring";
import { currentUser } from "@/lib/session";

export function generateStaticParams() {
  return LESSONS.filter((lesson) => lesson.labKinds.length).map((lesson) => ({ lessonId: lesson.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ lessonId: string }> }): Promise<Metadata> {
  const lesson = (await loadLesson((await params).lessonId));
  if (!lesson) return { title: "Lab not found" };
  return {
    title: `${lesson.title} Lab`,
    description: `Lab tasks for ${lesson.title}: write, fix, predict, trace and refactor real Python.`,
  };
}

export default async function LessonLabPage({ params }: { params: Promise<{ lessonId: string }> }) {
  const { lessonId } = await params;
  const lesson = await loadLesson(lessonId);
  if (!lesson) notFound();
  const courseModule = moduleForLesson(lessonId);

  const user = await currentUser();
  const progress = user ? await progressSnapshot(user.id) : EMPTY_PROGRESS;
  const items: ExerciseCollectionItem[] = (lesson.labTasks ?? []).map((task, index) => {
    const exercise = clientLabTask(task);
    return {
      progressId: labTaskProgressId(lesson.id, task.id),
      title: `${index + 1}. ${task.title}`,
      exercise,
      kind: task.kind,
      ...(exercise.trace ? { trace: exercise.trace } : {}),
    };
  });
  const passed = Object.fromEntries(items.map((item) => [item.progressId, Boolean(progress.exercises[item.progressId]?.passed)]));
  const statuses = Object.fromEntries(
    items.flatMap((item) => {
      const status = progress.exercises[item.progressId]?.status;
      return status ? [[item.progressId, status]] : [];
    }),
  );

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <Crumbs
        items={[
          { label: "Lab", href: "/lab" },
          ...(courseModule ? [{ label: courseModule.title, href: `/lab/module/${courseModule.id}` }] : []),
          { label: lesson.title },
        ]}
      />
      <PageHeader
        eyebrow="Lesson Lab"
        title={`${lesson.title}: Lab`}
        lead="Short tasks of different kinds, easy to hard. Run real Python, use hints one at a time, and keep every pass on your ID. Lab passes are practice and earn no XP."
        actions={
          <ButtonLink href={lessonHref(lesson.id)} variant="outline">
            <BookOpen size={16} /> Open the lesson
          </ButtonLink>
        }
      />
      {items.length ? (
        <ExerciseCollection
          title="Lab tasks"
          description="Each task is checked against its expected result."
          items={items}
          signedIn={Boolean(user)}
          initialPassed={passed}
          initialStatuses={statuses}
          sectionId="lab-tasks"
          icon="lab"
        />
      ) : (
        <EmptyState
          title="No Lab tasks for this lesson yet"
          body="This lesson has no tasks of its own. The module Lab combines its ideas."
        />
      )}
    </div>
  );
}
