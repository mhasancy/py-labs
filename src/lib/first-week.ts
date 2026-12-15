/**
 * The dashboard's "Your first week" checklist: six first steps for an ID made
 * in the last 14 days. Pure and client-safe. The dashboard asks `isFirstWeek`
 * first, so an older learner costs no extra database read.
 *
 * The Playground is left out on purpose: a Run sends no request, so the server
 * cannot know whether someone ran code.
 */
import type { ProgressSnapshot } from "@/lib/scoring";

export const FIRST_WEEK_MS = 14 * 86_400_000;

export type FirstWeekId = "lesson" | "lab" | "quiz" | "review" | "file" | "class";
export type FirstWeekItem = { id: FirstWeekId; label: string; href: string; done: boolean };

const LABELS: [FirstWeekId, string][] = [
  ["lesson", "Finish a lesson"],
  ["lab", "Pass a Lab task"],
  ["quiz", "Take a lesson quiz"],
  ["review", "Practise with flashcards or review"],
  ["file", "Save a program to your Drive"],
  ["class", "Join a class or start one"],
];

/** `createdAt` and `now` are milliseconds. */
export function isFirstWeek(createdAt: number, now: number): boolean {
  return now - createdAt < FIRST_WEEK_MS;
}

export function firstWeekChecklist(input: {
  createdAt: number;
  now: number;
  progress: Pick<ProgressSnapshot, "lessons" | "exercises" | "quizzes">;
  reviewTotal: number;
  hasFile: boolean;
  inClass: boolean;
  hrefs: Record<FirstWeekId, string>;
}): FirstWeekItem[] | null {
  if (!isFirstWeek(input.createdAt, input.now)) return null;
  const done: Record<FirstWeekId, boolean> = {
    lesson: Object.values(input.progress.lessons).some((lesson) => lesson.completed),
    lab: Object.values(input.progress.exercises).some((exercise) => exercise.passed),
    quiz: Object.keys(input.progress.quizzes).some((key) => key.startsWith("lesson:")),
    review: input.reviewTotal > 0,
    file: input.hasFile,
    class: input.inClass,
  };
  const items = LABELS.map(([id, label]) => ({ id, label, href: input.hrefs[id], done: done[id] }));
  return items.every((item) => item.done) ? null : items;
}
