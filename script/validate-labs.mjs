/**
 * Runs every lesson Lab task on CPython and fails if an authored task is wrong:
 *
 * - write, complete, fix, challenge: the solution prints expectedOutput and
 *   passes its tests; the starter does not already pass.
 * - refactor: the solution prints expectedOutput and meets the rule; the
 *   starter prints the same output but breaks the rule.
 * - predict: the program (starter) prints expectedOutput.
 * - trace: the authored table equals a real line trace of the program.
 *
 * A trace row is the tracked variables' values (Python repr) each time they
 * change, counted once every tracked variable exists. Print the rows for a
 * task while authoring with:
 *   node script/validate-labs.mjs --print-trace <lessonId> <taskId>
 *
 * Usage: `pnpm validate:labs`. Needs Python 3 on PATH (or PYTHON=<path>).
 * The rules mirror src/lib/lab-tasks.ts; tests/lab-engine.test.ts keeps both in step.
 */
import { readdirSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { checkLabTasks } from "./content/lab-tasks.mjs";

const LESSONS_DIR = join("content", "lessons");
const RUN_TIMEOUT_MS = 10_000;

/** Same rules as normalizeOutput / normalizeCell / refactorRuleMet in src/lib/lab-tasks.ts. */
export const normalizeOutput = (text) =>
  text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n").map((line) => line.trimEnd()).join("\n").trim();
export const normalizeCell = (value) => {
  const text = value.trim().replace(/\s+/g, " ");
  const quoted = /^(['"])(.*)\1$/.exec(text);
  return quoted ? quoted[2] : text;
};
/** @param {string} source @param {{ requires?: string[], forbids?: string[] }} rule */
export const refactorRuleMet = (source, { requires = [], forbids = [] }) => {
  const code = source.replace(/#.*$/gm, "");
  const matches = (pattern) => new RegExp(pattern, "m").test(code);
  return requires.every(matches) && !forbids.some(matches);
};

/**
 * Python side: runs `code` with stdout captured, then `tests` with OUTPUT and
 * LINES set like the browser runner, optionally tracing `columns`. Prints one
 * JSON object.
 */
const HARNESS = String.raw`
import io, json, os, shutil, sys, contextlib, tempfile
# -I ignores PYTHONIOENCODING, so decode the job as UTF-8 explicitly (Windows
# would otherwise use its ANSI code page and garble non-ASCII programs).
job = json.loads(sys.stdin.buffer.read().decode("utf-8"))
# Each run gets an empty working directory, like the browser runner's fresh
# interpreter, so file tasks never write into the repository.
workdir = tempfile.mkdtemp(prefix="pylabs-lab-")
os.chdir(workdir)
columns = job.get("columns") or []
rows = []
def snapshot(frame):
    values = frame.f_locals
    if all(name in values for name in columns):
        row = [repr(values[name]) for name in columns]
        if not rows or rows[-1] != row:
            rows.append(row)
def tracer(frame, event, arg):
    if frame.f_code.co_filename != "<exec>":
        return None
    if event in ("line", "return"):
        snapshot(frame)
    return tracer
ns = {"__name__": "__main__"}
buffer = io.StringIO()
output = None
error = None
try:
    with contextlib.redirect_stdout(buffer):
        compiled = compile(job["code"], "<exec>", "exec")
        if columns:
            sys.settrace(tracer)
        try:
            exec(compiled, ns)
        finally:
            sys.settrace(None)
        output = buffer.getvalue()
        if job.get("tests"):
            ns["OUTPUT"] = output
            ns["LINES"] = [line for line in output.rstrip("\n").split("\n") if line]
            exec(compile(job["tests"], "<tests>", "exec"), ns)
except BaseException as caught:
    error = type(caught).__name__ + ": " + str(caught)
os.chdir(tempfile.gettempdir())
shutil.rmtree(workdir, ignore_errors=True)
sys.__stdout__.write(json.dumps({"output": buffer.getvalue() if output is None else output, "error": error, "rows": rows}))
`;

function findPython() {
  const candidates = process.env.PYTHON ? [process.env.PYTHON] : ["python3", "python"];
  for (const command of candidates) {
    const probe = spawnSync(command, ["--version"], { encoding: "utf8" });
    if (probe.status === 0 && /Python 3\./.test(`${probe.stdout}${probe.stderr}`)) return command;
  }
  throw new Error("[validate-labs] Python 3 is required: put it on PATH or set PYTHON.");
}

function runner(python) {
  return (code, { tests, columns } = {}) => {
    const result = spawnSync(python, ["-I", "-c", HARNESS], {
      input: JSON.stringify({ code, tests, columns }),
      encoding: "utf8",
      timeout: RUN_TIMEOUT_MS,
      env: { ...process.env, PYTHONIOENCODING: "utf-8", MPLBACKEND: "Agg" },
    });
    if (result.error || result.status !== 0) {
      return { output: "", error: `harness failed: ${result.error?.message ?? result.stderr.trim()}`, rows: [] };
    }
    return JSON.parse(result.stdout);
  };
}

/** Problems with one task; empty when it is right. */
export function taskProblems(task, run) {
  const problems = [];
  const passes = (result) => !result.error && normalizeOutput(result.output) === normalizeOutput(task.expectedOutput);

  if (task.kind === "trace") {
    const traced = run(task.starter, { columns: task.trace.columns });
    if (traced.error) return [`program raised ${traced.error}`];
    const expected = task.trace.rows;
    const same =
      traced.rows.length === expected.length &&
      traced.rows.every((row, r) => row.every((cell, c) => normalizeCell(cell) === normalizeCell(expected[r][c])));
    if (!same) problems.push(`trace rows differ from the real trace: ${JSON.stringify(traced.rows)}`);
    return problems;
  }
  if (task.kind === "predict") {
    const result = run(task.starter);
    if (!passes(result)) problems.push(`program prints ${JSON.stringify(result.output)}${result.error ? ` and raised ${result.error}` : ""}, not expectedOutput`);
    return problems;
  }

  const solved = run(task.solution, { tests: task.tests });
  if (!passes(solved)) problems.push(`solution fails: ${solved.error ?? `prints ${JSON.stringify(solved.output)}`}`);
  const started = run(task.starter, { tests: task.tests });
  if (task.kind === "refactor") {
    if (!refactorRuleMet(task.solution, task)) problems.push("solution does not meet the refactor rule");
    if (!passes(started)) problems.push("starter must already print expectedOutput (it is working code to refactor)");
    if (refactorRuleMet(task.starter, task)) problems.push("starter already meets the refactor rule");
  } else if (passes(started)) {
    problems.push("starter already passes");
  }
  return problems;
}

function lessonsWithTasks() {
  return readdirSync(LESSONS_DIR)
    .filter((file) => file.endsWith(".json"))
    .sort()
    .flatMap((file) => {
      const lesson = JSON.parse(readFileSync(join(LESSONS_DIR, file), "utf8"));
      return lesson.labTasks ? [{ id: lesson.id, tasks: checkLabTasks(lesson.id, lesson.labTasks) }] : [];
    });
}

function main(args) {
  const run = runner(findPython());
  const lessons = lessonsWithTasks();
  if (args[0] === "--print-trace") {
    const task = lessons.find((lesson) => lesson.id === args[1])?.tasks.find((item) => item.id === args[2]);
    if (!task?.trace) throw new Error(`[validate-labs] no trace task ${args[2]} in lesson ${args[1]}`);
    const traced = run(task.starter, { columns: task.trace.columns });
    console.log(JSON.stringify(traced.error ? { error: traced.error } : traced.rows, null, 1));
    return;
  }
  const failures = [];
  let checked = 0;
  for (const lesson of lessons) {
    for (const task of lesson.tasks) {
      checked += 1;
      for (const problem of taskProblems(task, run)) failures.push(`${lesson.id} ${task.id} (${task.kind}): ${problem}`);
    }
  }
  if (failures.length) throw new Error(`[validate-labs] ${failures.length} problems:\n${failures.join("\n")}`);
  console.log(`PASS: ${checked} Lab tasks in ${lessons.length} lessons run as authored on CPython`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2));
}
