/**
 * Whether a learner has done a class assignment (feature showcase plan T8).
 * Pure: the caller passes the learner's progress, read once by the page with
 * `progressFor` or the class roster, and the Lab task ids of a lesson. Display
 * only; it never grants anything.
 */
import { FINAL_PASS_RATIO } from "@/lib/pass-mark";

export type AssignmentLike = { kind: "lesson" | "lesson_quiz" | "module_exam" | "final_exam" | "lab"; targetId: string };

export type AssignmentProgress = {
  /** Completed lesson ids. */
  lessons: Set<string>;
  /** Quiz bests keyed `scope:targetId`, as in ProgressSnapshot. */
  quizzes: Map<string, { best: number; total: number }>;
  /** Solved Lab task progress ids (`labTaskProgressId`). */
  labSolved: Set<string>;
};

/** The `scope:targetId` key a quiz-type assignment is marked by. */
export function assignmentQuizKey(assignment: AssignmentLike): string | null {
  if (assignment.kind === "lesson_quiz") return `lesson:${assignment.targetId}`;
  if (assignment.kind === "module_exam") return `module:${assignment.targetId}`;
  if (assignment.kind === "final_exam") return `final:${assignment.targetId}`;
  return null;
}

const passed = (best: { best: number; total: number } | undefined) =>
  Boolean(best && best.total > 0 && best.best / best.total >= FINAL_PASS_RATIO);

export function assignmentDone(
  assignment: AssignmentLike,
  progress: AssignmentProgress,
  labTaskIds: (lessonId: string) => string[],
): boolean {
  switch (assignment.kind) {
    case "lesson":
      return progress.lessons.has(assignment.targetId);
    case "lesson_quiz":
      return progress.quizzes.has(`lesson:${assignment.targetId}`);
    case "module_exam":
      return passed(progress.quizzes.get(`module:${assignment.targetId}`));
    case "final_exam":
      return passed(progress.quizzes.get(`final:${assignment.targetId}`));
    case "lab": {
      const ids = labTaskIds(assignment.targetId);
      return ids.length > 0 && ids.every((id) => progress.labSolved.has(id));
    }
  }
}

/** "20 Dec 2026" for a YYYY-MM-DD due date, read in UTC like every due comparison. */
export function formatDueDate(dueOn: string): string {
  return new Date(`${dueOn}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

/** Past its due day: due dates are whole UTC days, compared as YYYY-MM-DD text. */
export const isOverdue = (dueOn: string | null, todayUtc: string) => Boolean(dueOn && dueOn < todayUtc);
