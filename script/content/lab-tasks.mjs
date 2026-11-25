/**
 * Shape checks for a lesson's Lab tasks (`labTasks` in content/lessons/<id>.json).
 * The content build fails on any bad task, so the app never needs to guard
 * against a malformed one. Running the tasks on CPython is a separate step:
 * script/validate-labs.mjs.
 *
 * Kinds and what each needs:
 * - write, complete, fix, challenge: prompt, starter, solution, expectedOutput
 * - refactor: the same plus `rule` (words) and `requires`/`forbids` patterns
 * - predict: the program is `starter`; expectedOutput is what it prints
 * - trace: the program is `starter`; `trace.columns` names the tracked
 *   variables and `trace.rows` is the expected table
 */

export const LAB_TASK_KINDS = ["write", "complete", "fix", "predict", "trace", "refactor", "challenge"];
/** Mirrors TRACE_LIMITS in src/lib/lab-tasks.ts. */
const TRACE_LIMITS = { rows: 40, columns: 6, cell: 80 };
const SLUG = /^[a-z0-9][a-z0-9-]*$/;
const IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]*$/;
const MAX_TASKS = 12;

const isText = (value) => typeof value === "string" && value.trim().length > 0;
const isTextList = (value) => Array.isArray(value) && value.every((item) => typeof item === "string");

/**
 * Checks and normalizes one lesson's tasks.
 * @returns the tasks in the shape `LabTask` (src/content/types.ts) describes
 */
export function checkLabTasks(lessonId, tasks) {
  const fail = (message) => {
    throw new Error(`[content] content/lessons/${lessonId}.json labTasks: ${message}`);
  };
  if (!Array.isArray(tasks) || tasks.length === 0) fail("must be a non-empty array when present");
  if (tasks.length > MAX_TASKS) fail(`at most ${MAX_TASKS} tasks per lesson`);
  const ids = new Set();

  return tasks.map((task, index) => {
    const where = `task ${index} (${task?.id ?? "no id"})`;
    if (!task || typeof task !== "object") fail(`${where} is not an object`);
    if (!SLUG.test(task.id ?? "") || task.id.length > 40) fail(`${where} needs a lowercase slug id of at most 40 characters`);
    if (ids.has(task.id)) fail(`duplicate task id ${task.id}`);
    ids.add(task.id);
    if (!LAB_TASK_KINDS.includes(task.kind)) fail(`${where} has unknown kind ${task.kind}`);
    if (!isText(task.title)) fail(`${where} needs a title`);
    if (!isText(task.prompt)) fail(`${where} needs a prompt`);
    if (typeof task.starter !== "string") fail(`${where} needs a starter string (may be empty for write)`);
    const hints = task.hints ?? [];
    if (!isTextList(hints) || hints.length > 10) fail(`${where} hints must be at most 10 strings`);
    if (task.tests !== undefined && typeof task.tests !== "string") fail(`${where} tests must be a string`);

    const program = task.kind === "predict" || task.kind === "trace";
    if (program) {
      if (!isText(task.starter)) fail(`${where} needs the program in starter`);
      if (task.solution !== undefined) fail(`${where} is a ${task.kind} task: the program is starter, so omit solution`);
      if (task.tests !== undefined) fail(`${where} is a ${task.kind} task and cannot have tests`);
    } else if (!isText(task.solution)) {
      fail(`${where} needs a solution`);
    }
    if (task.kind === "trace") {
      if (task.expectedOutput !== undefined) fail(`${where} is checked by its table, so omit expectedOutput`);
      const trace = task.trace;
      if (!trace || !isTextList(trace.columns) || !Array.isArray(trace.rows)) fail(`${where} needs trace.columns and trace.rows`);
      if (trace.columns.length === 0 || trace.columns.length > TRACE_LIMITS.columns) fail(`${where} needs 1 to ${TRACE_LIMITS.columns} columns`);
      if (!trace.columns.every((column) => IDENTIFIER.test(column))) fail(`${where} columns must be Python variable names`);
      if (trace.rows.length === 0 || trace.rows.length > TRACE_LIMITS.rows) fail(`${where} needs 1 to ${TRACE_LIMITS.rows} rows`);
      for (const row of trace.rows) {
        if (!isTextList(row) || row.length !== trace.columns.length) fail(`${where} every row needs one string per column`);
        if (row.some((cell) => cell.length > TRACE_LIMITS.cell)) fail(`${where} cells are at most ${TRACE_LIMITS.cell} characters`);
      }
    } else {
      if (typeof task.expectedOutput !== "string") fail(`${where} needs expectedOutput`);
      if (task.trace !== undefined) fail(`${where} only trace tasks have a trace table`);
    }
    if (task.kind === "refactor") {
      if (!isText(task.rule)) fail(`${where} needs the rule in words`);
      const requires = task.requires ?? [];
      const forbids = task.forbids ?? [];
      if (!isTextList(requires) || !isTextList(forbids) || requires.length + forbids.length === 0) {
        fail(`${where} needs at least one requires or forbids pattern`);
      }
      for (const pattern of [...requires, ...forbids]) {
        try {
          new RegExp(pattern, "m");
        } catch {
          fail(`${where} pattern ${pattern} is not a valid regular expression`);
        }
      }
    } else if (task.rule !== undefined || task.requires !== undefined || task.forbids !== undefined) {
      fail(`${where} only refactor tasks have a rule`);
    }

    return {
      id: task.id,
      kind: task.kind,
      title: task.title,
      prompt: task.prompt,
      starter: task.starter,
      solution: program ? task.starter : task.solution,
      ...(task.expectedOutput !== undefined ? { expectedOutput: task.expectedOutput } : {}),
      hints,
      ...(task.tests !== undefined ? { tests: task.tests } : {}),
      ...(task.kind === "refactor" ? { rule: task.rule, requires: task.requires ?? [], forbids: task.forbids ?? [] } : {}),
      ...(task.kind === "trace" ? { trace: { columns: task.trace.columns, rows: task.trace.rows } } : {}),
    };
  });
}
