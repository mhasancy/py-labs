import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Crumbs } from "@/components/crumbs";
import { BookOpen } from "lucide-react";
import { LessonLab } from "@/components/lab/lesson-lab";
import { LessonSwitch } from "@/components/lesson-switch";
import { ButtonLink, Progress } from "@/components/ui";
import { PageHero, PrevNext } from "@/components/run-it";
import { getLesson, LESSONS, loadLesson, moduleForLesson, type LessonMeta } from "@/content";
import { exerciseProgress } from "@/db/queries/analytics";
import { releasedCourse } from "@/lib/course-catalog";
import { labsHref, LABS_PATH, lessonLabHref, lessonPages, moduleLabHref } from "@/lib/course-url";
import { clientLabTask } from "@/lib/exercise-projection";
import { canonicalLessonId, lessonParams, pathForLessonLab, requireLesson } from "@/lib/routes";
import { EMPTY_PROGRESS } from "@/lib/scoring";
import { currentUser } from "@/lib/session";
import { NoteScope } from "@/components/note-scope";

/** A lesson Lab page exists only for a lesson with Lab tasks in a released course. */
function labLesson(lessonId: string): { lesson: LessonMeta; courseModule: NonNullable<ReturnType<typeof moduleForLesson>> } | undefined {
  const lesson = getLesson(lessonId);
  const courseModule = lesson?.labIndex ? moduleForLesson(lesson.id) : undefined;
  if (!lesson || !courseModule || !releasedCourse(courseModule.course)) return undefined;
  return { lesson, courseModule };
}

const LAB_LESSONS = () => LESSONS.filter((lesson) => labLesson(lesson.id));

export function generateStaticParams() {
  return lessonParams((lesson, _module, course) => Boolean(lesson.labIndex) && course.released);
}

type Params = Promise<{ course: string; module: string; lesson: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { lesson: segment } = await params;
  const found = labLesson(canonicalLessonId(segment));
  if (!found) return { title: "Lab not found" };
  return {
    title: `${found.lesson.title} Lab`,
    description: `Write, fix, predict and trace Python for the ${found.lesson.title} lesson in the PyLabs Lab.`,
  };
}

export default async function LessonLabPage({ params }: { params: Params }) {
  const segments = await params;
  const { course } = requireLesson(segments.course, segments.module, segments.lesson, lessonLabHref);
  const found = labLesson(canonicalLessonId(segments.lesson));
  if (!found) notFound();
  const { lesson, courseModule } = found;
  const pages = lessonPages(course.id, courseModule.id, lesson.id);

  const user = await currentUser();
  // The Lab shows practice state only: 2 reads instead of the 6-read snapshot.
  const [exercises, body] = await Promise.all([
    user ? exerciseProgress(user.id) : EMPTY_PROGRESS.exercises,
    loadLesson(lesson.id),
  ]);
  const tasks = (body?.labTasks ?? []).map((task) => clientLabTask(lesson.id, task));
  const ids = tasks.map((task) => task.progressId);
  const passed = ids.filter((id) => exercises[id]?.passed).length;
  const here = pages.lab;

  // Neighbouring lesson Labs in the same course.
  const siblings = LAB_LESSONS().filter((item) => moduleForLesson(item.id)?.course === courseModule.course);
  const position = siblings.findIndex((item) => item.id === lesson.id);
  const previous = siblings[position - 1];
  const next = siblings[position + 1];

  return (
    <div className="page-stack">
      <NoteScope noteKey={lesson.id} label={lesson.title} />
      <PageHero
        className="head-low"
        id="lesson-lab-title"
        crumbs={
          <Crumbs
            items={[
              { label: "Labs", href: LABS_PATH },
              { label: course.name, href: labsHref(course.id) },
              { label: courseModule.title, href: moduleLabHref(course.id, courseModule.id) },
              { label: lesson.title },
            ]}
          />
        }
        title={`${lesson.title} Lab`}
        lede={`${tasks.length} tasks, easy to hard. Hints come one at a time and you can see each answer.`}
        actions={
          <ButtonLink href={pages.read} variant="outline" size="sm">
            <BookOpen aria-hidden="true" /> Open the lesson
          </ButtonLink>
        }
        panel={
          user ? (
            <div className="space-y-2" data-testid="lesson-lab-progress">
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-base">
                <span className="font-semibold">Lesson Lab progress</span>
                <span className="tabular-nums text-muted-foreground">{`${passed}/${tasks.length} done`}</span>
              </div>
              <Progress value={tasks.length ? (passed / tasks.length) * 100 : 0} label={`${lesson.title} Lab progress`} />
              <p className="text-base text-muted-foreground">Practice is saved; it earns no XP. Quizzes do.</p>
            </div>
          ) : undefined
        }
      />
      <LessonSwitch pages={pages} current="lab" title={lesson.title} />
      {user ? null : (
        <div className="stack-near field flex flex-wrap items-center justify-between gap-x-column gap-y-3 rounded-lg px-panel py-3" data-testid="lab-signin">
          <p className="text-base font-semibold">
            Sign in to use this Lab.{" "}
            <span className="font-normal">You can read every task below; running, checking and saving them needs a free ID.</span>
          </p>
          <div className="flex flex-wrap gap-2">
            <ButtonLink href={`/signin?next=${encodeURIComponent(here)}`} size="sm" variant="inverse">
              Sign in
            </ButtonLink>
            <ButtonLink href={`/signup?next=${encodeURIComponent(here)}`} size="sm" variant="inverse-outline">
              Create a free ID
            </ButtonLink>
          </div>
        </div>
      )}

      <LessonLab
        key={lesson.id}
        tasks={tasks}
        signedIn={Boolean(user)}
        initialPassed={Object.fromEntries(ids.map((id) => [id, Boolean(exercises[id]?.passed)]))}
        initialStatuses={Object.fromEntries(ids.flatMap((id) => (exercises[id]?.status ? [[id, exercises[id]!.status!]] : [])))}
      />

      <PrevNext
        label="Lesson Lab navigation"
        prev={{
          href: previous ? pathForLessonLab(previous.id) : labsHref(course.id),
          kicker: previous ? "Previous Lab" : "Back to",
          title: previous ? `${previous.title} Lab` : `${course.name} Labs`,
        }}
        next={{
          href: next ? pathForLessonLab(next.id) : moduleLabHref(course.id, courseModule.id),
          kicker: next ? "Next Lab" : "Module drills",
          title: next ? `${next.title} Lab` : `${courseModule.title} capstone`,
        }}
      />
    </div>
  );
}
