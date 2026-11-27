import { COURSES, FIRST_COURSE, courseModules, getCourse } from "@/content";
import type { Course, Module } from "@/content";
import { courseHref, finalExamHref, placementHref } from "@/lib/course-url";
import type { ProgressSnapshot } from "@/lib/scoring";

/**
 * Display summaries of the courses for the picker, the course page and Home.
 * Display only: whether a learner may take a course's assessments is decided
 * on primary by the server actions (see `courseUnlocked`), never from this.
 */

/** "open": released and listed. "coming-soon": announced, nothing is served yet. */
export type CourseAvailability = "open" | "coming-soon";

export type CourseSummary = {
  course: Course;
  availability: CourseAvailability;
  /** The course this one requires, if any. */
  prerequisite: Course | undefined;
  modules: Module[];
  lessons: number;
  minutes: number;
  /** Lessons the learner completed in this course (0 when signed out). */
  completed: number;
  href: string | undefined;
};

/**
 * Where `/course` lands: the first course (Python Foundations).
 * `next.config.ts` holds the same path as a literal; a test keeps them equal.
 */
export const DEFAULT_COURSE_PATH = courseHref(FIRST_COURSE.id);

export function summarizeCourse(course: Course, progress: ProgressSnapshot): CourseSummary {
  const modules = courseModules(course.id);
  const lessons = modules.flatMap((courseModule) => courseModule.lessons);
  const availability: CourseAvailability = course.released ? "open" : "coming-soon";
  return {
    course,
    availability,
    prerequisite: course.prerequisite ? getCourse(course.prerequisite) : undefined,
    modules,
    lessons: lessons.length,
    minutes: lessons.reduce((total, lesson) => total + lesson.minutes, 0),
    completed: lessons.filter((lesson) => progress.lessons[lesson.id]?.completed).length,
    href: availability === "open" ? courseHref(course.id) : undefined,
  };
}

/** Every course in catalog order, Foundations first. */
export function courseCatalog(progress: ProgressSnapshot): CourseSummary[] {
  return COURSES.map((course) => summarizeCourse(course, progress));
}

/** A released course by id, or undefined (unknown and unreleased ids are a 404). */
export function releasedCourse(courseId: string): Course | undefined {
  const course = getCourse(courseId);
  return course?.released ? course : undefined;
}

/**
 * The course a learner is working on: the first released course with a lesson
 * still to do, else the last released course. Display only (dashboard, Home).
 */
export function currentCourse(progress: ProgressSnapshot): Course {
  const released = COURSES.filter((course) => course.released);
  return (
    released.find((course) => courseModules(course.id).some((courseModule) => courseModule.lessons.some((lesson) => !progress.lessons[lesson.id]?.completed))) ??
    released.at(-1) ??
    FIRST_COURSE
  );
}

/** Where a final-scope attempt is retaken: the course final, or the placement exam for a `<course>:placement` target. */
export function finalAttemptHref(targetId: string): string {
  return targetId.endsWith(":placement") ? placementHref(targetId.slice(0, -":placement".length)) : finalExamHref(targetId);
}

/** "Python Foundations final exam" style label for a final-scope target. */
export function finalAttemptLabel(targetId: string): string {
  const placement = targetId.endsWith(":placement");
  const course = getCourse(placement ? targetId.slice(0, -":placement".length) : targetId);
  return course ? `${course.name} ${placement ? "placement exam" : "final exam"}` : "Final exam";
}

/** The course that owns a module. Every module names one; the build validates it. */
export function courseOfModule(courseModule: Module): Course {
  return getCourse(courseModule.course) ?? FIRST_COURSE;
}

/** "3 h 20 min" style study time for a course card. */
export function formatStudyTime(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}
