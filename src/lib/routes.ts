/**
 * Server-side route lookups: id-only path builders that find a lesson's or
 * module's course, and the resolvers learning pages use to turn URL segments
 * back into curriculum objects. Pure string builders live in
 * `src/lib/course-url.ts`; this file imports the curriculum, so client
 * components never import it (they receive hrefs as props).
 */
import "server-only";
import { notFound, permanentRedirect } from "next/navigation";
import { COURSES, courseModules, getCourse, getLesson, getModule, moduleForLesson, survivorOf } from "@/content";
import type { Course, LessonMeta, Module } from "@/content";
import {
  cheatSheetHref,
  COURSES_PATH,
  courseSlug,
  LABS_PATH,
  lessonHref,
  lessonLabHref,
  lessonPages,
  lessonQuizHref,
  moduleExamHref,
  moduleHref,
  moduleLabHref,
  QUIZZES_PATH,
  CHEATSHEETS_PATH,
  type LessonPages,
} from "./course-url";
import { lessonIdFromSlug, lessonSlug } from "./lesson-url";

/** The course behind a URL slug, released or not; undefined for an unknown slug. */
export function courseFromSlug(slug: string): Course | undefined {
  return COURSES.find((course) => courseSlug(course.id) === slug);
}

/** A lesson id as stored, from a URL segment or an id merged into another lesson. */
export function canonicalLessonId(segment: string): string {
  const id = lessonIdFromSlug(segment);
  return getLesson(id) ? id : (survivorOf(id) ?? id);
}

/* ------------------------------------------------------- id-only paths */

export function pathForModule(moduleId: string): string {
  const courseModule = getModule(moduleId);
  return courseModule ? moduleHref(courseModule.course, courseModule.id) : COURSES_PATH;
}

export function pathForLesson(lessonId: string): string {
  const courseModule = moduleForLesson(lessonId);
  return courseModule ? lessonHref(courseModule.course, courseModule.id, lessonId) : COURSES_PATH;
}

export function pathForModuleLab(moduleId: string): string {
  const courseModule = getModule(moduleId);
  return courseModule ? moduleLabHref(courseModule.course, courseModule.id) : LABS_PATH;
}

export function pathForLessonLab(lessonId: string): string {
  const courseModule = moduleForLesson(lessonId);
  return courseModule ? lessonLabHref(courseModule.course, courseModule.id, lessonId) : LABS_PATH;
}

export function pathForLessonQuiz(lessonId: string): string {
  const courseModule = moduleForLesson(lessonId);
  return courseModule ? lessonQuizHref(courseModule.course, courseModule.id, lessonId) : QUIZZES_PATH;
}

export function pathForModuleExam(moduleId: string): string {
  const courseModule = getModule(moduleId);
  return courseModule ? moduleExamHref(courseModule.course, courseModule.id) : QUIZZES_PATH;
}

export function pathForCheatSheet(moduleId: string): string {
  const courseModule = getModule(moduleId);
  return courseModule ? cheatSheetHref(courseModule.course, courseModule.id) : CHEATSHEETS_PATH;
}

/** Read, Lab and Quiz paths of one lesson; undefined for an unknown lesson. */
export function pagesForLesson(lessonId: string): LessonPages | undefined {
  const courseModule = moduleForLesson(lessonId);
  return courseModule ? lessonPages(courseModule.course, courseModule.id, lessonId) : undefined;
}

/* ----------------------------------------------------------- resolvers */

/** The course for a URL slug, or a 404. Release checks stay with each page. */
export function requireCourse(slug: string): Course {
  const course = courseFromSlug(slug);
  if (!course) notFound();
  return course;
}

/**
 * The module for URL segments. A module that exists under another course is
 * sent to its canonical path with a 308; an unknown module is a 404.
 */
export function requireModule(
  courseSegment: string,
  moduleId: string,
  canonical: (courseId: string, moduleId: string) => string,
): { course: Course; courseModule: Module } {
  const courseModule = getModule(moduleId);
  const course = courseModule ? getCourse(courseModule.course) : undefined;
  if (!courseModule || !course) notFound();
  if (courseSlug(course.id) !== courseSegment) permanentRedirect(canonical(course.id, courseModule.id));
  return { course, courseModule };
}

/**
 * The lesson for URL segments. The lesson segment may be its reader slug, its
 * id or an id merged into another lesson; anything but the canonical path
 * (wrong course, wrong module, old id) gets a 308 to it. Unknown is a 404.
 */
export function requireLesson(
  courseSegment: string,
  moduleSegment: string,
  lessonSegment: string,
  canonical: (courseId: string, moduleId: string, lessonId: string) => string,
): { course: Course; courseModule: Module; lesson: LessonMeta } {
  const lesson = getLesson(canonicalLessonId(lessonSegment));
  const courseModule = lesson ? moduleForLesson(lesson.id) : undefined;
  const course = courseModule ? getCourse(courseModule.course) : undefined;
  if (!lesson || !courseModule || !course) notFound();
  if (courseSlug(course.id) !== courseSegment || courseModule.id !== moduleSegment || lessonSlug(lesson.id) !== lessonSegment) {
    permanentRedirect(canonical(course.id, courseModule.id, lesson.id));
  }
  return { course, courseModule, lesson };
}

/**
 * Where a lesson sits in its own course: the module number counts only that
 * course's modules, the way the course page numbers them, and the lesson
 * number counts the module's lessons. The first three modules of a course with
 * no prerequisite read as beginner friendly.
 */
export function lessonPosition(course: Course, courseModule: Module, lessonId: string) {
  const moduleNumber = courseModules(course.id).findIndex((item) => item.id === courseModule.id) + 1;
  const lessonNumber = courseModule.lessons.findIndex((item) => item.id === lessonId) + 1;
  return { moduleNumber, lessonNumber, beginner: course.prerequisite === null && moduleNumber <= 3 };
}

/** The course-wide number of a module's first lesson, as the module page numbers its lessons. */
export function firstLessonNumber(courseId: string, moduleId: string) {
  const siblings = courseModules(courseId);
  const position = Math.max(0, siblings.findIndex((item) => item.id === moduleId));
  return siblings.slice(0, position).reduce((total, unit) => total + unit.lessons.length, 1);
}

/** Static params for every module, as nested course and module segments. */
export function moduleParams(filter: (courseModule: Module, course: Course) => boolean = () => true) {
  return COURSES.flatMap((course) =>
    courseModules(course.id)
      .filter((courseModule) => filter(courseModule, course))
      .map((courseModule) => ({ course: courseSlug(course.id), module: courseModule.id })),
  );
}

/** Static params for every lesson, as nested course, module and lesson segments. */
export function lessonParams(filter: (lesson: LessonMeta, courseModule: Module, course: Course) => boolean = () => true) {
  return COURSES.flatMap((course) =>
    courseModules(course.id).flatMap((courseModule) =>
      courseModule.lessons
        .filter((lesson) => filter(lesson, courseModule, course))
        .map((lesson) => ({ course: courseSlug(course.id), module: courseModule.id, lesson: lessonSlug(lesson.id) })),
    ),
  );
}
