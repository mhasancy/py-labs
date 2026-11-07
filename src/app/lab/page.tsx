import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Code2, Layers3, Lock } from "lucide-react";
import {
  Badge,
  ButtonLink,
  Card,
  EmptyState,
  PageHeader,
  Progress,
  Stat,
} from "@/components/ui";
import {
  exerciseIdsForModule,
  MODULES,
  STATS,
} from "@/content";
import { LessonLabList } from "@/components/lesson-lab-list";
import { isLabTaskKind } from "@/lib/lab-kinds";
import { currentUser } from "@/lib/session";
import { progressSnapshot } from "@/db/queries/analytics";
import { EMPTY_PROGRESS } from "@/lib/scoring";

export const metadata: Metadata = {
  title: "Python Lab",
  description:
    "Write and run module-wise Python exercises with checks, hints, reset controls, solutions and saved completion progress.",
};

export default async function PracticePage({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const { kind } = await searchParams;
  const user = await currentUser();
  const progress = user ? await progressSnapshot(user.id) : EMPTY_PROGRESS;
  const allExerciseIds = MODULES.flatMap(exerciseIdsForModule);
  const totalPassed = allExerciseIds.filter(
    (exerciseId) => progress.exercises[exerciseId]?.passed,
  ).length;

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <PageHeader
        eyebrow="Lab"
        title="Learn Python by writing Python"
        lead="Choose a module, edit real code, run automatic checks, reveal hints one at a time and keep every pass on your ID."
        actions={
          <ButtonLink href="/playground" variant="outline">
            Open free playground
          </ButtonLink>
        }
      />

      <section
        className="grid gap-3 sm:grid-cols-3 stagger-grid"
        aria-label="Lab statistics"
      >
        <Stat label="Coding exercises" value={STATS.exercises} />
        <Stat label="Topic modules" value={STATS.modules} />
        <Stat
          label={user ? "You have passed" : "Lab tasks"}
          value={user ? `${totalPassed}/${allExerciseIds.length}` : "Sign in"}
        />
      </section>

      {!user ? (
        <Card className="flex flex-col gap-3 border-primary-border bg-primary-subtle sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="flex items-center gap-2 font-semibold">
              <Lock size={16} aria-hidden="true" /> Sign in to use the Lab
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Coding drills and labs need a free ID, which also stores passes,
              attempts and your progress across devices. Lessons, examples and
              the playground stay open without one.
            </p>
          </div>
          <ButtonLink
            href="/signup?next=/lab"
            className="sm:shrink-0 pulse-ring"
          >
            Create a free ID <ArrowRight size={16} />
          </ButtonLink>
        </Card>
      ) : null}

      {MODULES.length ? (
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 stagger-grid">
          {MODULES.map((courseModule, index) => {
            const exerciseIds = exerciseIdsForModule(courseModule);
            const passed = exerciseIds.filter(
              (exerciseId) => progress.exercises[exerciseId]?.passed,
            ).length;
            return (
              <li key={courseModule.id}>
                <Card className="flex h-full flex-col p-0 transition-colors hover:border-primary-border hover:bg-primary-subtle">
                  <div className="flex-1 p-5">
                    {(() => {
                      const isLocked = Boolean(user) && (
                        courseModule.lessons.some((l) => !progress.lessons[l.id]?.completed) ||
                        courseModule.lessons.some((l) => !progress.quizzes[`lesson:${l.id}`])
                      );
                      return (
                        <>
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-1.5">
                              <Badge tone="primary">Module {index + 1}</Badge>
                              {isLocked ? (
                                <Badge tone="warn" className="gap-1 text-2xs">
                                  <Lock size={11} /> Locked
                                </Badge>
                              ) : null}
                            </div>
                            <span className="text-xs tabular-nums text-muted-foreground">
                              {user ? `${passed}/${exerciseIds.length} passed` : `${exerciseIds.length} exercises`}
                            </span>
                          </div>
                          <h2 className="mt-3 text-lg font-semibold">
                            <Link
                              href={`/lab/module/${courseModule.id}`}
                              className="hover:text-primary-text hover:underline"
                            >
                              {courseModule.title}
                            </Link>
                          </h2>
                          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                            {courseModule.blurb}
                          </p>
                          <ul className="mt-4 space-y-1.5 text-sm text-muted-foreground">
                            {courseModule.lessons.slice(0, 4).map((lesson) => (
                              <li key={lesson.id} className="flex items-center gap-2">
                                {progress.exercises[lesson.id]?.passed ? (
                                  <CheckCircle2 size={14} className="shrink-0 text-success-text" />
                                ) : (
                                  <Code2 size={14} className="shrink-0 text-primary-text" />
                                )}
                                <span className="truncate">{lesson.title}</span>
                              </li>
                            ))}
                          </ul>
                          {user ? (
                            <Progress
                              value={(passed / exerciseIds.length) * 100}
                              label={`${courseModule.title} exercise progress`}
                              className="mt-5"
                            />
                          ) : null}
                        </>
                      );
                    })()}
                  </div>
                  <div className="border-t border-border p-4">
                    {Boolean(user) && (
                      courseModule.lessons.some((l) => !progress.lessons[l.id]?.completed) ||
                      courseModule.lessons.some((l) => !progress.quizzes[`lesson:${l.id}`])
                    ) ? (
                      <ButtonLink
                        href={`/lab/module/${courseModule.id}`}
                        className="w-full"
                        variant="outline"
                        data-testid={`button-practice-${courseModule.id}`}
                      >
                        <Lock size={15} />
                        Complete lessons first
                        <ArrowRight size={15} />
                      </ButtonLink>
                    ) : (
                      <ButtonLink
                        href={`/lab/module/${courseModule.id}`}
                        className="w-full"
                        variant={passed === exerciseIds.length && user ? "outline" : "primary"}
                        data-testid={`button-practice-${courseModule.id}`}
                      >
                        <Layers3 size={16} />
                        {passed > 0 && passed < exerciseIds.length
                          ? "Continue this module"
                          : passed === exerciseIds.length && user
                            ? "Review completed exercises"
                            : "Start module Lab"}
                        <ArrowRight size={16} />
                      </ButtonLink>
                    )}
                  </div>
                </Card>
              </li>
            );
          })}
        </ol>
      ) : (
        <EmptyState
          title="No Labs yet"
          body="Coding exercises will appear here as course modules are added."
        />
      )}
      <LessonLabList kind={isLabTaskKind(kind) ? kind : undefined} progress={progress} signedIn={Boolean(user)} />
    </div>
  );
}
