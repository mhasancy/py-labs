import { COURSES, getCourse } from "@/content";
import type { Course } from "@/content";

const PLACEMENT_SUFFIX = ":placement";

export const COURSE_LOCKED_MESSAGE = "This course is locked. Earn the previous course's certificate or pass its placement exam first.";

/** The course page. Unreleased course ids are 404 there. */
export const courseHref = (courseId: string): string => `/course/${courseId}`;

/** Where "the course" goes while only the legacy course is released: its page. */
export const defaultCourseHref = (): string => courseHref(COURSES.find((course) => course.legacy)!.id);

/** Final exam target id. The legacy course keeps its historical "all" so existing attempts stay valid. */
export const finalTargetId = (course: Course): string => course.legacy ? "all" : course.id;

/** Placement exam that tests out of `course` and unlocks the course that requires it. */
export const placementTargetId = (course: Course): string => `${course.id}${PLACEMENT_SUFFIX}`;

/** The course that `course` unlocks, if any. */
export const nextCourse = (course: Course): Course | undefined =>
  COURSES.find((candidate) => candidate.prerequisite === course.id);

/**
 * Resolves a `scope='final'` target id. Unknown, unreleased and non-canonical
 * targets (the legacy course id itself, or a placement for a course nothing
 * requires) resolve to undefined so no assessment can be issued for them.
 */
export function resolveFinalTarget(targetId: string): { course: Course; placement: boolean } | undefined {
  const placement = targetId.endsWith(PLACEMENT_SUFFIX);
  const course = placement
    ? getCourse(targetId.slice(0, -PLACEMENT_SUFFIX.length))
    : COURSES.find((candidate) => finalTargetId(candidate) === targetId);
  if (!course?.released) return undefined;
  if (placement && (course.legacy || !nextCourse(course))) return undefined;
  return { course, placement };
}
