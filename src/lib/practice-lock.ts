import type { Module } from "@/content";
import type { ProgressSnapshot } from "@/lib/scoring";

/**
 * A module's coding labs unlock once every lesson in it is complete and every
 * lesson quiz has a verified attempt. The practice page, the module page and
 * the lab submit action share this rule; the action rechecks it on primary.
 */
export function modulePracticeLock(courseModule: Module, progress: ProgressSnapshot) {
  const incompleteLessons = courseModule.lessons.filter((lesson) => !progress.lessons[lesson.id]?.completed);
  const incompleteQuizzes = courseModule.lessons.filter((lesson) => !progress.quizzes[`lesson:${lesson.id}`]);
  return { incompleteLessons, incompleteQuizzes, locked: incompleteLessons.length > 0 || incompleteQuizzes.length > 0 };
}

export const LAB_LOCKED_MESSAGE = "Finish this module's lessons and lesson quizzes to unlock its labs.";
