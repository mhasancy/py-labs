import type { Metadata } from "next";
import Link from "@/components/link";
import { Check } from "lucide-react";
import { ButtonLink, EmptyState } from "@/components/ui";
import { Pointer } from "@/components/run-it";
import { exerciseIdsForModule, MODULES, STATS, type LessonMeta } from "@/content";
import { courseCatalog } from "@/lib/course-catalog";
import { LAB_PATH, labModuleHref } from "@/lib/course-url";
import { isLabTaskKind, LAB_KIND_INFO, LAB_TASK_KINDS, labLessonHref, labTaskProgressId, type LabTaskKind } from "@/lib/lab-tasks";
import { currentUser } from "@/lib/session";
import { progressSnapshot } from "@/db/queries/analytics";
import { EMPTY_PROGRESS, type ProgressSnapshot } from "@/lib/scoring";

export const metadata: Metadata = {
  title: "Lab",
  description:
    "Write, complete, fix, predict, trace and refactor Python for every lesson, then combine it in each module's capstone. Hints, answers and automatic checks.",
};

/** A lesson's Lab tasks, optionally only one kind, with the learner's done count. Reads list metadata only. */
function lessonTasks(lesson: LessonMeta, kind: LabTaskKind | undefined, progress: ProgressSnapshot) {
  const tasks = (lesson.labIndex ?? []).filter((task) => !kind || task.kind === kind);
  const done = tasks.filter((task) => progress.exercises[labTaskProgressId(lesson.id, task.id)]?.passed).length;
  return { tasks, done };
}

