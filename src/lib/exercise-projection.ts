import "server-only";
/**
 * Server-side exercise authority. Clients receive a projection without the
 * reference solution or hints; those are revealed through actions that record
 * the reveal first, so a viewed solution cannot later count as solved practice.
 */
import { getLesson, loadLesson, moduleForLesson, MODULES, type CodingLab, type Exercise, type LabTask, type LabTaskKind } from "@/content";
import { labTaskProgressId, parseLabTaskId, refactorRuleMet, sameOutput } from "@/lib/lab-tasks";

/** What an exercise editor may know before any reveal. */
export type ClientExercise = Pick<Exercise, "prompt" | "starter" | "expectedOutput" | "tests"> & {
  hintCount: number;
};

const PRACTICE_PREFIX = "practice:";

/** Resolves a lesson exercise, a `practice:<labId>` module lab or a `lab:<lessonId>:<taskId>` Lab task. */
export async function findExercise(exerciseId: string): Promise<Exercise | LabTask | undefined> {
  if (exerciseId.startsWith(PRACTICE_PREFIX)) {
    const labId = exerciseId.slice(PRACTICE_PREFIX.length);
    return MODULES.flatMap((courseModule) => courseModule.practice?.labs ?? []).find((lab) => lab.id === labId);
  }
  const labTask = parseLabTaskId(exerciseId);
  if (labTask) return findLabTask(labTask.lessonId, labTask.taskId);
  return (await loadLesson(exerciseId))?.exercise;
}

/** One Lab task of a lesson that belongs to a module; undefined otherwise. */
export async function findLabTask(lessonId: string, taskId: string): Promise<LabTask | undefined> {
  if (!getLesson(lessonId)?.labIndex) return undefined;
  return (await loadLesson(lessonId))?.labTasks?.find((task) => task.id === taskId);
}

export const isLabTask = (exercise: Exercise | LabTask | undefined): exercise is LabTask =>
  Boolean(exercise && "kind" in exercise);

/** The module that owns a `practice:<labId>` lab; undefined for a lesson exercise or Lab task. */
export function labModule(exerciseId: string) {
  if (!exerciseId.startsWith(PRACTICE_PREFIX)) return undefined;
  const labId = exerciseId.slice(PRACTICE_PREFIX.length);
  return MODULES.find((courseModule) => courseModule.practice?.labs.some((lab) => lab.id === labId));
}

/**
 * The module whose course gates an exercise id: the lab's module, the owning
 * lesson's module for a Lab task, or the lesson's module for a lesson exercise.
 */
export function moduleForExercise(exerciseId: string) {
  const labTask = parseLabTaskId(exerciseId);
  return labModule(exerciseId) ?? moduleForLesson(labTask ? labTask.lessonId : exerciseId);
}

/**
 * Whether a saved practice attempt counts as passed. Output is self-reported
 * (browser runs can be forged), so this is practice status only. A Lab task
 * adds the checks the server can do itself: a typed prediction for `predict`
 * and the submitted source for `refactor`. A `trace` task only passes through
 * its table (checkLabTrace), never through a code save.
 */
export function practicePassed(
  exercise: Exercise | LabTask,
  attempt: { code: string; reportedOutput: string; prediction?: string },
): boolean {
  if (exercise.expectedOutput === undefined) return false;
  if (!isLabTask(exercise)) return attempt.reportedOutput.trim() === exercise.expectedOutput.trim();
  if (exercise.kind === "trace") return false;
  if (!sameOutput(attempt.reportedOutput, exercise.expectedOutput)) return false;
  if (exercise.kind === "predict") return attempt.prediction !== undefined && sameOutput(attempt.prediction, exercise.expectedOutput);
  if (exercise.kind === "refactor") return refactorRuleMet(attempt.code, exercise);
  return true;
}

/** A module lab as a client editor sees it. */
export type ClientLab = ClientExercise & { id: string; title: string };

export function clientLab(lab: CodingLab): ClientLab {
  return { ...clientExercise(`${PRACTICE_PREFIX}${lab.id}`, lab), id: lab.id, title: lab.title };
}

export function clientExercise(exerciseId: string, exercise: Exercise): ClientExercise {
  const { prompt, starter, expectedOutput, tests } = exercise;
  return {
    prompt,
    starter,
    ...(expectedOutput !== undefined ? { expectedOutput } : {}),
    ...(tests !== undefined ? { tests } : {}),
    hintCount: exercise.hints.length,
  };
}

/**
 * A Lab task as the browser sees it. A `predict` task never ships its expected
 * output (that is the answer) and a `trace` task ships only its column names
 * and row count. Refactor patterns stay on the server; the rule text explains them.
 */
export type ClientLabTask = ClientExercise & {
  progressId: string;
  id: string;
  kind: LabTaskKind;
  title: string;
  rule?: string;
  trace?: { columns: string[]; rowCount: number };
};

export function clientLabTask(lessonId: string, task: LabTask): ClientLabTask {
  const answerHidden = task.kind === "predict" || task.kind === "trace";
  return {
    progressId: labTaskProgressId(lessonId, task.id),
    id: task.id,
    kind: task.kind,
    title: task.title,
    prompt: task.prompt,
    starter: task.starter,
    ...(!answerHidden && task.expectedOutput !== undefined ? { expectedOutput: task.expectedOutput } : {}),
    ...(!answerHidden && task.tests !== undefined ? { tests: task.tests } : {}),
    hintCount: task.hints.length,
    ...(task.rule !== undefined ? { rule: task.rule } : {}),
    ...(task.trace ? { trace: { columns: task.trace.columns, rowCount: task.trace.rows.length } } : {}),
  };
}

/**
 * What "show the answer" reveals: the expected output for `predict`, the table
 * for `trace`, the reference solution otherwise.
 */
export function revealedAnswer(exercise: Exercise | LabTask): { solution: string; rows?: string[][] } {
  if (isLabTask(exercise) && exercise.kind === "predict") return { solution: exercise.expectedOutput ?? "" };
  if (isLabTask(exercise) && exercise.trace) return { solution: exercise.solution, rows: exercise.trace.rows };
  return { solution: exercise.solution };
}
