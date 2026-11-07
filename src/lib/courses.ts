import { COURSES, getCourse } from "@/content";
import type { Course } from "@/content";

const PLACEMENT_SUFFIX = ":placement";

export const COURSE_LOCKED_MESSAGE = "This course is locked. Earn the previous course's certificate or pass its placement exam first.";

/** Course page path. */
export const courseHref = (courseId: string): string => `/course/${courseId}`;

/** Final exam target id: the course id. */
export const finalTargetId = (course: Course): string => course.id;

/** Placement exam that tests out of `course` and unlocks the course that requires it. */
export const placementTargetId = (course: Course): string => `${course.id}${PLACEMENT_SUFFIX}`;

/** The course that `course` unlocks, if any. */
export const nextCourse = (course: Course): Course | undefined =>
  COURSES.find((candidate) => candidate.prerequisite === course.id);

/**
 * Resolves a `scope='final'` target id. Unknown, unreleased and non-canonical
 * targets (a placement for a course nothing requires) resolve to undefined so no assessment can be issued for them.
 */
export function resolveFinalTarget(targetId: string): { course: Course; placement: boolean } | undefined {
  const placement = targetId.endsWith(PLACEMENT_SUFFIX);
  const course = placement
    ? getCourse(targetId.slice(0, -PLACEMENT_SUFFIX.length))
    : COURSES.find((candidate) => finalTargetId(candidate) === targetId);
  if (!course?.released) return undefined;
  if (placement && !nextCourse(course)) return undefined;
  return { course, placement };
}

/** The course the site opens first: the first released one in path order. */
export const defaultCourse = (): Course => COURSES.find((course) => course.released) ?? COURSES[0];

/** Best passing-or-not final result across all courses (placement exams excluded), or undefined. */
export function bestFinal(quizzes: Record<string, { best: number; total: number }>): { best: number; total: number } | undefined {
  let result: { best: number; total: number } | undefined;
  for (const [key, value] of Object.entries(quizzes)) {
    if (!key.startsWith("final:") || key.endsWith(PLACEMENT_SUFFIX) || value.total <= 0) continue;
    if (!result || value.best / value.total > result.best / result.total) result = value;
  }
  return result;
}

/** Best final-exam ratio (0 to 1) across courses, or 0 when none was taken. */
export function bestFinalRatio(quizzes: Record<string, { best: number; total: number }>): number {
  const result = bestFinal(quizzes);
  return result ? result.best / result.total : 0;
}
