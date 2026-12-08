/**
 * What a note is about. The key lives in `notes.lesson_id`: a lesson id (every
 * note written before the dock), `module:<id>`, `course:<id>` or `general`.
 * Imports the curriculum, so client components receive the key and label as
 * props and never import this file.
 */
import "server-only";
import { getCourse, getLesson, getModule } from "@/content";
import { courseHref } from "./course-url";
import { pathForLesson, pathForModule } from "./routes";

export const GENERAL_NOTE_KEY = "general";
export const moduleNoteKey = (moduleId: string) => `module:${moduleId}`;
export const courseNoteKey = (courseId: string) => `course:${courseId}`;

export type NoteDescription = {
  /** `older` is a key whose lesson, module or course no longer exists. */
  kind: "lesson" | "module" | "course" | "general" | "older";
  label: string;
  href?: string;
};

export function describeNoteKey(key: string): NoteDescription {
  if (key === GENERAL_NOTE_KEY) return { kind: "general", label: "General" };
  if (key.startsWith("module:")) {
    const courseModule = getModule(key.slice("module:".length));
    if (courseModule) return { kind: "module", label: courseModule.title, href: pathForModule(courseModule.id) };
  } else if (key.startsWith("course:")) {
    const course = getCourse(key.slice("course:".length));
    if (course) return { kind: "course", label: course.name, href: course.released ? courseHref(course.id) : undefined };
  } else {
    const lesson = getLesson(key);
    if (lesson) return { kind: "lesson", label: lesson.title, href: pathForLesson(lesson.id) };
  }
  return { kind: "older", label: "Older note" };
}

/** Whether the server accepts new text under this key. */
export const isNoteKey = (key: unknown): key is string => typeof key === "string" && describeNoteKey(key).kind !== "older";
