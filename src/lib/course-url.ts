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

/** A module's capstone Lab (formerly `/practice/<moduleId>`). */
export function labModuleHref(moduleId: string): string {
  return `${LAB_PATH}/module/${moduleId}`;
}
