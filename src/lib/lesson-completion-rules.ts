/**
 * Lessons whose page carries no per-user state (no complete button).
 * Passing the lesson quiz completes them instead. Pure data, so the browser
 * tests can follow the same rule as the server.
 */
export const QUIZ_COMPLETED_LESSONS: ReadonlySet<string> = new Set(["first-program"]);
