import { COURSES, getCourse } from "@/content";
import type { Course } from "@/content";

const PLACEMENT_SUFFIX = ":placement";

export const COURSE_LOCKED_MESSAGE = "This course is locked. Earn the previous course's certificate or pass its placement exam first.";

/** Final exam target id: the course id. */
export const finalTargetId = (course: Course): string => course.id;

/** Placement exam that tests out of `course` and unlocks the course that requires it. */
export const placementTargetId = (course: Course): string => `${course.id}${PLACEMENT_SUFFIX}`;

/** The course that `course` unlocks, if any. */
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
