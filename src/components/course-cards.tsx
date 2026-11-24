import Link from "next/link";
import { ArrowRight, Clock3, Layers, Lock } from "lucide-react";
import { Badge, Progress } from "@/components/ui";
import { SpotlightCard } from "@/components/motion/spotlight-card";
import { courseHref } from "@/lib/courses";
import type { CourseSummary } from "@/lib/course-summary";

const hours = (minutes: number) => {
  const value = Math.round(minutes / 6) / 10;
  return `${value} ${value === 1 ? "hour" : "hours"}`;
};

/**
 * One card per course: level, size, prerequisite and, for a signed-in learner,
 * progress. Only an open course links to its page; a locked card says how to
 * unlock it and a "soon" card carries no link at all.
 */
export function CourseCards({ summaries, signedIn }: { summaries: CourseSummary[]; signedIn: boolean }) {
  return (
    <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-4" aria-label="Courses">
      {summaries.map((summary) => (
        <li key={summary.course.id} className="min-w-0">
          <CourseCard summary={summary} signedIn={signedIn} />
        </li>
      ))}
    </ul>
  );
}

function CourseCard({ summary, signedIn }: { summary: CourseSummary; signedIn: boolean }) {
  const { course, prerequisite, state } = summary;
  const titleId = `course-${course.id}`;
  return (
    <SpotlightCard
      className="flex h-full flex-col gap-4 rounded-xl border border-border bg-card p-5 shadow-card"
      data-testid={`course-card-${course.id}`}
      data-state={state}
    >
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={course.legacy ? "neutral" : "primary"}>{course.badge}</Badge>
        {state === "soon" ? <Badge tone="warn">Coming soon</Badge> : null}
        {state === "locked" ? (
          <Badge tone="neutral" className="gap-1">
            <Lock size={12} aria-hidden="true" /> Locked
          </Badge>
        ) : null}
      </div>

      <h3 id={titleId} className="text-lg font-semibold leading-snug tracking-tight text-foreground">
        {state === "open" ? (
          <Link href={courseHref(course.id)} className="after:absolute after:inset-0 hover:text-primary-text">
            {course.name}
          </Link>
        ) : (
          course.name
        )}
      </h3>

      {summary.lessons > 0 ? (
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Layers size={14} aria-hidden="true" /> {summary.modules} modules, {summary.lessons} lessons
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock3 size={14} aria-hidden="true" /> about {hours(summary.minutes)}
          </span>
        </p>
      ) : null}

      {prerequisite ? (
        <p className="text-sm text-muted-foreground">
          {state === "open" ? "Unlocked: " : "Unlocks with "}
          the {prerequisite.name} certificate or its placement exam.
        </p>
      ) : null}

      <div className="mt-auto space-y-3">
        {signedIn && state === "open" && summary.lessons > 0 ? (
          <div className="space-y-1.5">
            <p className="flex justify-between text-xs text-muted-foreground">
              <span>Your progress</span>
              <span className="tabular-nums">
                {summary.completed}/{summary.lessons} lessons
              </span>
            </p>
            <Progress value={(summary.completed / summary.lessons) * 100} label={`${course.name} progress`} />
          </div>
        ) : null}
        {state === "open" ? (
          <p className="inline-flex items-center gap-1.5 text-sm font-medium text-primary-text" aria-hidden="true">
            {summary.completed > 0 ? "Continue" : "Open course"} <ArrowRight size={14} />
          </p>
        ) : null}
      </div>
    </SpotlightCard>
  );
}
