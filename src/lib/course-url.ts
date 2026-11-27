/**
 * Course, Lab and module paths. Pure strings with no curriculum import, so
 * client components (lesson view, exercise panels) can use them without
 * pulling the curriculum bundle into the browser.
 */

/** The course picker. */
export const COURSES_PATH = "/courses";

/** The Lab hub (formerly `/practice`). */
export const LAB_PATH = "/lab";

/** A course page. Only released course ids resolve; any other id is a 404. */
export function courseHref(courseId: string): string {
  return `/course/${courseId}`;
}

/**
 * The placement exam that tests out of `courseId` and, when passed, unlocks the
 * course that requires it. Only released courses that another course requires resolve.
 */
export function placementHref(courseId: string): string {
  return `/exam/placement/${courseId}`;
}

/** A course's final exam; 80% or more earns the course certificate. */
export function finalExamHref(courseId: string): string {
  return `/exam/final/${courseId}`;
}

/** A course's certificate page (the checks, or the certificate once issued). */
export function certificateHref(courseId: string): string {
  return `/certificate/${courseId}`;
}

/** A module's capstone Lab (formerly `/practice/<moduleId>`). */
export function labModuleHref(moduleId: string): string {
  return `${LAB_PATH}/module/${moduleId}`;
}
