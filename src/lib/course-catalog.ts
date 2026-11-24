import { COURSES, LEGACY_COURSE, courseModules, getCourse } from "@/content";
import type { Course, Module } from "@/content";
import { courseHref } from "@/lib/course-url";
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
 * Where `/course` lands (owner decision 2026-11-07: the live legacy course).
 * `next.config.ts` holds the same path as a literal; a test keeps them equal.
 */
export const DEFAULT_COURSE_PATH = courseHref(LEGACY_COURSE.id);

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

/** Every course in catalog order: the live course first, then the announced ones. */
export function courseCatalog(progress: ProgressSnapshot): CourseSummary[] {
  return COURSES.map((course) => summarizeCourse(course, progress));
}

/** A released course by id, or undefined (unknown and unreleased ids are a 404). */
export function releasedCourse(courseId: string): Course | undefined {
  const course = getCourse(courseId);
  return course?.released ? course : undefined;
}

/** The course that owns a module. Every module names one; the build validates it. */
export function courseOfModule(courseModule: Module): Course {
  return getCourse(courseModule.course) ?? LEGACY_COURSE;
}

/** "3 h 20 min" style study time for a course card. */
export function formatStudyTime(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}
