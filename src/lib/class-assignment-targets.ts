/**
 * What a class assignment points at (feature showcase plan T8): its title and
 * address, the choices the teacher's form offers, and what progress a page has
 * to read to mark it. Server only: it reads the curriculum, which never goes
 * to a client component; the form receives plain option lists.
 */
import "server-only";
import { COURSES, LESSONS, MODULES, getCourse, getLesson, getModule, moduleForLesson } from "@/content";
import type { AssignmentKind, ClassAssignment } from "@/db/queries/classes";
import { finalExamHref } from "@/lib/course-url";
import { assignmentQuizKey } from "@/lib/class-assignment-status";
import { labTaskProgressId } from "@/lib/lab-tasks";
import { pathForLesson, pathForLessonLab, pathForLessonQuiz, pathForModuleExam } from "@/lib/routes";

export type AssignmentTarget = { title: string; courseName: string; href: string };
export type AssignmentOption = { value: string; label: string };

export const ASSIGNMENT_KIND_LABELS: Record<AssignmentKind, string> = {
  lesson: "Lesson",
  lesson_quiz: "Lesson quiz",
  module_exam: "Module exam",
  final_exam: "Final exam",
  lab: "Lesson Lab",
};

const releasedCourse = (id: string | undefined) => {
  const course = id ? getCourse(id) : undefined;
  return course?.released ? course : undefined;
};

/** The assignment's target, or null when it is no longer in a released course. */
export function assignmentTarget(kind: AssignmentKind, targetId: string): AssignmentTarget | null {
  if (kind === "final_exam") {
    const course = releasedCourse(targetId);
    return course ? { title: `${course.name} final exam`, courseName: course.name, href: finalExamHref(course.id) } : null;
  }
  if (kind === "module_exam") {
    const courseModule = getModule(targetId);
    const course = releasedCourse(courseModule?.course);
    return courseModule && course ? { title: `${courseModule.title} exam`, courseName: course.name, href: pathForModuleExam(courseModule.id) } : null;
  }
  const lesson = getLesson(targetId);
  const course = releasedCourse(moduleForLesson(targetId)?.course);
  if (!lesson || !course) return null;
  if (kind === "lesson") return { title: lesson.title, courseName: course.name, href: pathForLesson(lesson.id) };
  if (kind === "lesson_quiz") {
    return lesson.quizCount > 0 ? { title: `${lesson.title} quiz`, courseName: course.name, href: pathForLessonQuiz(lesson.id) } : null;
  }
  return lesson.labIndex?.length ? { title: `${lesson.title} Lab`, courseName: course.name, href: pathForLessonLab(lesson.id) } : null;
}

/** The Lab task progress ids of a lesson, in order. */
export function labTaskIds(lessonId: string): string[] {
  return (getLesson(lessonId)?.labIndex ?? []).map((task) => labTaskProgressId(lessonId, task.id));
}

/** Every choice the teacher's form offers, per kind, in course order. */
export function assignmentOptions(): Record<AssignmentKind, AssignmentOption[]> {
  const released = new Set(COURSES.filter((course) => course.released).map((course) => course.id));
  const courseName = (id: string) => getCourse(id)?.name ?? "";
  const lessons = LESSONS.flatMap((lesson) => {
    const courseModule = moduleForLesson(lesson.id);
    return courseModule && released.has(courseModule.course) ? [{ lesson, course: courseName(courseModule.course) }] : [];
  });
  return {
    lesson: lessons.map(({ lesson, course }) => ({ value: lesson.id, label: `${course}: ${lesson.title}` })),
    lesson_quiz: lessons.filter(({ lesson }) => lesson.quizCount > 0).map(({ lesson, course }) => ({ value: lesson.id, label: `${course}: ${lesson.title} quiz` })),
    lab: lessons.filter(({ lesson }) => lesson.labIndex?.length).map(({ lesson, course }) => ({ value: lesson.id, label: `${course}: ${lesson.title} Lab` })),
    module_exam: MODULES.filter((courseModule) => released.has(courseModule.course)).map((courseModule) => ({
      value: courseModule.id,
      label: `${courseName(courseModule.course)}: ${courseModule.title} exam`,
    })),
    final_exam: COURSES.filter((course) => course.released).map((course) => ({ value: course.id, label: `${course.name} final exam` })),
  };
}

/** What `progressFor` must read to mark these assignments for one learner. */
export function assignmentProgressWant(assignments: readonly Pick<ClassAssignment, "kind" | "targetId">[]) {
  const lessonIds: string[] = [];
  const quizKeys: string[] = [];
  const exerciseIds: string[] = [];
  for (const assignment of assignments) {
    if (assignment.kind === "lesson") lessonIds.push(assignment.targetId);
    else if (assignment.kind === "lab") exerciseIds.push(...labTaskIds(assignment.targetId));
    else {
      const key = assignmentQuizKey(assignment);
      if (key) quizKeys.push(key);
    }
  }
  return { lessonIds, quizKeys, exerciseIds };
}
