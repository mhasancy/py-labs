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
  { date: "2026-12-20", entryId: "playground", text: "The Playground's examples (a question, a turtle star, a chart, a step-through and NumPy) now sit above the editor. Its toolbar fits on one line: every button but Run and Stop is an icon, and pointing at it or tabbing to it shows its name." },
  { date: "2026-12-20", entryId: "find-your-way", text: "The Explore menu now has three groups: Practise, Look things up, and Classes and rankings." },
  { date: "2026-12-19", entryId: "lesson-activities", text: "Eleven of the newest lessons, from binary search and stacks to validation and SQLite, now have Watch it run: step through a short program and watch each name change." },
  { date: "2026-12-19", entryId: "find-your-way", text: "The More menu is now Explore, in two groups, with interview questions and the teachers page. The footer has four columns." },
  { date: "2026-12-15", entryId: "playground", text: "Draw real charts with Matplotlib: plt.show() puts them under the output in the Playground, lessons and Labs. Two new lessons in Data and databases show how." },
  { date: "2026-12-15", entryId: "courses", text: "A new Data and databases module in Practical Python: SQLite tables and questions, a text bar chart, and NumPy arrays." },
  { date: "2026-12-15", entryId: "courses", text: "A new Testing and tidy code module in Practical Python: assert, unittest, doctest, dataclasses and enums." },
  { date: "2026-12-15", entryId: "lesson-quizzes", text: "Every lesson quiz now draws 12 questions from a bigger set, so a retake is not the same quiz twice." },
];
