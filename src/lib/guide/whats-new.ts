/**
 * "What's new" on /guide: a short, dated list of what changed for learners and
 * teachers. Newest first, at most 8 items; drop the oldest when you add one.
 * Each item points at the guide entry that explains the feature.
 *
 * Server-only use: the guide page renders it. Do not import it into a client
 * component (AGENTS.md, UI speed).
 */
export type WhatsNewItem = { date: string; entryId: string; text: string };

export const WHATS_NEW: readonly WhatsNewItem[] = [
  { date: "2026-12-19", entryId: "lesson-activities", text: "Eleven of the newest lessons, from binary search and stacks to validation and SQLite, now have Watch it run: step through a short program and watch each name change." },
  { date: "2026-12-19", entryId: "find-your-way", text: "The More menu is now Explore, in two groups, with interview questions and the teachers page. The footer has four columns." },
  { date: "2026-12-15", entryId: "playground", text: "Draw real charts with Matplotlib: plt.show() puts them under the output in the Playground, lessons and Labs. Two new lessons in Data and databases show how." },
  { date: "2026-12-15", entryId: "courses", text: "A new Data and databases module in Practical Python: SQLite tables and questions, a text bar chart, and NumPy arrays." },
  { date: "2026-12-15", entryId: "courses", text: "A new Testing and tidy code module in Practical Python: assert, unittest, doctest, dataclasses and enums." },
  { date: "2026-12-15", entryId: "lesson-quizzes", text: "Every lesson quiz now draws 12 questions from a bigger set, so a retake is not the same quiz twice." },
  { date: "2026-12-14", entryId: "courses", text: "A new Data structures and algorithms module in Python in Depth: Big-O in plain words, binary search, two sorts, stacks and queues." },
  { date: "2026-12-14", entryId: "lesson-quizzes", text: "Without an ID you can practise a lesson quiz: it is marked, but nothing is saved." },
];
