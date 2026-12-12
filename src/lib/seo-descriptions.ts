import { DESCRIPTION_MAX, seoDescription } from "@/lib/lesson-seo";

/**
 * Search result descriptions for the pages that build theirs from curriculum
 * data. Kept here so one test can check every one against the length search
 * engines show (tests/seo-descriptions.test.ts): long enough to say what the
 * page holds, cut at a word before DESCRIPTION_MAX.
 */
export const DESCRIPTION_MIN = 100;

/**
 * The base sentence, then the first of the extra sentences that still fits,
 * so a description never ends cut off mid-thought.
 */
export function fitDescription(base: string, ...extras: string[]): string {
  const start = seoDescription(base);
  for (const extra of extras) {
    const candidate = `${start} ${extra}`;
    if (candidate.length <= DESCRIPTION_MAX) return candidate;
  }
  return start;
}

export function cheatSheetDescription(intro: string, moduleTitle: string): string {
  return fitDescription(
    intro,
    `A one-page ${moduleTitle} cheat sheet: copy each example, run it in the free Playground or print it.`,
    "Copy each example, run it in the free Playground or print the sheet.",
    "Copy, run or print each example.",
  );
}

export function courseQuizzesDescription(courseName: string): string {
  return seoDescription(
    `Free ${courseName} quizzes: a short quiz for every lesson with explanations when you finish, an exam for each module and the course's final exam.`,
  );
}

export function moduleQuizzesDescription(moduleTitle: string, blurb: string): string {
  return fitDescription(
    `Free Python quizzes on ${moduleTitle}: a short quiz for each lesson, with explanations when you finish, then the module exam.`,
    blurb,
  );
}

export function lessonLabDescription(lessonTitle: string): string {
  return seoDescription(
    `Practise ${lessonTitle} in Python: write, fix, predict and trace code in short Lab tasks that check your answer as you run it. Free, in your browser.`,
  );
}
