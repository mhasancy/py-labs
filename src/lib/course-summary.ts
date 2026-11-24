import "server-only";
import { COURSES, courseModules, getCourse, type Course } from "@/content";
import { courseUnlocked } from "@/db/queries/certificates";
import type { ProgressSnapshot } from "@/lib/scoring";

/** What a course card and the course page show for one learner (or a guest). */
export type CourseSummary = {
  course: Course;
  prerequisite?: Course;
  modules: number;
  lessons: number;
  minutes: number;
  /** Lessons this learner completed; 0 for a guest. */
  completed: number;
  /**
   * "open": released and available to this learner; "locked": released but the
   * prerequisite is not met yet (or a guest, for a course with a prerequisite);
   * "soon": not released.
   */
  state: "open" | "locked" | "soon";
};

/**
 * Summaries for every course, in registry order. Unlock state reads primary
 * through courseUnlocked, the same decision beginQuiz and submitExercise use.
 */
export async function courseSummaries(userId: number | null, progress: ProgressSnapshot): Promise<CourseSummary[]> {
  return Promise.all(COURSES.map((course) => courseSummary(course, userId, progress)));
}

export async function courseSummary(course: Course, userId: number | null, progress: ProgressSnapshot): Promise<CourseSummary> {
  const lessons = courseModules(course.id).flatMap((courseModule) => courseModule.lessons);
  let state: CourseSummary["state"] = "soon";
  if (course.released) {
    if (!course.prerequisite) state = "open";
    else state = userId !== null && (await courseUnlocked(userId, course.id)) ? "open" : "locked";
  }
  return {
    course,
    prerequisite: course.prerequisite ? getCourse(course.prerequisite) : undefined,
    modules: courseModules(course.id).length,
    lessons: lessons.length,
    minutes: lessons.reduce((total, lesson) => total + lesson.minutes, 0),
    completed: lessons.filter((lesson) => progress.lessons[lesson.id]?.completed).length,
    state,
  };
}
