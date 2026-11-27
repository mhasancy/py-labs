import { COURSES, getCourse } from "@/content";
import type { Course } from "@/content";

const PLACEMENT_SUFFIX = ":placement";

/** Final exam target id: the course id. */
export const finalTargetId = (course: Course): string => course.id;

/** Placement exam: an optional skill check on `course` before the course that builds on it. */
export const placementTargetId = (course: Course): string => `${course.id}${PLACEMENT_SUFFIX}`;

/** The course that builds on `course`, if any. */
export const nextCourse = (course: Course): Course | undefined =>
  COURSES.find((candidate) => candidate.prerequisite === course.id);

/**
 * Resolves a `scope='final'` target id. Unknown and unreleased targets, and a
 * placement for a course nothing requires, resolve to undefined so no
 * assessment can be issued for them.
 */
export function resolveFinalTarget(targetId: string): { course: Course; placement: boolean } | undefined {
  const placement = targetId.endsWith(PLACEMENT_SUFFIX);
  const course = placement
    ? getCourse(targetId.slice(0, -PLACEMENT_SUFFIX.length))
    : getCourse(targetId);
  if (!course?.released) return undefined;
  if (placement && !nextCourse(course)) return undefined;
  return { course, placement };
}
