import "server-only";
/**
 * Server-side exercise authority. Clients receive a projection without the
 * reference solution or hints; those are revealed through actions that record
 * the reveal first, so a viewed solution cannot later count as solved practice.
 */
import { loadLesson, MODULES, type CodingLab, type Exercise } from "@/content";

/** What an exercise editor may know before any reveal. */
export type ClientExercise = Pick<Exercise, "prompt" | "starter" | "expectedOutput" | "tests"> & {
  hintCount: number;
};

const PRACTICE_PREFIX = "practice:";

/** Resolves a lesson exercise or a `practice:<labId>` module lab. */
export async function findExercise(exerciseId: string): Promise<Exercise | undefined> {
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
