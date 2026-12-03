import { ArrowRight, BookOpen, Braces, Clock3, Layers, Terminal } from "lucide-react";
import { Badge, ButtonLink, Progress } from "@/components/ui";
import { formatStudyTime, type CourseSummary } from "@/lib/course-catalog";
import { cn } from "@/lib/utils";

/** How many module names an open course card lists before "and N more". */
const MODULE_PREVIEW = 4;

/** A released course links directly to its syllabus and shows learner progress. */
export function CourseCard({
  summary,
  signedIn,
  headingLevel = "h2",
}: {
  summary: CourseSummary;
  signedIn: boolean;
  headingLevel?: "h2" | "h3";
}) {
  const { course, availability, prerequisite, modules, lessons, minutes, completed, href } = summary;
  const Heading = headingLevel;
  const open = availability === "open" && href;
  const percent = lessons > 0 ? Math.round((completed / lessons) * 100) : 0;
  const preview = modules.slice(0, MODULE_PREVIEW);
  const more = modules.length - preview.length;
  const Icon = course.badge === "Advanced" ? Braces : course.badge === "Intermediate" ? Terminal : BookOpen;

  return (
    <article
      className={cn(
        "flex h-full min-w-0 flex-col gap-5 overflow-hidden rounded-xl border",
        open ? "course-card border-border bg-background shadow-card" : "border-dashed border-border bg-muted",
      )}
      data-testid={`course-card-${course.id}`}
      aria-labelledby={`course-${course.id}-title`}
    >
      <div className="course-card-cover flex items-center justify-between gap-4 border-b border-border bg-primary-subtle p-5 sm:p-6">
        <span className="grid size-12 shrink-0 place-items-center rounded-lg border border-primary-border bg-background text-primary-text">
          <Icon size={24} aria-hidden="true" />
        </span>
        <span className="rounded-md bg-background px-2 py-1 font-mono text-xs font-medium uppercase tracking-wider text-primary-text">
          {course.badge}
        </span>
        {open ? null : <Badge tone="neutral">Coming soon</Badge>}
      </div>

      <div className="flex flex-1 flex-col gap-5 px-5 pb-5 sm:px-6 sm:pb-6">
        <div className="space-y-2">
          <Heading id={`course-${course.id}-title`} className="text-xl font-semibold leading-snug tracking-tight sm:text-2xl">
            {course.name}
          </Heading>
          <p className="text-sm text-muted-foreground">
            {prerequisite ? `Builds on ${prerequisite.name}.` : "Start here if you’re new to Python."}
          </p>
        </div>

        {open ? (
          <>
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <li className="inline-flex items-center gap-1.5">
                <Layers size={13} aria-hidden="true" /> {modules.length} modules
              </li>
              <li className="inline-flex items-center gap-1.5">
                <BookOpen size={13} aria-hidden="true" /> {lessons} lessons
              </li>
              <li className="inline-flex items-center gap-1.5">
                <Clock3 size={13} aria-hidden="true" /> {formatStudyTime(minutes)}
              </li>
            </ul>
            {preview.length > 0 ? (
              <ul className="space-y-1 border-t border-border-subtle pt-3 text-sm text-muted-foreground" aria-label={`Modules in ${course.name}`}>
                {preview.map((courseModule) => (
                  <li key={courseModule.id} className="flex items-baseline gap-2">
                    <span className="font-mono text-primary-text" aria-hidden="true">›</span>
                    {courseModule.title}
                  </li>
                ))}
                {more > 0 ? (
                  <li>And {more} more</li>
                ) : null}
              </ul>
            ) : null}
          </>
        ) : (
          <p className="text-sm leading-relaxed text-muted-foreground">
            Opens to everyone when it is released.
          </p>
        )}

        <div className="mt-auto space-y-4">
          {open && signedIn ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Your progress</span>
                <span className="font-mono tabular-nums">
                  {completed}/{lessons} lessons
                </span>
              </div>
              <Progress value={percent} label={`${course.name} progress`} />
            </div>
          ) : null}
          {open ? (
            <ButtonLink
              href={href}
              variant="outline"
              className="press min-h-11 w-full justify-between rounded-full"
              data-testid={`button-open-course-${course.id}`}
            >
              <span>{signedIn && completed > 0 ? "Continue the course" : "Open the course"}</span>
              <ArrowRight size={16} aria-hidden="true" />
            </ButtonLink>
          ) : null}
        </div>
      </div>
    </article>
  );
}
