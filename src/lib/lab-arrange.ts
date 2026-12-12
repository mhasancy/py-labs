/**
 * "Arrange the lines" (WI-21): when a learner has used every written hint on a
 * Lab task, they can put the reference solution's lines back in order before
 * seeing any of it. Pure and free of curriculum imports, so the server actions
 * and tests share one rule. The client only ever receives the shuffled lines
 * with ids; the solved order is checked on the server.
 */
import { permutation } from "@/lib/quiz-kinds";
export { ARRANGE_KINDS, offersArrange } from "@/lib/lab-tasks";

/** Arrange is offered only for solutions of this many non-empty lines. */
export const ARRANGE_LIMITS = { min: 3, max: 15 } as const;

/** The solution's non-empty lines in order, indentation kept, trailing spaces dropped. */
export function solutionLines(solution: string): string[] {
  return solution
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/\s+$/, ""))
    .filter((line) => line.trim() !== "");
}

export type ArrangeLine = { id: string; text: string };

const lineId = (position: number) => `l${position}`;

/**
 * Shown order for a solution, or null when arrange is skipped: too few or too
 * many lines, or every order reads the same (all lines identical). Never the
 * solved order: when the seeded shuffle reads like the solution (repeated
 * lines), it is rotated until it does not.
 */
function shownOrder(seed: string, lines: string[]): number[] | null {
  if (lines.length < ARRANGE_LIMITS.min || lines.length > ARRANGE_LIMITS.max) return null;
  const base = permutation(`${seed}:arrange`, lines.length);
  for (let shift = 0; shift < base.length; shift += 1) {
    const order = [...base.slice(shift), ...base.slice(0, shift)];
    if (order.some((authored, position) => lines[authored] !== lines[position])) return order;
  }
  return null;
}

/** The shuffled lines a client may see, with stable ids; null when arrange is skipped. */
export function arrangeLines(seed: string, solution: string): ArrangeLine[] | null {
  const lines = solutionLines(solution);
  const order = shownOrder(seed, lines);
  return order ? order.map((authored, position) => ({ id: lineId(position), text: lines[authored] })) : null;
}

/**
 * Checks a submitted order of line ids. Lines with the same text are
 * interchangeable. `firstWrong` is the first position whose text is not the
 * solution's, or -1 when the order is right. An order that is not a full
 * permutation of the shown ids is invalid (null).
 */
export function checkArrangement(seed: string, solution: string, submitted: readonly string[]): { correct: boolean; firstWrong: number } | null {
  const shown = arrangeLines(seed, solution);
  if (!shown || submitted.length !== shown.length) return null;
  const text = new Map(shown.map((line) => [line.id, line.text]));
  if (new Set(submitted).size !== submitted.length || submitted.some((id) => !text.has(id))) return null;
  const lines = solutionLines(solution);
  const firstWrong = submitted.findIndex((id, position) => text.get(id) !== lines[position]);
  return { correct: firstWrong === -1, firstWrong };
}

/** How many lines the line-by-line reveal can show: the solution's non-empty lines. */
export const revealableLineCount = (solution: string) => solutionLines(solution).length;

/**
 * The solution up to and including its `count`th non-empty line, blank lines
 * between kept, so a partial reveal reads like the start of the real program.
 */
export function revealSolutionLines(solution: string, count: number): string {
  const all = solution.replace(/\r\n?/g, "\n").replace(/\s+$/, "").split("\n");
  let seen = 0;
  const out: string[] = [];
  for (const line of all) {
    if (seen >= count) break;
    out.push(line.replace(/\s+$/, ""));
    if (line.trim() !== "") seen += 1;
  }
  return out.join("\n");
}
