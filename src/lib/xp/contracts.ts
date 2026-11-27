/** The practice result contract. The XP table itself lives in ./rules.ts. */
export type ExerciseSubmissionResult = {
  exerciseId: string;
  status: "solved" | "solution_revealed" | "unsolved";
  hintsUsed: number;
  alreadySolved: boolean;
};
