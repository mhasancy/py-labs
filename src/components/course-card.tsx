import { ArrowRight, BookOpen, Clock3, Layers, Lock } from "lucide-react";
import { Badge, ButtonLink, Progress } from "@/components/ui";
import { SpotlightCard } from "@/components/motion";
import { formatStudyTime, type CourseSummary } from "@/lib/course-catalog";
import { cn } from "@/lib/utils";

/** How many module names an open course card lists before "and N more". */
const MODULE_PREVIEW = 4;

/**
 * One course in the picker and on Home (R4, Run it). A released course links
 * to its page and lists its first modules; an announced one is a locked
 * "Coming soon" card that names its prerequisite and has no link. Server
 * component; the spotlight light on a fine pointer is the only client part.
 */
export function CourseCard({
  summary,
  signedIn,
  headingLevel = "h2",
  step,
}: {
  summary: CourseSummary;
  signedIn: boolean;
  headingLevel?: "h2" | "h3";
  /** Position on the course path, shown as "01"; omitted, no number. */
  step?: number;
}) {
  const { course, availability, prerequisite, modules, lessons, minutes, completed, href } = summary;
  const Heading = headingLevel;
  const open = availability === "open" && href;
  const percent = lessons > 0 ? Math.round((completed / lessons) * 100) : 0;
  const preview = modules.slice(0, MODULE_PREVIEW);
  const more = modules.length - preview.length;

  return (
    <SpotlightCard
      className={cn(
        "flex h-full flex-col gap-5 rounded-xl border p-5 sm:p-6",
        open ? "border-border bg-card shadow-card" : "border-dashed border-border bg-muted",
      )}
      data-testid={`course-card-${course.id}`}
      aria-labelledby={`course-${course.id}-title`}
      role="group"
    >
      <div className="flex flex-wrap items-center gap-2">
        {step !== undefined ? (
          <span className="font-mono text-xs text-muted-foreground" aria-hidden="true">
            {String(step).padStart(2, "0")}
          </span>
        ) : null}
        <Badge tone={open ? "primary" : "neutral"}>{course.badge}</Badge>
        {open ? null : (
          <Badge tone="neutral" className="gap-1">
            <Lock size={11} aria-hidden="true" /> Coming soon
          </Badge>
        )}
      </div>

      <div className="space-y-1.5">
        <Heading id={`course-${course.id}-title`} className="text-xl font-semibold leading-snug tracking-tight sm:text-2xl">
          {course.name}
        </Heading>
        <p className="text-sm text-muted-foreground">
          {prerequisite ? `Needs ${prerequisite.name} first.` : "No prerequisite."}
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
            <ul className="flex flex-wrap gap-1.5" aria-label={`Modules in ${course.name}`}>
              {preview.map((courseModule) => (
                <li key={courseModule.id} className="rounded-full border border-border bg-background px-2.5 py-0.5 text-xs">
                  {courseModule.title}
                </li>
              ))}
              {more > 0 ? (
                <li className="px-1 py-0.5 text-xs text-muted-foreground">and {more} more</li>
              ) : null}
            </ul>
          ) : null}
        </>
      ) : (
        <p className="text-sm leading-relaxed text-muted-foreground">
          {prerequisite
            ? `Opens when it is released. It then unlocks with the ${prerequisite.name} certificate or by passing that course's placement exam.`
            : "Opens to everyone when it is released."}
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
            className="press w-full rounded-full"
            data-testid={`button-open-course-${course.id}`}
          >
            {signedIn && completed > 0 ? "Continue the course" : "Open the course"}
            <ArrowRight size={16} aria-hidden="true" />
          </ButtonLink>
        ) : null}
      </div>
    </SpotlightCard>
  );
}
