import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Code2, FlaskConical, Lock } from "lucide-react";
import { Badge, ButtonLink, Card, EmptyState, PageHeader, Progress, Stat } from "@/components/ui";
import { exerciseIdsForModule, MODULES, STATS } from "@/content";
import { courseCatalog } from "@/lib/course-catalog";
import { LAB_PATH, labModuleHref } from "@/lib/course-url";
import { modulePracticeLock } from "@/lib/practice-lock";
import { currentUser } from "@/lib/session";
import { progressSnapshot } from "@/db/queries/analytics";
import { EMPTY_PROGRESS } from "@/lib/scoring";

export const metadata: Metadata = {
  title: "Lab",
  description:
    "Write and run Python against automatic checks: a drill for every lesson and capstone tasks for every module, with hints, reset and solutions.",
};

export default async function LabPage() {
  const user = await currentUser();
  const progress = user ? await progressSnapshot(user.id) : EMPTY_PROGRESS;
  const allTaskIds = MODULES.flatMap(exerciseIdsForModule);
  const totalPassed = allTaskIds.filter((id) => progress.exercises[id]?.passed).length;
  const courses = courseCatalog(progress).filter((summary) => summary.availability === "open" && summary.modules.length > 0);

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <PageHeader
        eyebrow="Lab"
        title="Learn Python by writing Python"
        lead="Pick a module, edit real code and run its checks. Hints come one at a time, and you can reset or see the solution. Lab work is saved as practice and earns no XP."
        actions={
          <ButtonLink href="/playground" variant="outline">
            Open the playground
          </ButtonLink>
        }
      />

      <section className="grid gap-3 sm:grid-cols-3" aria-label="Lab statistics">
        <Stat label="Lab tasks" value={STATS.exercises} />
        <Stat label="Modules" value={STATS.modules} />
        <Stat label={user ? "You have passed" : "Your passes"} value={user ? `${totalPassed}/${allTaskIds.length}` : "Sign in"} />
      </section>

      {!user ? (
        <Card className="flex flex-col gap-3 border-primary-border bg-primary-subtle sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="flex items-center gap-2 font-semibold">
              <Lock size={16} aria-hidden="true" /> Sign in to use the Lab
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Lab tasks need a free ID, which keeps your passes and attempts on every device. Lessons, worked examples and the playground stay open without one.
            </p>
          </div>
          <ButtonLink href={`/signup?next=${LAB_PATH}`} className="sm:shrink-0">
            Create a free ID <ArrowRight size={16} />
          </ButtonLink>
        </Card>
      ) : null}

      {courses.length === 0 ? (
        <EmptyState title="No Lab modules yet" body="Lab tasks appear here as course modules are added." />
      ) : (
        courses.map(({ course, modules }) => (
          <section key={course.id} aria-labelledby={`lab-course-${course.id}`} className="space-y-4">
            <h2 id={`lab-course-${course.id}`} className="text-xl font-semibold tracking-tight">
              {course.name}
            </h2>
            <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {modules.map((courseModule, index) => {
                const taskIds = exerciseIdsForModule(courseModule);
                const passed = taskIds.filter((id) => progress.exercises[id]?.passed).length;
                const locked = Boolean(user) && modulePracticeLock(courseModule, progress).locked;
                const finished = Boolean(user) && taskIds.length > 0 && passed === taskIds.length;
                const href = labModuleHref(courseModule.id);
                return (
                  <li key={courseModule.id}>
                    <Card className="flex h-full flex-col p-0">
                      <div className="flex-1 p-5">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-1.5">
                            <Badge tone="primary">Module {index + 1}</Badge>
                            {locked ? (
                              <Badge tone="warn" className="gap-1">
                                <Lock size={11} aria-hidden="true" /> Locked
                              </Badge>
                            ) : null}
                          </div>
                          <span className="text-xs tabular-nums text-muted-foreground">
                            {user ? `${passed}/${taskIds.length} passed` : `${taskIds.length} tasks`}
                          </span>
                        </div>
                        <h3 className="mt-3 text-lg font-semibold">
                          <Link href={href} className="hover:text-primary-text hover:underline">
                            {courseModule.title}
                          </Link>
                        </h3>
                        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{courseModule.blurb}</p>
                        <ul className="mt-4 space-y-1.5 text-sm text-muted-foreground">
                          {courseModule.lessons.slice(0, 4).map((lesson) => (
                            <li key={lesson.id} className="flex items-center gap-2">
                              {progress.exercises[lesson.id]?.passed ? (
                                <CheckCircle2 size={14} className="shrink-0 text-success-text" aria-label="Passed" />
                              ) : (
                                <Code2 size={14} className="shrink-0 text-primary-text" aria-hidden="true" />
                              )}
                              <span className="truncate">{lesson.title}</span>
                            </li>
                          ))}
                        </ul>
                        {user ? (
                          <Progress value={taskIds.length ? (passed / taskIds.length) * 100 : 0} label={`${courseModule.title} Lab progress`} className="mt-5" />
                        ) : null}
                      </div>
                      <div className="border-t border-border p-4">
                        <ButtonLink
                          href={href}
                          className="w-full"
                          variant={locked || finished ? "outline" : "primary"}
                          data-testid={`button-lab-${courseModule.id}`}
                        >
                          {locked ? <Lock size={15} aria-hidden="true" /> : <FlaskConical size={15} aria-hidden="true" />}
                          {locked
                            ? "Finish the lessons first"
                            : finished
                              ? "Review this Lab"
                              : passed > 0
                                ? "Continue this Lab"
                                : "Open this Lab"}
                          <ArrowRight size={15} aria-hidden="true" />
                        </ButtonLink>
                      </div>
                    </Card>
                  </li>
                );
              })}
            </ol>
          </section>
        ))
      )}
    </div>
  );
}
