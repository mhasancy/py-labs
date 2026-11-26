import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2, FlaskConical, Lock, Terminal } from "lucide-react";
import { Badge, ButtonLink, EmptyState, Progress } from "@/components/ui";
import { Eyebrow } from "@/components/run-it";
import { exerciseIdsForModule, MODULES, STATS, type LessonMeta } from "@/content";
import { courseCatalog } from "@/lib/course-catalog";
import { LAB_PATH, labModuleHref } from "@/lib/course-url";
import { isLabTaskKind, LAB_KIND_INFO, LAB_TASK_KINDS, labLessonHref, labTaskProgressId, type LabTaskKind } from "@/lib/lab-tasks";
import { modulePracticeLock } from "@/lib/practice-lock";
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
    <div className="mx-auto max-w-6xl space-y-12">
      <section aria-labelledby="lab-title" className="grid gap-8 rounded-2xl border border-border bg-card p-6 sm:p-8 lg:grid-cols-12 lg:items-center lg:gap-12 lg:p-10">
        <div className="space-y-5 lg:col-span-7">
          <Eyebrow>Lab</Eyebrow>
          <h1 id="lab-title" className="text-3xl font-bold leading-snug tracking-tight sm:text-4xl">
            Learn Python by writing Python
          </h1>
          <p className="max-w-xl text-base leading-relaxed text-muted-foreground">
            Every lesson has its own Lab, from writing code to tracing it by hand, and every module ends in drills and a
            capstone. Hints come one at a time and you can see each answer. Lab work is saved as practice and earns no XP.
          </p>
          <div className="flex flex-wrap gap-2.5">
            <ButtonLink href="/playground" size="lg" variant="outline" className="press rounded-full">
              <Terminal size={16} aria-hidden="true" /> Open the playground
            </ButtonLink>
          </div>
        </div>
        <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-border bg-border lg:col-span-5" aria-label="Lab statistics">
          <div className="bg-background p-4">
            <dt className="text-xs text-muted-foreground">Lesson Lab tasks</dt>
            <dd className="mt-1 font-mono text-2xl font-medium tabular-nums text-primary-text">{STATS.labTasks}</dd>
          </div>
          <div className="bg-background p-4">
            <dt className="text-xs text-muted-foreground">Drills and capstone tasks</dt>
            <dd className="mt-1 font-mono text-2xl font-medium tabular-nums text-primary-text">{STATS.exercises}</dd>
          </div>
          <div className="bg-background p-4">
            <dt className="text-xs text-muted-foreground">{user ? "You have done" : "Your progress"}</dt>
            <dd className="mt-1 font-mono text-2xl font-medium tabular-nums text-primary-text">
              {user ? `${donePasses}/${total}` : "Sign in"}
            </dd>
          </div>
        </dl>
      </section>

      {!user ? (
        <section
          aria-labelledby="lab-sign-in"
          className="flex flex-col gap-4 rounded-xl border border-primary-border bg-primary-subtle p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"
        >
          <div>
            <h2 id="lab-sign-in" className="flex items-center gap-2 font-semibold">
              <Lock size={16} className="text-primary-text" aria-hidden="true" /> Sign in to use the Lab
            </h2>
            <p className="mt-1 text-sm text-foreground">
              Lab tasks need a free ID, which keeps your progress on every device. Lessons, worked examples and the
              playground stay open without one.
            </p>
          </div>
          <ButtonLink href={`/signup?next=${LAB_PATH}`} className="press rounded-full sm:shrink-0">
            Create a free ID <ArrowRight size={16} aria-hidden="true" />
          </ButtonLink>
        </section>
      ) : null}

      <div className="space-y-3">
        <nav aria-label="Filter by task type" data-testid="lab-kind-filter" className="overflow-x-auto rounded-full border border-border bg-popover p-1 shadow-card">
          <ul className="flex w-max items-center gap-1">
            {[undefined, ...LAB_TASK_KINDS].map((value) => {
              const active = value === kind;
              return (
                <li key={value ?? "all"}>
                  <Link
                    href={kindHref(value)}
                    aria-current={active ? "page" : undefined}
                    className={
                      active
                        ? "press block whitespace-nowrap rounded-full bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground"
                        : "press block whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors duration-(--motion-quick) ease-crisp hover:bg-muted hover:text-foreground"
                    }
                  >
                    {value ? LAB_KIND_INFO[value].label : "All tasks"}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        {kind ? <p className="px-2 text-sm text-muted-foreground">{LAB_KIND_INFO[kind].instruction}</p> : null}
      </div>

      {courses.length === 0 ? (
        <EmptyState title="No Lab modules yet" body="Lab tasks appear here as course modules are added." />
      ) : (
        courses.map(({ course, modules }) => {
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
            <section key={course.id} aria-labelledby={`lab-course-${course.id}`} className="space-y-5">
              <h2 id={`lab-course-${course.id}`} className="text-2xl font-bold tracking-tight">
                {course.name}
              </h2>
              <ol className="grid gap-5 md:grid-cols-2">
                {shown.map(({ courseModule, lessons }, index) => {
                  const capstone = exerciseIdsForModule(courseModule);
                  const capstonePassed = capstone.filter((id) => progress.exercises[id]?.passed).length;
                  const locked = Boolean(user) && modulePracticeLock(courseModule, progress).locked;
                  const moduleTotal = lessons.reduce((sum, item) => sum + item.tasks.length, 0);
                  const moduleDone = lessons.reduce((sum, item) => sum + item.done, 0);
                  return (
                    <li key={courseModule.id}>
                      <article
                        className="flex h-full flex-col overflow-hidden rounded-xl border border-border bg-popover shadow-card"
                        data-testid={`lab-module-${courseModule.id}`}
                        aria-labelledby={`lab-module-${courseModule.id}-title`}
                      >
                        <header className="flex items-center justify-between gap-3 border-b border-border-subtle px-5 py-3">
                          <span className="font-mono text-xs text-muted-foreground">
                            module {String(index + 1).padStart(2, "0")}
                          </span>
                          <span className="font-mono text-xs tabular-nums text-muted-foreground">
                            {user ? `${moduleDone}/${moduleTotal} passed` : `${moduleTotal} ${moduleTotal === 1 ? "task" : "tasks"}`}
                          </span>
                        </header>
                        <div className="flex-1 space-y-4 p-5">
                          <div>
                            <h3 id={`lab-module-${courseModule.id}-title`} className="text-lg font-semibold leading-snug">
                              {courseModule.title}
                            </h3>
                            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{courseModule.blurb}</p>
                          </div>
                          {lessons.length ? (
                            <ul className="divide-y divide-border-subtle text-sm" aria-label={`${courseModule.title} lesson Labs`}>
                              {lessons.map(({ lesson, tasks, done }) => (
                                <li key={lesson.id} className="flex items-center gap-3 py-2">
                                  <Link
                                    href={labLessonHref(lesson.id)}
                                    className="flex min-w-0 flex-1 items-center gap-2 hover:text-primary-text"
                                  >
                                    {user && done === tasks.length ? (
                                      <CheckCircle2 size={15} className="shrink-0 text-success-text" aria-label="All done" />
                                    ) : (
                                      <FlaskConical size={15} className="shrink-0 text-primary-text" aria-hidden="true" />
                                    )}
                                    <span className="truncate">{lesson.title}</span>
                                  </Link>
                                  <span className="hidden shrink-0 gap-0.5 sm:flex" aria-hidden="true">
                                    {tasks.map((task) => (
                                      <span
                                        key={task.id}
                                        className={
                                          progress.exercises[labTaskProgressId(lesson.id, task.id)]?.passed
                                            ? "size-2 rounded-sm bg-success"
                                            : "size-2 rounded-sm border border-border"
                                        }
                                      />
                                    ))}
                                  </span>
                                  <span className="shrink-0 font-mono text-xs tabular-nums text-muted-foreground">
                                    {user ? `${done}/${tasks.length}` : `${tasks.length} ${tasks.length === 1 ? "task" : "tasks"}`}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="text-sm text-muted-foreground">No lesson Labs in this module yet.</p>
                          )}
                          {user && moduleTotal > 0 ? (
                            <Progress value={(moduleDone / moduleTotal) * 100} label={`${courseModule.title} lesson Lab progress`} />
                          ) : null}
                        </div>
                        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle bg-muted px-5 py-3">
                          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            {locked ? (
                              <Badge tone="warn" className="gap-1">
                                <Lock size={11} aria-hidden="true" /> Capstone locked
                              </Badge>
                            ) : (
                              <span className="font-mono tabular-nums">
                                {user ? `Capstone ${capstonePassed}/${capstone.length}` : `Capstone, ${capstone.length} tasks`}
                              </span>
                            )}
                          </span>
                          <ButtonLink
                            href={labModuleHref(courseModule.id)}
                            variant="outline"
                            size="sm"
                            className="press rounded-full"
                            data-testid={`button-lab-${courseModule.id}`}
                          >
                            {locked ? "Finish the lessons first" : "Drills and capstone"} <ArrowRight size={15} aria-hidden="true" />
                          </ButtonLink>
                        </footer>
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
