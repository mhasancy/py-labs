import { Award } from "lucide-react";
import Link from "@/components/link";
import type { CourseSummary } from "@/lib/course-catalog";

/**
 * The three courses as one road (owner 2026-12-20, feature visibility plan):
 * the order, the projects that close each course and the certificate at each
 * finish, in one picture. Text is HTML on the type scale; the road is a line
 * of CSS borders and the stops are drawn with currentColor, so both themes
 * work. Every course stays open from the start: the road shows an order, not
 * a gate.
 */
export function CourseRoad({ catalog }: { catalog: readonly CourseSummary[] }) {
  const stops = catalog.filter((summary) => summary.availability === "open");
  return (
    <ol className="grid gap-y-block sm:grid-cols-3" aria-label="The three courses in order" data-testid="course-road">
      {stops.map((summary, index) => {
        const projects = summary.modules.flatMap((unit) => unit.lessons).filter((lesson) => lesson.id.startsWith("project-")).length;
        return (
          <li key={summary.course.id} className="relative pr-4">
            {/* The road: a line from this stop to the next, and the stop itself. */}
            <div className="flex items-center" aria-hidden="true">
              <svg viewBox="0 0 24 24" className="size-6 shrink-0 text-primary-text" fill="none" stroke="currentColor" strokeWidth={3} focusable="false">
                <circle cx="12" cy="12" r="9" />
                {index === 0 ? <circle cx="12" cy="12" r="3" fill="currentColor" stroke="none" /> : null}
              </svg>
              <span className="h-1 flex-1 bg-primary" />
              <Award className="size-6 shrink-0 text-highlight-text" />
              {index < stops.length - 1 ? <span className="h-1 w-4 bg-primary max-sm:hidden" /> : null}
            </div>
            <p className="mt-3 text-sm text-muted-foreground">
              {index === 0 ? "Start here" : index === stops.length - 1 ? "Then" : "Next"}, {summary.course.badge.toLowerCase()}
            </p>
            <p className="text-item font-semibold">
              {summary.href ? (
                <Link href={summary.href} className="text-link">
                  {summary.course.name}
                </Link>
              ) : (
                summary.course.name
              )}
            </p>
            <p className="text-sm text-muted-foreground">
              {summary.lessons} lessons{projects ? `, ${projects} projects` : ""}, a final exam and a certificate
            </p>
          </li>
        );
      })}
    </ol>
  );
}
