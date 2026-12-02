/**
 * Live curriculum facts for /docs and its FAQ, read from the generated content
 * bundle so the guide cannot fall behind the courses. Server only: the docs
 * page builds this and hands the small result to the client component, which
 * never imports the bundle itself.
 */
import { COURSES, FINAL_EXAM_SIZE, LESSONS, MODULE_EXAM_SIZE, STATS, courseModules } from "@/content";
import { MAX_FONT_SCALE, MIN_FONT_SCALE } from "@/lib/font-size";
import { LAB_TASK_KINDS } from "@/lib/lab-tasks";

export type DocsCourse = {
  id: string;
  name: string;
  badge: string;
  lessons: number;
  modules: { id: string; title: string; lessons: number }[];
};

export type DocsFacts = {
  courses: DocsCourse[];
  modules: number;
  lessons: number;
  questions: number;
  /** Questions in one lesson quiz, or null when quizzes differ in size. */
  quizSize: number | null;
  labTasks: number;
  labTaskKinds: number;
  exercises: number;
  referenceEntries: number;
  moduleExamSize: number;
  finalExamSize: number;
  minFontPercent: number;
  maxFontPercent: number;
};

export function docsFacts(): DocsFacts {
  const courses = COURSES.map((course) => {
    const modules = courseModules(course.id).map((m) => ({ id: m.id, title: m.title, lessons: m.lessons.length }));
    return {
      id: course.id,
      name: course.name,
      badge: course.badge,
      lessons: modules.reduce((sum, m) => sum + m.lessons, 0),
      modules,
    };
  });
  const sizes = new Set(LESSONS.map((lesson) => lesson.quizCount));
  return {
    courses,
    modules: STATS.modules,
    lessons: STATS.lessons,
    questions: STATS.questions,
    quizSize: sizes.size === 1 ? [...sizes][0] : null,
    labTasks: STATS.labTasks,
    labTaskKinds: LAB_TASK_KINDS.length,
    exercises: STATS.exercises,
    referenceEntries: STATS.referenceEntries,
    moduleExamSize: MODULE_EXAM_SIZE,
    finalExamSize: FINAL_EXAM_SIZE,
    minFontPercent: Math.round(MIN_FONT_SCALE * 100),
    maxFontPercent: Math.round(MAX_FONT_SCALE * 100),
  };
}
