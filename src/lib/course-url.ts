/**
 * Every learning page path, as pure strings with no curriculum import, so
 * client components can use them without pulling the curriculum bundle into
 * the browser.
 *
 * URLs are section first (owner decision 2026-12-07,
 * docs/NAVIGATION_AND_CLEANUP_PLAN.md): the first segment names the kind of
 * page (courses, labs, quizzes, certificates, cheatsheets), then the course,
 * the module and the lesson. Only paths use the public slugs; stored ids
 * (course ids with their `-v1`, quiz targets, XP keys, certificate course ids)
 * never change. Old URLs answer with a 308 from route handlers in their old
 * folders (src/lib/legacy-routes.ts). `/certificate/verify/{id}` never moves:
 * issued certificates print it.
 */
import { lessonSlug } from "./lesson-url";

/** The course picker. */
export const COURSES_PATH = "/courses";
/** The Lab hub (formerly `/lab`, before that `/practice`). */
export const LABS_PATH = "/labs";
/** The quiz and exam hub. */
export const QUIZZES_PATH = "/quizzes";
/** The learner's certificates (formerly `/certificate`). */
export const CERTIFICATES_PATH = "/certificates";
/** Public certificate check. Printed on issued certificates, so it never moves. */
export const CERTIFICATE_VERIFY_PATH = "/certificate/verify";
/** Every module cheat sheet. */
export const CHEATSHEETS_PATH = "/cheatsheets";
/** How to use PyLabs (formerly `/docs`). */
export const GUIDE_PATH = "/guide";

/**
 * Segments that are pages of their own under a course or module in the quiz
 * section, so no module id or lesson slug may ever take one of these names
 * (tests/routes.test.ts enforces it).
 */
export const RESERVED_SEGMENTS = ["exam", "final-exam", "placement-exam"] as const;

/**
 * Public slug of a course: its id without the version suffix. The map is
 * explicit so a new course needs a deliberate URL; tests/routes.test.ts checks
 * it covers every course.
 */
const COURSE_SLUGS: Readonly<Record<string, string>> = {
  "python-foundations-v1": "python-foundations",
  "practical-python-v1": "practical-python",
  "python-in-depth-v1": "python-in-depth",
};

export function courseSlug(courseId: string): string {
  return COURSE_SLUGS[courseId] ?? courseId.replace(/-v\d+$/, "");
}

/* ------------------------------------------------------------- reading */

/** A course page. Only released courses resolve; any other slug is a 404. */
export function courseHref(courseId: string): string {
  return `${COURSES_PATH}/${courseSlug(courseId)}`;
}

/** A module page: its lessons, in course order. */
export function moduleHref(courseId: string, moduleId: string): string {
  return `${courseHref(courseId)}/${moduleId}`;
}

/** A lesson page. The lesson segment is the reader slug (`lessonSlug`). */
export function lessonHref(courseId: string, moduleId: string, lessonId: string): string {
  return `${moduleHref(courseId, moduleId)}/${lessonSlug(lessonId)}`;
}

/* ---------------------------------------------------------------- Labs */

/** The Lab hub, or one course's Labs. */
export function labsHref(courseId?: string): string {
  return courseId ? `${LABS_PATH}/${courseSlug(courseId)}` : LABS_PATH;
}

/** A module's Lab: one drill for each lesson, then the capstone tasks. */
export function moduleLabHref(courseId: string, moduleId: string): string {
  return `${labsHref(courseId)}/${moduleId}`;
}

/** One lesson's Lab tasks. */
export function lessonLabHref(courseId: string, moduleId: string, lessonId: string): string {
  return `${moduleLabHref(courseId, moduleId)}/${lessonSlug(lessonId)}`;
}

/* ------------------------------------------------------------- quizzes */

/** The quiz hub, one course's quizzes and exams, or one module's. */
export function quizzesHref(courseId?: string, moduleId?: string): string {
  if (!courseId) return QUIZZES_PATH;
  const course = `${QUIZZES_PATH}/${courseSlug(courseId)}`;
  return moduleId ? `${course}/${moduleId}` : course;
}

/** One lesson's quiz. */
export function lessonQuizHref(courseId: string, moduleId: string, lessonId: string): string {
  return `${quizzesHref(courseId, moduleId)}/${lessonSlug(lessonId)}`;
}

/** A module exam. */
export function moduleExamHref(courseId: string, moduleId: string): string {
  return `${quizzesHref(courseId, moduleId)}/exam`;
}

/** A course's final exam; 80% or more earns the course certificate. */
export function finalExamHref(courseId: string): string {
  return `${quizzesHref(courseId)}/final-exam`;
}

/**
 * The placement exam for `courseId`: an optional skill check before the course
 * that builds on it. Only released courses that another course builds on resolve.
 */
export function placementHref(courseId: string): string {
  return `${quizzesHref(courseId)}/placement-exam`;
}

/* -------------------------------------------- certificates, cheat sheets */

/** A course's certificate page (the checks, or the certificate once issued). */
export function certificateHref(courseId: string): string {
  return `${CERTIFICATES_PATH}/${courseSlug(courseId)}`;
}

/** The public check of one issued certificate. */
export function certificateVerifyHref(certificateId: string): string {
  return `${CERTIFICATE_VERIFY_PATH}/${encodeURIComponent(certificateId)}`;
}

/** A module's cheat sheet. */
export function cheatSheetHref(courseId: string, moduleId: string): string {
  return `${CHEATSHEETS_PATH}/${courseSlug(courseId)}/${moduleId}`;
}

/** The flashcard deck of one module (`FlashcardDeck` opens it by module id). */
export function flashcardsDeckHref(moduleId: string): string {
  return `/flashcards?deck=${encodeURIComponent(moduleId)}`;
}

/** The three pages of one lesson, for the Read, Lab, Quiz switch and the outro. */
export function lessonPages(courseId: string, moduleId: string, lessonId: string) {
  return {
    read: lessonHref(courseId, moduleId, lessonId),
    lab: lessonLabHref(courseId, moduleId, lessonId),
    quiz: lessonQuizHref(courseId, moduleId, lessonId),
  };
}
export type LessonPages = ReturnType<typeof lessonPages>;
