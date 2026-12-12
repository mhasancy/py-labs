/**
 * Lab task kinds and the pure pass rules shared by the server actions and the
 * Lab UI. No curriculum import and no server-only code, so client components
 * can use the labels and output comparison without pulling in lesson bodies.
 *
 * Everything here is practice: browser output can be forged, so a pass is
 * self-reported and never earns XP. The server still applies the rules it can
 * check itself (a typed prediction, the submitted source, a trace table).
 */

export const LAB_TASK_KINDS = ["write", "complete", "fix", "predict", "trace", "refactor", "challenge"] as const;
export type LabTaskKind = (typeof LAB_TASK_KINDS)[number];

export const isLabTaskKind = (value: unknown): value is LabTaskKind =>
  typeof value === "string" && (LAB_TASK_KINDS as readonly string[]).includes(value);

/** Kinds whose used-up hints lead to "Arrange the lines" and a line-by-line reveal (WI-21). */
export const ARRANGE_KINDS = ["write", "complete", "fix", "refactor", "challenge"] as const satisfies readonly LabTaskKind[];

export const offersArrange = (kind: string): boolean => (ARRANGE_KINDS as readonly string[]).includes(kind);

/** Display label and one-line instruction for each kind, in the plan's order. */
export const LAB_KIND_INFO: Record<LabTaskKind, { label: string; instruction: string }> = {
  write: { label: "Write it", instruction: "Solve it from the prompt, starting from an empty editor." },
  complete: { label: "Complete it", instruction: "Fill the marked gaps in the starter code." },
  fix: { label: "Fix it", instruction: "The starter code has a bug. Repair it so the checks pass." },
  predict: { label: "Predict, then run", instruction: "Type what the program will print, then run it to compare." },
  trace: { label: "Trace it", instruction: "Fill the table with the variable values, step by step." },
  refactor: { label: "Refactor it", instruction: "Rewrite working code to the stated rule, keeping the same output." },
  challenge: { label: "Mini challenge", instruction: "A short task that combines this lesson with earlier ones." },
};

/* ------------------------------------------------------------ progress ids */

const LAB_PREFIX = "lab:";
/** Lesson and task ids are lowercase slugs, so `:` cannot appear inside either. */
const SLUG = /^[a-z0-9][a-z0-9-]*$/;

/** Progress id of a lesson Lab task, stored in the same tables as other exercises. */
export const labTaskProgressId = (lessonId: string, taskId: string) => `${LAB_PREFIX}${lessonId}:${taskId}`;

/** Splits `lab:<lessonId>:<taskId>`; undefined for any other id. */
export function parseLabTaskId(id: string): { lessonId: string; taskId: string } | undefined {
  if (!id.startsWith(LAB_PREFIX)) return undefined;
  const [lessonId, taskId, ...rest] = id.slice(LAB_PREFIX.length).split(":");
  if (rest.length || !lessonId || !taskId || !SLUG.test(lessonId) || !SLUG.test(taskId)) return undefined;
  return { lessonId, taskId };
}

/* ----------------------------------------------------------------- output */

/** Line endings, trailing spaces and a trailing newline are not a difference. Matches the browser checks. */
export function normalizeOutput(text: string): string {
  return text
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((line) => line.trimEnd())
    .join("\n")
    .trim();
}

export const sameOutput = (a: string, b: string) => normalizeOutput(a) === normalizeOutput(b);

/* --------------------------------------------------------------- refactor */

/**
 * A refactor rule: every `requires` pattern matches the source and no `forbids`
 * pattern does. Patterns are authored regular expressions (multiline), checked
 * to compile by the content build. Comments are removed first, so a rule
 * cannot be met by writing the keyword in a comment.
 */
export function refactorRuleMet(source: string, rule: { requires?: string[]; forbids?: string[] }): boolean {
  const code = source.replace(/#.*$/gm, "");
  const matches = (pattern: string) => new RegExp(pattern, "m").test(code);
  return (rule.requires ?? []).every(matches) && !(rule.forbids ?? []).some(matches);
}

/* ------------------------------------------------------------------ trace */

/** Limits for a submitted trace table; authored tables are checked against them at build time. */
export const TRACE_LIMITS = { rows: 40, columns: 6, cell: 80 } as const;

/**
 * One trace cell as a learner might type it: outer spaces and inner runs of
 * spaces do not matter, and a string value may be typed with or without
 * matching quotes (`'a'`, `"a"` and `a` are the same).
 */
export function normalizeCell(value: string): string {
  const text = value.trim().replace(/\s+/g, " ");
  const quoted = /^(['"])(.*)\1$/.exec(text);
  return quoted ? quoted[2] : text;
}

/**
 * Compares a submitted table with the authored one. Returns the coordinates of
 * every wrong or missing cell (row, column); empty means the table is right.
 * Only coordinates leave the server, never the expected values.
 */
export function traceMistakes(expected: string[][], submitted: string[][]): [number, number][] {
  const wrong: [number, number][] = [];
  expected.forEach((row, r) => {
    row.forEach((cell, c) => {
      const given = submitted[r]?.[c];
      if (typeof given !== "string" || normalizeCell(given) !== normalizeCell(cell)) wrong.push([r, c]);
    });
  });
  return wrong;
}
