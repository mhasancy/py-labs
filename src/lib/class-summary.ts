import type { ClassRoster } from "@/db/queries/classes";

/** A lesson quiz counts as weak only when at least this many learners took it. */
export const WEAK_QUIZ_MIN_TAKERS = 3;
/** How many weak quizzes the class page names. */
export const WEAK_QUIZ_COUNT = 3;

export type ClassSummary = {
  lessonsDone: { lessonId: string; title: string; done: number }[];
  weakQuizzes: { targetId: string; title: string; average: number }[];
};

/**
 * What a teacher sees at the top of a class (competitor review plan T6), built
 * from the roster already read, so it costs no query. `lessons` is the course
 * order; ids no longer in it are ignored.
 */
export function classSummary(roster: ClassRoster, lessons: readonly { id: string; title: string }[]): ClassSummary {
  const done = new Map<string, number>();
  const ratios = new Map<string, number[]>();
  for (const member of roster.members) {
    for (const lessonId of new Set(member.lessons)) done.set(lessonId, (done.get(lessonId) ?? 0) + 1);
    for (const quiz of member.quizzes) {
      if (quiz.scope !== "lesson" || quiz.total <= 0) continue;
      const list = ratios.get(quiz.targetId) ?? [];
      list.push(quiz.best / quiz.total);
      ratios.set(quiz.targetId, list);
    }
  }
  const titles = new Map(lessons.map((lesson) => [lesson.id, lesson.title]));
  const weakQuizzes = [...ratios]
    .filter(([targetId, list]) => titles.has(targetId) && list.length >= WEAK_QUIZ_MIN_TAKERS)
    .map(([targetId, list]) => ({ targetId, title: titles.get(targetId)!, average: list.reduce((sum, value) => sum + value, 0) / list.length }))
    .sort((a, b) => a.average - b.average || a.title.localeCompare(b.title))
    .slice(0, WEAK_QUIZ_COUNT);
  return {
    lessonsDone: lessons.map((lesson) => ({ lessonId: lesson.id, title: lesson.title, done: done.get(lesson.id) ?? 0 })),
    weakQuizzes,
  };
}
