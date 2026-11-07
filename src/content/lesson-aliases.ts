/**
 * Hidden lessons that were merged into a surviving lesson (THREE_COURSE_PLAN
 * "Lesson ids never change"). The survivor keeps its id; a learner who completed
 * the hidden lesson counts as having completed the survivor. Progress rows are
 * never rewritten or deleted, and hidden lessons award nothing new.
 */
export const LESSON_ALIASES: Readonly<Record<string, readonly string[]>> = {
  "first-program": ["syntax-comments"],
  operators: ["operator-precedence"],
  lists: ["list-algorithms"],
  dictionaries: ["dict-methods"],
  sets: ["sets-dicts"],
  "function-arguments": ["variable-arguments"],
  recursion: ["scope-recursion"],
  "datetime-dates": ["datetime-parsing"],
};

/** The lesson id followed by every hidden id whose completion also counts for it. */
export function completionIds(lessonId: string): string[] {
  return [lessonId, ...(LESSON_ALIASES[lessonId] ?? [])];
}
