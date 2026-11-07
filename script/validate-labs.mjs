#!/usr/bin/env node
/**
 * Runs every lesson Lab task on real CPython (content/lessons/<id>.json
 * `labTasks`) and fails when a task does not behave as authored:
 *
 * - every kind: the solution runs and prints exactly `expectedOutput`;
 * - complete / fix: the starter must NOT already produce the expected output;
 * - refactor: the starter still prints the expected output but breaks the
 *   source rule (`requires` / `forbids`), the solution satisfies it;
 * - trace: `trace.rows` equal a real line trace of the solution. Row i holds
 *   repr() of each column variable after the i-th executed line of the module
 *   code ("-" when still undefined).
 *
 * Usage: node script/validate-labs.mjs [--print-trace <lessonId> <taskId>]
 * PYTHON overrides the interpreter. The spec targets CPython 3.12.
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const lessonsDir = join(root, "content", "lessons");
const python = process.env.PYTHON || (process.platform === "win32" ? "python" : "python3");

const RUNNER = `
import json, sys
src = open(sys.argv[1], encoding="utf8").read()
cols = json.loads(sys.argv[2]) if len(sys.argv) > 2 else []
rows = []
def snap(frame):
    row = [repr(frame.f_locals[c]) if c in frame.f_locals else "-" for c in cols]
    if not rows or rows[-1] != row:
        rows.append(row)
def tracer(frame, event, arg):
    if frame.f_code.co_filename != "<task>":
        return None
    if frame.f_code.co_name != "<module>":
        return None
    if event in ("line", "return"):
        snap(frame)
    return tracer
code = compile(src, "<task>", "exec")
if cols:
    sys.settrace(tracer)
try:
    exec(code, {"__name__": "__main__"})
finally:
    sys.settrace(None)
if cols:
    sys.stderr.write("\\n@@TRACE@@" + json.dumps(rows[1:]))
`;

const work = mkdtempSync(join(tmpdir(), "validate-labs-"));
process.on("exit", () => rmSync(work, { recursive: true, force: true }));
writeFileSync(join(work, "runner.py"), RUNNER);

/** Runs `code`; returns { ok, stdout, trace }. Never trusts anything but the interpreter's own output. */
function run(code, columns = []) {
  const file = join(work, "task.py");
  writeFileSync(file, code);
  const args = ["-I", join(work, "runner.py"), file, ...(columns.length ? [JSON.stringify(columns)] : [])];
  const result = spawnSync(python, args, { encoding: "utf8", timeout: 10_000, cwd: work });
  const [stderr, trace] = (result.stderr ?? "").split("\n@@TRACE@@");
  return {
    ok: result.status === 0,
    stdout: (result.stdout ?? "").replaceAll("\r\n", "\n").trim(),
    stderr: (stderr ?? "").trim().split("\n").at(-1),
    trace: trace ? JSON.parse(trace) : undefined,
  };
}

const args = process.argv.slice(2);
const printAt = args.indexOf("--print-trace");
const failures = [];
let checked = 0;

for (const file of readdirSync(lessonsDir).filter((name) => name.endsWith(".json")).sort()) {
  const lesson = JSON.parse(readFileSync(join(lessonsDir, file), "utf8"));
  for (const task of lesson.labTasks ?? []) {
    const where = `${lesson.id}/${task.id} (${task.kind})`;
    const fail = (message) => failures.push(`${where}: ${message}`);
    const expected = task.expectedOutput.trim();

    if (printAt >= 0) {
      if (lesson.id === args[printAt + 1] && task.id === args[printAt + 2]) {
        console.log(JSON.stringify(run(task.solution, task.trace?.columns ?? []).trace));
      }
      continue;
    }
    checked += 1;

    const solved = run(task.solution);
    if (!solved.ok) fail(`solution raised: ${solved.stderr}`);
    else if (solved.stdout !== expected) fail(`solution printed ${JSON.stringify(solved.stdout)}, expected ${JSON.stringify(expected)}`);

    const starter = run(task.starter);
    const starterPasses = starter.ok && starter.stdout === expected;
    if ((task.kind === "complete" || task.kind === "fix" || task.kind === "write" || task.kind === "challenge") && starterPasses) {
      fail("starter already prints the expected output");
    }
    if (task.kind === "refactor") {
      if (!starterPasses) fail(`starter must run and print the expected output (printed ${JSON.stringify(starter.stdout)})`);
      const breaks = (code) => (task.requires ?? []).some((part) => !code.includes(part)) || (task.forbids ?? []).some((part) => code.includes(part));
      if (!breaks(task.starter)) fail("starter already satisfies the source rule");
      if (breaks(task.solution)) fail("solution does not satisfy the source rule");
    }
    if (task.kind === "trace") {
      const traced = run(task.solution, task.trace.columns);
      if (JSON.stringify(traced.trace) !== JSON.stringify(task.trace.rows)) {
        fail(`trace rows differ from the real trace: ${JSON.stringify(traced.trace)}`);
      }
    }
  }
}

if (printAt >= 0) process.exit(0);
if (failures.length) {
  console.error(`validate-labs: ${failures.length} problem(s)\n${failures.map((f) => `  - ${f}`).join("\n")}`);
  process.exit(1);
}
console.log(`validate-labs: ${checked} lab task(s) ran on ${spawnSync(python, ["-V"], { encoding: "utf8" }).stdout.trim()}`);
