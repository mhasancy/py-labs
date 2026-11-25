import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2, FlaskConical, Lock } from "lucide-react";
import { Badge, ButtonLink, Card, EmptyState, PageHeader, Progress, Stat } from "@/components/ui";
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

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <PageHeader
        eyebrow="Lab"
        title="Learn Python by writing Python"
        lead="Every lesson has its own Lab, from writing code to tracing it by hand, and every module ends in drills and a capstone. Hints come one at a time and you can see each answer. Lab work is saved as practice and earns no XP."
        actions={
          <ButtonLink href="/playground" variant="outline">
            Open the playground
          </ButtonLink>
        }
      />

      <section className="grid gap-3 sm:grid-cols-3" aria-label="Lab statistics">
        <Stat label="Lesson Lab tasks" value={STATS.labTasks} />
        <Stat label="Drills and capstone tasks" value={STATS.exercises} />
        <Stat label={user ? "You have done" : "Your progress"} value={user ? `${donePasses}/${STATS.labTasks + capstoneIds.length}` : "Sign in"} />
      </section>

      {!user ? (
        <Card className="flex flex-col gap-3 border-primary-border bg-primary-subtle sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="flex items-center gap-2 font-semibold">
              <Lock size={16} aria-hidden="true" /> Sign in to use the Lab
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Lab tasks need a free ID, which keeps your progress on every device. Lessons, worked examples and the playground stay open without one.
            </p>
          </div>
          <ButtonLink href={`/signup?next=${LAB_PATH}`} className="sm:shrink-0">
            Create a free ID <ArrowRight size={16} aria-hidden="true" />
          </ButtonLink>
        </Card>
      ) : null}

      <nav aria-label="Filter by task type" className="flex flex-wrap gap-2" data-testid="lab-kind-filter">
        {[undefined, ...LAB_TASK_KINDS].map((value) => {
          const active = value === kind;
          return (
            <Link
              key={value ?? "all"}
              href={kindHref(value)}
              aria-current={active ? "page" : undefined}
              className={`rounded-full border px-3 py-1 text-sm font-medium transition-colors ${active ? "border-primary-border bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground hover:text-foreground"}`}
            >
              {value ? LAB_KIND_INFO[value].label : "All tasks"}
            </Link>
          );
        })}
      </nav>
      {kind ? <p className="-mt-4 text-sm text-muted-foreground">{LAB_KIND_INFO[kind].instruction}</p> : null}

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
            <section key={course.id} aria-labelledby={`lab-course-${course.id}`} className="space-y-4">
              <h2 id={`lab-course-${course.id}`} className="text-xl font-semibold tracking-tight">
                {course.name}
              </h2>
              <ol className="grid gap-4 md:grid-cols-2">
                {shown.map(({ courseModule, lessons }) => {
                  const capstone = exerciseIdsForModule(courseModule);
                  const capstonePassed = capstone.filter((id) => progress.exercises[id]?.passed).length;
                  const locked = Boolean(user) && modulePracticeLock(courseModule, progress).locked;
                  const moduleTotal = lessons.reduce((sum, item) => sum + item.tasks.length, 0);
                  const moduleDone = lessons.reduce((sum, item) => sum + item.done, 0);
                  return (
                    <li key={courseModule.id}>
                      <Card className="flex h-full flex-col p-0" data-testid={`lab-module-${courseModule.id}`}>
                        <div className="flex-1 space-y-4 p-5">
                          <div>
                            <h3 className="text-lg font-semibold">{courseModule.title}</h3>
                            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{courseModule.blurb}</p>
                          </div>
                          {lessons.length ? (
                            <ul className="space-y-1.5 text-sm" aria-label={`${courseModule.title} lesson Labs`}>
                              {lessons.map(({ lesson, tasks, done }) => (
                                <li key={lesson.id} className="flex items-center justify-between gap-3">
                                  <Link href={labLessonHref(lesson.id)} className="flex min-w-0 items-center gap-2 hover:text-primary-text hover:underline">
                                    {user && done === tasks.length ? (
                                      <CheckCircle2 size={14} className="shrink-0 text-success-text" aria-label="All done" />
                                    ) : (
                                      <FlaskConical size={14} className="shrink-0 text-primary-text" aria-hidden="true" />
                                    )}
                                    <span className="truncate">{lesson.title}</span>
                                  </Link>
                                  <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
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
                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border p-4">
                          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            {locked ? (
                              <Badge tone="warn" className="gap-1">
                                <Lock size={11} aria-hidden="true" /> Capstone locked
                              </Badge>
                            ) : (
                              <span className="tabular-nums">
                                {user ? `Capstone ${capstonePassed}/${capstone.length}` : `Capstone, ${capstone.length} tasks`}
                              </span>
                            )}
                          </span>
                          <ButtonLink href={labModuleHref(courseModule.id)} variant="outline" size="sm" data-testid={`button-lab-${courseModule.id}`}>
                            {locked ? "Finish the lessons first" : "Drills and capstone"} <ArrowRight size={15} aria-hidden="true" />
                          </ButtonLink>
                        </div>
                      </Card>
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
