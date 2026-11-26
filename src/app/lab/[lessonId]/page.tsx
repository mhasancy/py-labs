import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, BookOpen, FlaskConical, Lock } from "lucide-react";
import { Crumbs } from "@/components/crumbs";
import { LessonLab } from "@/components/lab/lesson-lab";
import Link from "next/link";
import { ButtonLink, Progress } from "@/components/ui";
import { Eyebrow } from "@/components/run-it";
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
    <div className="mx-auto max-w-6xl space-y-10">
      <Crumbs items={[{ label: "Lab", href: LAB_PATH }, { label: courseModule.title, href: labModuleHref(courseModule.id) }, { label: lesson.title }]} />

      <section aria-labelledby="lesson-lab-title" className="grid gap-8 rounded-2xl border border-border bg-card p-6 sm:p-8 lg:grid-cols-12 lg:items-center lg:gap-12">
        <div className="space-y-4 lg:col-span-8">
          <Eyebrow>Lab, {courseModule.title}</Eyebrow>
          <h1 id="lesson-lab-title" className="text-3xl font-bold leading-snug tracking-tight sm:text-4xl">
            {`${lesson.title} Lab`}
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-muted-foreground">
            {`${tasks.length} tasks, easy to hard: ${kinds.map((kind) => LAB_KIND_INFO[kind].label).join(", ")}. Hints come one at a time and you can see each answer. Lab work is saved as practice and earns no XP.`}
          </p>
          <ButtonLink href={lessonHref(lesson.id)} variant="outline" className="press rounded-full">
            <BookOpen size={16} aria-hidden="true" /> Open the lesson
          </ButtonLink>
        </div>
        {user ? (
          <div className="space-y-2 rounded-xl border border-border bg-popover p-4 lg:col-span-4" data-testid="lesson-lab-progress">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="font-medium">Lesson Lab progress</span>
              <span className="font-mono tabular-nums text-muted-foreground">{`${passed}/${tasks.length} done`}</span>
            </div>
            <Progress value={tasks.length ? (passed / tasks.length) * 100 : 0} label={`${lesson.title} Lab progress`} />
            <p className="text-xs text-muted-foreground">Practice is saved; it earns no XP. Quizzes do.</p>
          </div>
        ) : (
          <div
            className="space-y-3 rounded-xl border border-primary-border bg-primary-subtle p-4 lg:col-span-4"
            data-testid="lab-locked"
          >
            <h2 className="flex items-center gap-2 font-semibold">
              <Lock size={16} className="text-primary-text" aria-hidden="true" /> Sign in to use this Lab
            </h2>
            <p className="text-sm text-foreground">
              You can read every task below. Running, checking and saving them needs a free ID.
            </p>
            <div className="flex flex-wrap gap-2">
              <ButtonLink href={`/signin?next=${encodeURIComponent(here)}`} size="sm" className="press rounded-full">
                Sign in
              </ButtonLink>
              <ButtonLink href={`/signup?next=${encodeURIComponent(here)}`} size="sm" variant="outline" className="press rounded-full">
                Create a free ID
              </ButtonLink>
            </div>
          </div>
        )}
      </section>

      {unlocked ? (
        <LessonLab
          key={lesson.id}
          tasks={tasks}
          signedIn={Boolean(user)}
          initialPassed={Object.fromEntries(ids.map((id) => [id, Boolean(progress.exercises[id]?.passed)]))}
          initialStatuses={Object.fromEntries(ids.flatMap((id) => (progress.exercises[id]?.status ? [[id, progress.exercises[id]!.status!]] : [])))}
        />
      ) : (
        <p className="rounded-xl border border-warning-border bg-warning-subtle p-5 text-sm" data-testid="lab-course-locked">
          {COURSE_LOCKED_MESSAGE}
        </p>
      )}

      <nav className="grid gap-3 border-t border-border pt-6 sm:grid-cols-2" aria-label="Lesson Lab navigation">
        <Link
          href={previous ? labLessonHref(previous.id) : LAB_PATH}
          className="flex items-center gap-3 rounded-xl border border-border p-4 transition-colors duration-(--motion-quick) ease-crisp hover:border-primary-border"
        >
          <ArrowLeft size={18} className="shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="min-w-0">
            <span className="block text-xs text-muted-foreground">{previous ? "Previous Lab" : "Back to"}</span>
            <span className="block truncate font-medium">{previous ? `${previous.title} Lab` : "All Labs"}</span>
          </span>
        </Link>
        <Link
          href={next ? labLessonHref(next.id) : labModuleHref(courseModule.id)}
          className="flex items-center justify-end gap-3 rounded-xl border border-primary-border bg-primary-subtle p-4 text-right transition-colors duration-(--motion-quick) ease-crisp hover:border-primary"
        >
          <span className="min-w-0">
            <span className="block text-xs text-primary-text">{next ? "Next Lab" : "Module drills"}</span>
            <span className="block truncate font-medium">{next ? `${next.title} Lab` : `${courseModule.title} capstone`}</span>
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
