import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, BookOpen, FlaskConical, Lock } from "lucide-react";
import { Crumbs } from "@/components/crumbs";
import { LessonLab } from "@/components/lab/lesson-lab";
import { ButtonLink, Card, PageHeader, Progress } from "@/components/ui";
import { getLesson, LESSONS, loadLesson, moduleForLesson, type LessonMeta } from "@/content";
import { courseUnlocked } from "@/db/queries/certificates";
import { progressSnapshot } from "@/db/queries/analytics";
import { releasedCourse } from "@/lib/course-catalog";
import { COURSE_LOCKED_MESSAGE } from "@/lib/courses";
import { LAB_PATH, labModuleHref } from "@/lib/course-url";
import { clientLabTask } from "@/lib/exercise-projection";
import { LAB_KIND_INFO, labLessonHref } from "@/lib/lab-tasks";
import { lessonHref } from "@/lib/lesson-url";
import { EMPTY_PROGRESS } from "@/lib/scoring";
import { currentUser } from "@/lib/session";

/** A lesson Lab page exists only for a lesson with Lab tasks in a released course. */
function labLesson(lessonId: string): { lesson: LessonMeta; courseModule: NonNullable<ReturnType<typeof moduleForLesson>> } | undefined {
  const lesson = getLesson(lessonId);
  const courseModule = lesson?.labIndex ? moduleForLesson(lesson.id) : undefined;
  if (!lesson || !courseModule || !releasedCourse(courseModule.course)) return undefined;
  return { lesson, courseModule };
}

const LAB_LESSONS = () => LESSONS.filter((lesson) => labLesson(lesson.id));

export const dynamicParams = false;

export function generateStaticParams() {
  return LAB_LESSONS().map((lesson) => ({ lessonId: lesson.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ lessonId: string }> }): Promise<Metadata> {
  const { lessonId } = await params;
  const found = labLesson(lessonId);
  if (!found) return { title: "Lab not found" };
  return {
    title: `${found.lesson.title} Lab`,
    description: `Write, fix, predict and trace Python for the ${found.lesson.title} lesson in the PyLabs Lab.`,
  };
}

export default async function LessonLabPage({ params }: { params: Promise<{ lessonId: string }> }) {
  const { lessonId } = await params;
  const found = labLesson(lessonId);
  if (!found) notFound();
  const { lesson, courseModule } = found;

  const user = await currentUser();
  const [progress, unlocked, body] = await Promise.all([
    user ? progressSnapshot(user.id) : EMPTY_PROGRESS,
    user ? courseUnlocked(user.id, courseModule.course) : true,
    loadLesson(lesson.id),
  ]);
  const tasks = (body?.labTasks ?? []).map((task) => clientLabTask(lesson.id, task));
  const ids = tasks.map((task) => task.progressId);
  const passed = ids.filter((id) => progress.exercises[id]?.passed).length;
  const kinds = [...new Set((lesson.labIndex ?? []).map((task) => task.kind))];
  const here = labLessonHref(lesson.id);

  // Neighbouring lesson Labs in the same course.
  const siblings = LAB_LESSONS().filter((item) => moduleForLesson(item.id)?.course === courseModule.course);
  const position = siblings.findIndex((item) => item.id === lesson.id);
  const previous = siblings[position - 1];
  const next = siblings[position + 1];

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <Crumbs items={[{ label: "Lab", href: LAB_PATH }, { label: courseModule.title, href: labModuleHref(courseModule.id) }, { label: lesson.title }]} />
      <PageHeader
        eyebrow={`Lab, ${courseModule.title}`}
        title={`${lesson.title} Lab`}
        lead={`${tasks.length} tasks, easy to hard: ${kinds.map((kind) => LAB_KIND_INFO[kind].label).join(", ")}. Hints come one at a time and you can see each answer. Lab work is saved as practice and earns no XP.`}
        actions={
          <ButtonLink href={lessonHref(lesson.id)} variant="outline">
            <BookOpen size={16} aria-hidden="true" /> Open the lesson
          </ButtonLink>
        }
      />

      {user ? (
        <Card className="space-y-2 border-primary-border bg-primary-subtle">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="font-medium">Lesson Lab progress</span>
            <span className="tabular-nums text-muted-foreground">{`${passed}/${tasks.length} done`}</span>
          </div>
          <Progress value={tasks.length ? (passed / tasks.length) * 100 : 0} label={`${lesson.title} Lab progress`} />
        </Card>
      ) : (
        <Card className="flex flex-col gap-3 border-primary-border bg-primary-subtle sm:flex-row sm:items-center sm:justify-between" data-testid="lab-locked">
          <div>
            <h2 className="flex items-center gap-2 font-semibold">
              <Lock size={16} aria-hidden="true" /> Sign in to use this Lab
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              You can read every task below. Running, checking and saving them needs a free ID.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 sm:shrink-0">
            <ButtonLink href={`/signin?next=${encodeURIComponent(here)}`}>Sign in</ButtonLink>
            <ButtonLink href={`/signup?next=${encodeURIComponent(here)}`} variant="outline">Create a free ID</ButtonLink>
          </div>
        </Card>
      )}

      {unlocked ? (
        <LessonLab
          key={lesson.id}
          tasks={tasks}
          signedIn={Boolean(user)}
          initialPassed={Object.fromEntries(ids.map((id) => [id, Boolean(progress.exercises[id]?.passed)]))}
          initialStatuses={Object.fromEntries(ids.flatMap((id) => (progress.exercises[id]?.status ? [[id, progress.exercises[id]!.status!]] : [])))}
        />
      ) : (
        <Card className="border-warning-border bg-warning-subtle text-sm" data-testid="lab-course-locked">
          {COURSE_LOCKED_MESSAGE}
        </Card>
      )}

      <nav className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5" aria-label="Lesson Lab navigation">
        {previous ? (
          <ButtonLink href={labLessonHref(previous.id)} variant="outline">
            <ArrowLeft size={16} aria-hidden="true" /> {previous.title} Lab
          </ButtonLink>
        ) : (
          <ButtonLink href={LAB_PATH} variant="outline">
            <ArrowLeft size={16} aria-hidden="true" /> All Labs
          </ButtonLink>
        )}
        {next ? (
          <ButtonLink href={labLessonHref(next.id)} variant="outline">
            {next.title} Lab <ArrowRight size={16} aria-hidden="true" />
          </ButtonLink>
        ) : (
          <ButtonLink href={labModuleHref(courseModule.id)} variant="outline">
            {courseModule.title} capstone <FlaskConical size={16} aria-hidden="true" />
          </ButtonLink>
        )}
      </nav>
    </div>
  );
}
