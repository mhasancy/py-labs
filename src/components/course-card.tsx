import { ArrowRight, BookOpen, Clock3, Layers, Lock } from "lucide-react";
import { Badge, ButtonLink, Card, Progress } from "@/components/ui";
import { formatStudyTime, type CourseSummary } from "@/lib/course-catalog";
import { cn } from "@/lib/utils";

/**
 * One course in the picker and on Home. A released course links to its page;
 * an announced one is a locked "Coming soon" card that names its prerequisite.
 * Server component, no client JavaScript.
 */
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

  return (
    <Card
      className={cn("flex h-full flex-col gap-4", !open && "border-dashed bg-muted")}
      data-testid={`course-card-${course.id}`}
      aria-labelledby={`course-${course.id}-title`}
      role="group"
    >
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={open ? "primary" : "neutral"}>{course.badge}</Badge>
        {open ? null : (
          <Badge tone="neutral" className="gap-1">
            <Lock size={11} aria-hidden="true" /> Coming soon
          </Badge>
        )}
      </div>

      <div className="space-y-1.5">
        <Heading id={`course-${course.id}-title`} className="text-xl font-semibold tracking-tight">
          {course.name}
        </Heading>
        <p className="text-sm text-muted-foreground">
          {prerequisite ? `Needs ${prerequisite.name} first.` : "No prerequisite."}
        </p>
      </div>

      {open ? (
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
      ) : (
        <p className="text-sm leading-relaxed text-muted-foreground">
          {prerequisite
            ? `Opens when it is released. It then unlocks with the ${prerequisite.name} certificate or by passing that course's placement exam.`
            : "Opens to everyone when it is released."}
        </p>
      )}

      <div className="mt-auto space-y-3">
        {open && signedIn ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Your progress</span>
              <span className="tabular-nums">
                {completed}/{lessons} lessons
              </span>
            </div>
            <Progress value={percent} label={`${course.name} progress`} />
          </div>
        ) : null}
        {open ? (
          <ButtonLink href={href} className="w-full" data-testid={`button-open-course-${course.id}`}>
            {signedIn && completed > 0 ? "Continue the course" : "Open the course"}
            <ArrowRight size={16} aria-hidden="true" />
          </ButtonLink>
        ) : null}
      </div>
    </Card>
  );
}
