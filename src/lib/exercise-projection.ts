import "server-only";
/**
 * Server-side exercise authority. Clients receive a projection without the
 * reference solution or hints; those are revealed through actions that record
 * the reveal first, so a revealed solution is always on record.
 */
import { loadLesson, MODULES, type CodingLab, type Exercise, type LabTask, type LabTaskKind } from "@/content";

/** What an exercise editor may know before any reveal. */
export type ClientExercise = Pick<Exercise, "prompt" | "starter" | "expectedOutput" | "tests"> & {
  hintCount: number;
};

const PRACTICE_PREFIX = "practice:";
const LAB_PREFIX = "lab:";

/** Splits `lab:<lessonId>:<taskId>`; undefined for any other id. */
export function parseLabTaskId(exerciseId: string): { lessonId: string; taskId: string } | undefined {
  if (!exerciseId.startsWith(LAB_PREFIX)) return undefined;
  const [lessonId, taskId, extra] = exerciseId.slice(LAB_PREFIX.length).split(":");
  return lessonId && taskId && extra === undefined ? { lessonId, taskId } : undefined;
}

/** The lesson Lab task behind a `lab:` progress id. */
export async function findLabTask(exerciseId: string): Promise<LabTask | undefined> {
  const parsed = parseLabTaskId(exerciseId);
  if (!parsed) return undefined;
  return (await loadLesson(parsed.lessonId))?.labTasks?.find((task) => task.id === parsed.taskId);
}

/**
 * Self-reported pass rule for a Lab task. Browser output is never proof; this
 * only decides the practice verdict. `predict` also needs the typed prediction
 * to match, `refactor` needs the stated source rule, `trace` is checked
 * separately cell by cell (checkLabTrace).
 */
export function labTaskPassed(
  task: Partial<Pick<LabTask, "kind" | "requires" | "forbids">> & Pick<Exercise, "expectedOutput">,
  attempt: { reportedOutput?: string; prediction?: string; code?: string },
): boolean {
  // A trace task passes only through its table (checkLabTrace), never by output.
  if (task.kind === "trace") return false;
  const expected = task.expectedOutput?.trim();
  if (expected === undefined || attempt.reportedOutput?.trim() !== expected) return false;
  if (task.kind === "predict" && attempt.prediction?.trim() !== expected) return false;
  const code = attempt.code ?? "";
  if (task.requires?.some((part) => !code.includes(part))) return false;
  if (task.forbids?.some((part) => code.includes(part))) return false;
  return true;
}

/** Resolves a lesson exercise, a `practice:<labId>` module lab or a `lab:` lesson task. */
export async function findExercise(exerciseId: string): Promise<(Exercise & Partial<LabTask>) | undefined> {
  if (exerciseId.startsWith(LAB_PREFIX)) return findLabTask(exerciseId);
  if (exerciseId.startsWith(PRACTICE_PREFIX)) {
    const labId = exerciseId.slice(PRACTICE_PREFIX.length);
    return MODULES.flatMap((courseModule) => courseModule.practice?.labs ?? []).find((lab) => lab.id === labId);
  }
  return (await loadLesson(exerciseId))?.exercise;
}

/** The module that owns a `practice:<labId>` lab; undefined for a lesson exercise. */
export function labModule(exerciseId: string) {
  if (!exerciseId.startsWith(PRACTICE_PREFIX)) return undefined;
  const labId = exerciseId.slice(PRACTICE_PREFIX.length);
  return MODULES.find((courseModule) => courseModule.practice?.labs.some((lab) => lab.id === labId));
}

/** A module lab as a client editor sees it. */
export type ClientLab = ClientExercise & { id: string; title: string };

export function clientLab(lab: CodingLab): ClientLab {
  return { ...clientExercise(lab), id: lab.id, title: lab.title };
}

/** A lesson Lab task as a client sees it: no solution, hints, source rule or trace rows. */
export type ClientLabTask = ClientExercise & {
  id: string;
  kind: LabTaskKind;
  title: string;
  trace?: { columns: string[]; rowCount: number };
};

export function clientLabTask(task: LabTask): ClientLabTask {
  return {
    ...clientExercise(task),
    id: task.id,
    kind: task.kind,
    title: task.title,
    ...(task.trace ? { trace: { columns: task.trace.columns, rowCount: task.trace.rows.length } } : {}),
  };
}

export function clientExercise(exercise: Exercise): ClientExercise {
  const { prompt, starter, expectedOutput, tests } = exercise;
  return {
    prompt,
    starter,
    ...(expectedOutput !== undefined ? { expectedOutput } : {}),
    ...(tests !== undefined ? { tests } : {}),
    hintCount: exercise.hints.length,
  };
}
