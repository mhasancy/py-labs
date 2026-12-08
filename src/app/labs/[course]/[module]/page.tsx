import type { Metadata } from "next";
import Link from "@/components/link";
import { Crumbs } from "@/components/crumbs";
import { ExerciseCollection, ModuleLabs, type ExerciseCollectionItem } from "@/components/module-labs";
import { FurtherReading } from "@/components/practice";
import { BookOpen, Check } from "lucide-react";
import { ButtonLink, Progress } from "@/components/ui";
import { PageHero, PrevNext } from "@/components/run-it";
import { exerciseIdsForModule, getModule, loadLesson, MODULES, practiceLabProgressId } from "@/content";
import { labTaskProgressId } from "@/lib/lab-tasks";
import { currentUser } from "@/lib/session";
import { labsHref, LABS_PATH, lessonLabHref, moduleHref, moduleLabHref } from "@/lib/course-url";
import { moduleParams, requireModule } from "@/lib/routes";
import { exerciseProgress } from "@/db/queries/analytics";
import { EMPTY_PROGRESS } from "@/lib/scoring";
import { clientExercise, clientLab } from "@/lib/exercise-projection";
import { SignInPrompt } from "@/components/sign-in-prompt";
import { NoteScope } from "@/components/note-scope";
import { moduleNoteKey } from "@/lib/note-context";

export function generateStaticParams() {
  return moduleParams();
}

type Params = Promise<{ course: string; module: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { module: moduleId } = await params;
  const courseModule = getModule(moduleId);
  if (!courseModule) return { title: "Lab not found" };
  return {
    title: `${courseModule.title} Lab`,
    description: `Write and check every ${courseModule.title} Lab task in PyLabs.`,
  };
}

/**
 * A module's Lab: a row for each lesson's own Lab, the lesson drills, then the
 * module's capstone tasks. Every Lab task of a module is here and nowhere on
 * the module's reading page (owner decision 2026-12-07).
 */
export default async function ModuleLabPage({ params }: { params: Params }) {
  const segments = await params;
  const { course, courseModule } = requireModule(segments.course, segments.module, moduleLabHref);

  const user = await currentUser();
  // The Lab shows practice state only: 2 reads instead of the 6-read snapshot.
  const exercises = user ? await exerciseProgress(user.id) : EMPTY_PROGRESS.exercises;
  const moduleIndex = MODULES.findIndex((item) => item.id === courseModule.id);
  const previous = MODULES[moduleIndex - 1];
  const next = MODULES[moduleIndex + 1];
  const taskIds = exerciseIdsForModule(courseModule);
  const passed = taskIds.filter((id) => exercises[id]?.passed).length;
  const here = moduleLabHref(course.id, courseModule.id);
  const lessonLabs = courseModule.lessons.map((lesson) => {
    const tasks = lesson.labIndex ?? [];
    return {
      lesson,
      href: lessonLabHref(course.id, courseModule.id, lesson.id),
      total: tasks.length,
      done: tasks.filter((task) => exercises[labTaskProgressId(lesson.id, task.id)]?.passed).length,
    };
  });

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
    lessonItems.map((item) => [item.progressId, Boolean(exercises[item.progressId]?.passed)]),
  );
  const labPassed = Object.fromEntries(
    (courseModule.practice?.labs ?? []).map((lab) => [
      practiceLabProgressId(lab.id),
      Boolean(exercises[practiceLabProgressId(lab.id)]?.passed),
    ]),
  );

  return (
    <div className="page-stack">
      <NoteScope noteKey={moduleNoteKey(courseModule.id)} label={courseModule.title} />
      <PageHero
        id="module-lab-title"
        className="head-low"
        crumbs={
          <Crumbs
            items={[
              { label: "Labs", href: LABS_PATH },
              { label: course.name, href: labsHref(course.id) },
              { label: courseModule.title },
            ]}
          />
        }
        title={`${courseModule.title} Lab`}
        lede="Start with the lesson drills, then combine the ideas in the capstone tasks. Every task has automatic checks, hints one at a time, reset and a solution."
        actions={
          <ButtonLink href={moduleHref(course.id, courseModule.id)} variant="outline" size="sm">
            <BookOpen aria-hidden="true" /> Open the module lessons
          </ButtonLink>
        }
        panel={
          <div className="space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-base">
              <span className="font-semibold">{user ? "Module Lab progress" : "In this Lab"}</span>
              <span className="tabular-nums text-muted-foreground">
                {user ? `${passed}/${taskIds.length} passed` : `${taskIds.length} tasks`}
              </span>
            </div>
            {user ? <Progress value={taskIds.length ? (passed / taskIds.length) * 100 : 0} label={`${courseModule.title} Lab progress`} /> : null}
          </div>
        }
      />

      <section aria-labelledby="lesson-labs-title">
        <h2 id="lesson-labs-title" className="text-title">
          Lesson Labs
        </h2>
        <p className="measure text-base text-muted-foreground">One Lab for each lesson of this module, from writing code to tracing it by hand.</p>
        <ol className="lines mt-3" aria-label={`Lesson Labs in ${courseModule.title}`}>
          {lessonLabs.map(({ lesson, href, total, done }) => {
            const finished = Boolean(user) && total > 0 && done === total;
            return (
              <li key={lesson.id} className="line" data-state={finished ? "done" : undefined}>
                <Link href={href} className="line-hit flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3 pr-3 pl-3" data-testid={`link-lesson-lab-${lesson.id}`}>
                  <span className="text-item">
                    {lesson.title}
                    {finished ? <span className="sr-only">, all tasks passed</span> : null}
                  </span>
                  <span className="flex items-center gap-2 text-sm tabular-nums text-muted-foreground">
                    {user ? `${done}/${total} passed` : `${total} ${total === 1 ? "task" : "tasks"}`}
                    {finished ? <Check size={17} className="text-success-text" aria-hidden="true" /> : null}
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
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
            labs={(courseModule.practice?.labs ?? []).map(clientLab)}
            signedIn={Boolean(user)}
            signInNext={here}
            initialPassed={labPassed}
          />
        </>
      )}

      <FurtherReading references={courseModule.practice?.references ?? []} />

      <PrevNext
        label="Lab module navigation"
        prev={{
          href: previous ? moduleLabHref(previous.course, previous.id) : labsHref(course.id),
          kicker: previous ? "Previous module Lab" : "Back to",
          title: previous ? previous.title : `${course.name} Labs`,
        }}
        next={{
          href: next ? moduleLabHref(next.course, next.id) : labsHref(course.id),
          kicker: next ? "Next module Lab" : "Back to",
          title: next ? next.title : `${course.name} Labs`,
        }}
      />
    </div>
  );
}
