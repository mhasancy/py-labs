import type { Module } from "@/content";
import type { ProgressSnapshot } from "@/lib/scoring";

/**
 * A module's coding labs unlock once every lesson in it is complete and every
 * lesson quiz has a verified attempt. The practice page, the module page and
 * the lab submit action share this rule; the action rechecks it on primary.
 */
export function modulePracticeLock(courseModule: Module, progress: ProgressSnapshot, offLessonIds: readonly string[] = []) {
  // A lesson with its timer turned off by an admin waives both requirements.
  const needed = courseModule.lessons.filter((lesson) => !offLessonIds.includes(lesson.id));
  const incompleteLessons = needed.filter((lesson) => !progress.lessons[lesson.id]?.completed);
  const incompleteQuizzes = needed.filter((lesson) => !progress.quizzes[`lesson:${lesson.id}`]);
  return { incompleteLessons, incompleteQuizzes, locked: incompleteLessons.length > 0 || incompleteQuizzes.length > 0 };
}

/**
 * For lock checks only: lessons whose study timer an admin turned off count as
 * complete, so the labs, module exam and final exam they gate open without a
 * completion row (and without XP). Display code keeps the real snapshot.
 */
export function withTimerOff(progress: ProgressSnapshot, offLessonIds: readonly string[]): ProgressSnapshot {
  if (!offLessonIds.length) return progress;
  const lessons = { ...progress.lessons };
  for (const id of offLessonIds) lessons[id] = { completed: true, viewedAt: lessons[id]?.viewedAt ?? 0 };
  return { ...progress, lessons };
}

export const LAB_LOCKED_MESSAGE = "Finish this module's lessons and lesson quizzes to unlock its labs.";
