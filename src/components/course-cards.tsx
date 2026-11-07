import Link from "next/link";
import { Lock } from "lucide-react";
import { COURSES, courseModules, getCourse } from "@/content";
import type { Course } from "@/content";
import { courseHref } from "@/lib/courses";
import { Spotlight } from "@/components/fx/spotlight";
import { Progress } from "@/components/ui";

type LessonProgress = Record<string, { completed?: boolean } | undefined>;

/** Lesson count, hours and the learner's completed lessons for one course. */
export function courseSummary(course: Course, lessons: LessonProgress) {
  const courseLessons = courseModules(course.id).flatMap((courseModule) => courseModule.lessons);
  const minutes = courseLessons.reduce((total, lesson) => total + lesson.minutes, 0);
  return {
    modules: courseModules(course.id).length,
    lessons: courseLessons.length,
    hours: Math.max(1, Math.round(minutes / 60)),
    completed: courseLessons.filter((lesson) => lessons[lesson.id]?.completed).length,
  };
}

/**
 * Course cards in path order (Direction A "pipeline"). Released courses link to
 * their page; unreleased ones are locked "Coming soon" cards that name their
 * prerequisite. `lessons` is the learner's progress map, or null for guests.
 */
export function CourseCards({ lessons }: { lessons: LessonProgress | null }) {
  return (
    <ol className="grid gap-4 md:grid-cols-2 xl:grid-cols-4" aria-label="Courses">
      {COURSES.map((course, index) => {
        const summary = courseSummary(course, lessons ?? {});
        const prerequisite = course.prerequisite ? getCourse(course.prerequisite) : undefined;
        const body = (
          <>
            <div className="flex items-center justify-between gap-2">
              <span className="grid size-11 place-items-center rounded-xl border border-primary-border bg-popover font-mono font-bold text-primary-text">
                {String(index + 1).padStart(2, "0")}
              </span>
              <span className="rounded-full border border-info-border bg-info-subtle px-2 py-0.5 font-mono text-2xs font-semibold uppercase tracking-wider text-info-text">
                {course.badge}
              </span>
            </div>
            <h3 className="text-lg font-bold tracking-tight text-foreground">{course.name}</h3>
            <p className="text-sm text-muted-foreground">{course.blurb}</p>
            {course.released ? (
              <>
                <p className="font-mono text-xs text-muted-foreground">
                  {summary.modules} modules · {summary.lessons} lessons · about {summary.hours} h
                </p>
                {lessons ? (
                  <div className="mt-auto space-y-1.5">
                    <Progress value={summary.lessons ? (summary.completed / summary.lessons) * 100 : 0} label={`${course.name} progress`} />
                    <p className="font-mono text-xs text-muted-foreground">
                      {summary.completed}/{summary.lessons} lessons done
                    </p>
                  </div>
                ) : null}
              </>
            ) : (
              <p className="mt-auto flex items-center gap-1.5 text-xs text-muted-foreground">
                <Lock size={14} aria-hidden="true" />
                <span>
                  Coming soon.{prerequisite ? ` Unlocks after ${prerequisite.name}.` : ""}
                </span>
              </p>
            )}
          </>
        );
        return (
          <li key={course.id} className="flex">
            <Spotlight className="flex w-full rounded-xl">
              {course.released ? (
                <Link
                  href={courseHref(course.id)}
                  className="flex w-full flex-col gap-3 rounded-xl border border-border bg-card p-5 shadow-sm transition-colors hover:border-primary-border"
                  data-testid={`link-course-${course.id}`}
                >
                  {body}
                </Link>
              ) : (
                <div
                  className="flex w-full flex-col gap-3 rounded-xl border border-dashed border-border bg-card p-5 opacity-80"
                  data-testid={`card-course-${course.id}`}
                >
                  {body}
                </div>
              )}
            </Spotlight>
          </li>
        );
      })}
    </ol>
  );
}
