import type { Metadata } from "next";
import Link from "@/components/link";
import { Crumbs } from "@/components/crumbs";
import { ExerciseCollection, type ExerciseCollectionItem } from "@/components/module-labs";
import { FurtherReading } from "@/components/practice";
import { BookOpen, Check } from "lucide-react";
import { ButtonLink, Progress } from "@/components/ui";
import { PageHero, PrevNext } from "@/components/run-it";
import { exerciseIdsForModule, getModule, loadLesson, MODULES, practiceLabProgressId } from "@/content";
import { labTaskProgressId } from "@/lib/lab-tasks";
import { currentUser } from "@/lib/session";
import { labsHref, LABS_PATH, lessonLabHref, moduleHref, moduleLabHref } from "@/lib/course-url";
import { moduleParams, requireModule } from "@/lib/routes";
import { seoDescription } from "@/lib/lesson-seo";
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
    title: `${courseModule.title}: Python practice exercises`,
    description: seoDescription(
      `Practise ${courseModule.title} in Python with hands-on coding tasks that check your code as you run it. ${courseModule.blurb}`,
    ),
  };
}

/**
 * A module's Lab: a row for each lesson's own Lab, then one "Module labs" list
 * holding a task per lesson and the labs that combine the module (owner
 * decision 2026-12-08). Every Lab task of a module is here and nowhere on the
 * module's reading page (owner decision 2026-12-07).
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

  // One list: a task for each lesson (only lessons with an exercise load their
  // body), then the module's labs that combine the lessons.
  const lessonItems: ExerciseCollectionItem[] = (
    await Promise.all(
      courseModule.lessons.map(async (meta) => {
        const lesson = meta.hasExercise ? await loadLesson(meta.id) : undefined;
        return lesson?.exercise
          ? [{ progressId: lesson.id, title: lesson.title, exercise: clientExercise(lesson.id, lesson.exercise) }]
          : [];
      }),
    )
  ).flat();
  const combinedItems: ExerciseCollectionItem[] = (courseModule.practice?.labs ?? []).map((lab) => ({
    progressId: practiceLabProgressId(lab.id),
    title: lab.title,
    exercise: clientLab(lab),
  }));
  const labItems = [...lessonItems, ...combinedItems].map((item, index) => ({
    ...item,
    title: `Lab ${index + 1}: ${item.title}`,
  }));
  const labPassed = Object.fromEntries(
    labItems.map((item) => [item.progressId, Boolean(exercises[item.progressId]?.passed)]),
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
        lede="Practise each lesson, then put the whole module together. Every lab has automatic checks, hints one at a time, reset and a solution."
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
                <Link href={href} className="line-hit col-span-full flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3 pr-3 pl-3" data-testid={`link-lesson-lab-${lesson.id}`}>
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
          body={<>Sign in to write and check the <strong className="text-foreground">{courseModule.title}</strong> module labs. The Lab saves your passes as practice; it does not award XP.</>}
          next={here}
          testId="lab-signin"
        />
      ) : (
        <ExerciseCollection
          key={`labs:${courseModule.id}`}
          title="Module Labs"
          description="Every task of this module in one place, one for each lesson and then labs that combine them. Write your answer, press Run checks and keep going until it passes."
          items={labItems}
          signedIn={Boolean(user)}
          initialPassed={labPassed}
          sectionId="coding-practice"
          icon="lab"
        />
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
