import "server-only";
/**
 * Server-side exercise authority. Clients receive a projection without the
 * reference solution or hints; those are revealed through actions that record
 * the XP penalty first, so a learner cannot read them and still claim full XP.
 */
import { getLesson, loadLesson, MODULES, moduleForLesson, type CodingLab, type Exercise } from "@/content";
import { EXERCISE_BASE_XP, type ExerciseDifficulty } from "@/lib/xp/contracts";

/** What an exercise editor may know before any reveal. */
export type ClientExercise = Pick<Exercise, "prompt" | "starter" | "expectedOutput" | "tests"> & {
  hintCount: number;
  /** Server-derived full reward; hints and a revealed solution reduce it. */
  baseXp: number;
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

/** Difficulty is curriculum-owned; a client-supplied value is never trusted. */
export function exerciseDifficulty(exerciseId: string): ExerciseDifficulty {
  if (exerciseId.startsWith(PRACTICE_PREFIX)) return "very_hard";
  const lesson = getLesson(exerciseId);
  if (!lesson) return "medium";
  const courseModule = moduleForLesson(lesson.id);
  if (!courseModule) return "medium";
  if (courseModule.id === "getting-started") return "easy";
  if (courseModule.id === "basics" || courseModule.id === "data-structures") return "medium";
  if (courseModule.id === "functions-modules" || courseModule.id === "oop-exceptions") return "hard";
  return "very_hard";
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
    baseXp: EXERCISE_BASE_XP[exerciseDifficulty(exerciseId)],
  };
}
