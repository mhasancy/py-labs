import { ViewTransition } from "react";
import Link from "@/components/link";
import { Minimap, Pointer } from "@/components/run-it";
import { ButtonLink, Progress } from "@/components/ui";
import { formatStudyTime, type CourseSummary } from "@/lib/course-catalog";
import { moduleHref } from "@/lib/course-url";
import type { ProgressSnapshot } from "@/lib/scoring";
import { cn } from "@/lib/utils";

/**
 * One course in the picker: a full-width field in the course's own tone with
 * its name, what it assumes, and its modules drawn as lines of the minimap. A
 * released course links to its page and its modules; an announced one stands on
 * the page ground, says what it builds on and has no link. Server component.
 */
export function CourseCard({
  summary,
  signedIn,
  progress,
  tone = 1,
  headingLevel = "h2",
}: {
  summary: CourseSummary;
  signedIn: boolean;
  /** Fills in the finished lessons; without it every line is drawn solid. */
  progress?: ProgressSnapshot;
  /** Place on the path, 1 to 3: the course's tone. */
  tone?: number;
  headingLevel?: "h2" | "h3";
}) {
  const { course, availability, prerequisite, modules, lessons, minutes, completed, href } = summary;
  const Heading = headingLevel;
  const open = availability === "open" && href;

  return (
    <div
      className={cn(
        // The staging card, as the owner asked (2026-12-01): 5 / 7, the modules given the room.
        "grid w-full gap-x-16 gap-y-10 py-12 sm:py-16 lg:grid-cols-12 lg:items-center",
        open ? null : "border-t border-dashed border-border",
      )}
      data-testid={`course-card-${course.id}`}
      aria-labelledby={`course-${course.id}-title`}
      role="group"
    >
      <div className="flex flex-col items-start gap-5 lg:col-span-5">
        <div>
          <p className="text-base">{open ? course.badge : "Coming soon"}</p>
          <ViewTransition name={`course-title-${course.id}`} default="none" share="auto">
            <Heading id={`course-${course.id}-title`} className="mt-1 w-fit text-headline">
              {course.name}
            </Heading>
          </ViewTransition>
        </div>
        <p className="max-w-md text-lede">
          {open ? (
            <>
              {lessons} lessons in {modules.length} modules, about {formatStudyTime(minutes)}.{" "}
            </>
          ) : null}
          {prerequisite ? `Builds on ${prerequisite.name}.` : "No prerequisite."}
          {open ? null : " Opens to everyone when it is released."}
        </p>
        {open && signedIn ? (
          <div className="w-full max-w-md space-y-2">
            <p className="text-base font-semibold">
              Your progress: {completed} of {lessons} lessons
            </p>
            <Progress value={lessons ? (completed / lessons) * 100 : 0} label={`Lessons done in ${course.name}`} />
          </div>
        ) : null}
        {open ? (
          <ButtonLink href={href} size="lg" variant="inverse" data-testid={`button-open-course-${course.id}`}>
            <Pointer /> {signedIn && completed > 0 ? `Continue ${course.name}` : `Open ${course.name}`}
          </ButtonLink>
        ) : null}
      </div>

      {open ? (
        <ul className="grid content-start gap-x-8 sm:grid-cols-2 lg:col-span-7" aria-label={`Modules in ${course.name}`} data-course-tone={tone}>
          {modules.map((unit) => (
            <li key={unit.id} className="sheet-line">
              <Link
                href={moduleHref(course.id, unit.id)}
                className="sheet-row"
              >
                <span className="sheet-row-title">
                  {unit.title}
                </span>
                <Minimap
                  heads={false}
                  modules={[
                    {
                      id: unit.id,
                      title: unit.title,
                      lessons: unit.lessons.map((lesson) => ({
                        id: lesson.id,
                        title: lesson.title,
                        done: progress ? Boolean(progress.lessons[lesson.id]?.completed) : true,
                      })),
                    },
                  ]}
                />
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
