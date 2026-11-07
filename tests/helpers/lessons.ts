import { readFileSync } from "node:fs";
import { join } from "node:path";
import { LESSONS, getCourse, moduleForLesson, type Lesson, type LessonBody } from "../../src/content";

/** Synchronous full lessons (meta + body) for tests; the app itself loads bodies lazily via loadLesson(). */
export const FULL_LESSONS: Lesson[] = LESSONS.map((meta) => ({
  ...meta,
  ...(JSON.parse(readFileSync(join(process.cwd(), "src/content/lessons", `${meta.id}.json`), "utf8")) as LessonBody),
}));

/** Lessons of released courses only; the others are locked for learners. */
export const RELEASED_LESSONS: Lesson[] = FULL_LESSONS.filter((lesson) => getCourse(moduleForLesson(lesson.id)?.course ?? "")?.released);