export default async function LabPage({ searchParams }: { searchParams: Promise<{ kind?: string | string[] }> }) {
  const { kind: kindParam } = await searchParams;
  const kind = isLabTaskKind(kindParam) ? kindParam : undefined;
  const user = await currentUser();
  const progress = user ? await progressSnapshot(user.id) : EMPTY_PROGRESS;
  const courses = courseCatalog(progress).filter((summary) => summary.availability === "open" && summary.modules.length > 0);

  const allLessonTasks = MODULES.flatMap((courseModule) => courseModule.lessons.map((lesson) => lessonTasks(lesson, undefined, progress)));
  const capstoneIds = MODULES.flatMap(exerciseIdsForModule);
  const donePasses =
    allLessonTasks.reduce((sum, item) => sum + item.done, 0) + capstoneIds.filter((id) => progress.exercises[id]?.passed).length;
  const kindHref = (value?: LabTaskKind) => (value ? `${LAB_PATH}?kind=${value}` : LAB_PATH);

  const total = STATS.labTasks + capstoneIds.length;

  return (
    <div className="space-y-6">
      <section aria-labelledby="lab-title" className="page-head grid gap-x-16 gap-y-5 border-b border-border pb-6 lg:grid-cols-12 lg:items-end">
        <div className="space-y-2 lg:col-span-8">
          <h1 id="lab-title" className="text-page">
            Learn Python by writing Python
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-muted-foreground">
            Every lesson has its own Lab, from writing code to tracing it by hand, and every module ends in drills and a capstone.
            Hints come one at a time and you can see each answer. Lab work is saved as practice and earns no XP.
          </p>
        </div>
        <dl className="lg:col-span-4" aria-label="Lab statistics">
          {[
            { label: "Lesson Lab tasks", value: STATS.labTasks },
            { label: "Drills and capstone tasks", value: STATS.exercises },
            { label: user ? "You have done" : "Your progress", value: user ? `${donePasses}/${total}` : "Sign in" },
          ].map((row) => (
            <div key={row.label} className="flex items-baseline justify-between gap-4 border-t border-border-subtle py-1.5 text-base first:border-t-0">
              <dt className="text-muted-foreground">{row.label}</dt>
              <dd className="font-bold tabular-nums">{row.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      {!user ? (
        <section
          aria-labelledby="lab-sign-in"
          className="field flex flex-col gap-3 rounded-lg px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div>
            <h2 id="lab-sign-in" className="text-base font-bold">
              Sign in to use the Lab
            </h2>
            <p className="max-w-3xl text-base">
              Lab tasks need a free ID, which keeps your progress on every device. Lessons, worked examples and the playground stay
              open without one.
            </p>
          </div>
          <ButtonLink href={`/signup?next=${LAB_PATH}`} variant="inverse" className="sm:shrink-0">
            <Pointer /> Create a free ID
          </ButtonLink>
        </section>
      ) : null}

      <div>
        <nav aria-label="Filter by task type" data-testid="lab-kind-filter">
          <ul className="tabs">
            {[undefined, ...LAB_TASK_KINDS].map((value) => (
              <li key={value ?? "all"}>
                <Link href={kindHref(value)} aria-current={value === kind ? "page" : undefined} className="tab">
                  {value ? LAB_KIND_INFO[value].label : "All tasks"}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        {kind ? <p className="pt-3 text-base text-muted-foreground">{LAB_KIND_INFO[kind].instruction}</p> : null}
      </div>

      {courses.length === 0 ? (
        <EmptyState title="No Lab modules yet" body="Lab tasks appear here as course modules are added." />
      ) : (
        courses.map(({ course, modules }, courseIndex) => {
          const shown = modules
            .map((courseModule) => ({
              courseModule,
              lessons: courseModule.lessons.flatMap((lesson) => {
                const tasks = lessonTasks(lesson, kind, progress);
                return tasks.tasks.length ? [{ lesson, ...tasks }] : [];
              }),
            }))
            .filter((item) => !kind || item.lessons.length > 0);
          if (shown.length === 0) return null;
          return (
            <section key={course.id} aria-labelledby={`lab-course-${course.id}`} data-course-tone={courseIndex + 1}>
              <h2 id={`lab-course-${course.id}`} className="border-t-4 border-(--mm-ink) pt-4 text-title">
                {course.name}
              </h2>
              <ol>
                {shown.map(({ courseModule, lessons }, index) => {
                  const capstone = exerciseIdsForModule(courseModule);
                  const capstonePassed = capstone.filter((id) => progress.exercises[id]?.passed).length;
                  const moduleTotal = lessons.reduce((sum, item) => sum + item.tasks.length, 0);
                  const moduleDone = lessons.reduce((sum, item) => sum + item.done, 0);
                  return (
                    <li key={courseModule.id}>
                      <article
                        className="grid gap-x-16 gap-y-4 border-t border-border py-6 first:border-t-0 lg:grid-cols-12"
                        data-testid={`lab-module-${courseModule.id}`}
                        aria-labelledby={`lab-module-${courseModule.id}-title`}
                      >
                        <header className="space-y-2 lg:col-span-4">
                          <h3 id={`lab-module-${courseModule.id}-title`} className="text-lg font-bold tracking-tight">
                            <span className="sr-only">Module {index + 1}: </span>
                            {courseModule.title}
                          </h3>
                          <p className="text-base leading-relaxed text-muted-foreground">{courseModule.blurb}</p>
                          <p className="text-sm tabular-nums text-muted-foreground">
                            {user ? `${moduleDone}/${moduleTotal} passed` : `${moduleTotal} ${moduleTotal === 1 ? "task" : "tasks"}`},{" "}
                            {user ? `capstone ${capstonePassed}/${capstone.length}` : `capstone of ${capstone.length} tasks`}
                          </p>
                          <ButtonLink
                            href={labModuleHref(courseModule.id)}
                            variant="outline"
                            size="sm"
                            data-testid={`button-lab-${courseModule.id}`}
                          >
                            Drills and capstone<span className="sr-only">: {courseModule.title}</span>
                          </ButtonLink>
                        </header>
                        {lessons.length ? (
                          <ul className="grid content-start gap-x-10 border-b border-border-subtle md:grid-cols-2 lg:col-span-8" aria-label={`${courseModule.title} lesson Labs`}>
                            {lessons.map(({ lesson, tasks, done }) => {
                              const all = user && done === tasks.length;
                              return (
                                <li key={lesson.id} className="line border-t border-border-subtle">
                                  <Link href={labLessonHref(lesson.id)} className="line-hit flex min-h-12 items-center gap-3 py-2">
                                    <span className="min-w-0 flex-1 text-base leading-snug font-medium">
                                      {lesson.title}
                                      {all ? <Check size={17} className="ml-2 inline text-success-text" aria-label="All done" /> : null}
                                    </span>
                                    <span className="hidden shrink-0 gap-0.5 sm:flex" aria-hidden="true">
                                      {tasks.map((task) => (
                                        <span
                                          key={task.id}
                                          className={
                                            progress.exercises[labTaskProgressId(lesson.id, task.id)]?.passed
                                              ? "h-4 w-2 rounded-[1px] bg-(--mm-ink)"
                                              : "h-4 w-2 rounded-[1px] bg-border"
                                          }
                                        />
                                      ))}
                                    </span>
                                    <span className="min-w-14 shrink-0 text-right text-sm tabular-nums text-muted-foreground">
                                      {user ? `${done}/${tasks.length}` : `${tasks.length} ${tasks.length === 1 ? "task" : "tasks"}`}
                                    </span>
                                  </Link>
                                </li>
                              );
                            })}
                          </ul>
                        ) : (
                          <p className="text-base text-muted-foreground lg:col-span-8">No lesson Labs in this module yet.</p>
                        )}
                      </article>
                    </li>
                  );
                })}
              </ol>
            </section>
          );
        })
      )}
    </div>
  );
}
