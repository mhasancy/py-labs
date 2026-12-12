/**
 * The dashboard's "Today's warm-up": one short thing to do today, chosen from
 * what the learner already has. Due review questions come first, then a lesson
 * they opened and did not finish, then a few flashcards from the module they
 * read last. Display only: it awards nothing and changes no rule.
 */

/** Questions in one review session: `dueAssessmentReviews` reads at most this many (src/lib/assessment.ts). */
export const REVIEW_SESSION_CARDS = 20;

export type WarmUp =
  | { kind: "review"; due: number; minutes: number; href: string }
  | { kind: "lesson"; title: string; href: string }
  | { kind: "flashcards"; moduleTitle?: string; href: string };

export type LessonState = { completed: boolean; viewedAt: number };

export type WarmUpInput = {
  /** Review questions due now, as `/review` counts them. */
  due: number;
  /** The learner's lesson rows, by lesson id. */
  lessons: Record<string, LessonState>;
  /** The lesson the dashboard already offers as "Continue learning"; not offered twice. */
  nextLessonId?: string;
  /** Title, page and module of a lesson id, or undefined for one no longer served. */
  lessonInfo: (id: string) => { title: string; href: string; moduleId: string; moduleTitle: string } | undefined;
};

/** The most recently viewed of the given lesson ids that is still served. */
function lastViewed(input: WarmUpInput, ids: string[]) {
  return ids
    .map((id) => ({ id, info: input.lessonInfo(id), viewedAt: input.lessons[id].viewedAt }))
    .filter((row) => row.info)
    .sort((a, b) => b.viewedAt - a.viewedAt)[0];
}

export function chooseWarmUp(input: WarmUpInput): WarmUp {
  if (input.due > 0) {
    // About a minute a question, for the questions one session shows.
    const minutes = Math.min(input.due, REVIEW_SESSION_CARDS);
    return { kind: "review", due: input.due, minutes, href: "/review" };
  }
  const ids = Object.keys(input.lessons);
  const unfinished = lastViewed(
    input,
    ids.filter((id) => !input.lessons[id].completed && id !== input.nextLessonId),
  );
  if (unfinished?.info) return { kind: "lesson", title: unfinished.info.title, href: unfinished.info.href };
  const last = lastViewed(input, ids);
  return last?.info
    ? { kind: "flashcards", moduleTitle: last.info.moduleTitle, href: `/flashcards?deck=${encodeURIComponent(last.info.moduleId)}` }
    : { kind: "flashcards", href: "/flashcards" };
}

/** The card's main sentence. */
export function warmUpText(warmUp: WarmUp): string {
  if (warmUp.kind === "review") {
    const questions = warmUp.due === 1 ? "1 question is" : `${warmUp.due} questions are`;
    return `${questions} due for review. About ${warmUp.minutes} ${warmUp.minutes === 1 ? "minute" : "minutes"}.`;
  }
  if (warmUp.kind === "lesson") return `Pick up where you stopped: ${warmUp.title}.`;
  return warmUp.moduleTitle ? `Try 5 flashcards from ${warmUp.moduleTitle}.` : "Try 5 flashcards.";
}

/** The streak line under it. A review session does not count toward the streak, so the line names what does. */
export function streakLine(streak: number): string {
  return streak > 0
    ? `You are on a ${streak}-day streak. A lesson, exercise or quiz today keeps it going.`
    : "A lesson, exercise or quiz today starts a streak.";
}
