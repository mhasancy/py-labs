/**
 * Checks content/cheatsheets.json:
 *
 * - every module has exactly one sheet, and every sheet names a real module;
 * - every row has code and a note, and `fragment` is a boolean when present;
 * - every row that is not a fragment runs on CPython on its own, in a fresh
 *   interpreter and an empty working directory, without raising.
 *
 * A fragment is a line or two that shows a shape (a decorator line, a stacked
 * `with`) and cannot run alone; the sheet page shows it without Run controls
 * and the Playground still opens it as text.
 *
 * Usage: `pnpm validate:cheatsheets` (also part of `pnpm verify`). Needs
 * Python 3 on PATH (or PYTHON=<path>).
 */
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const RUN_TIMEOUT_MS = 10_000;

const HARNESS = String.raw`
import json, os, shutil, sys, tempfile, contextlib, io
job = json.loads(sys.stdin.buffer.read().decode("utf-8"))
workdir = tempfile.mkdtemp(prefix="pylabs-sheet-")
os.chdir(workdir)
error = None
try:
    with contextlib.redirect_stdout(io.StringIO()):
        exec(compile(job["code"], "<sheet>", "exec"), {"__name__": "__main__"})
except BaseException as exc:
    error = f"{type(exc).__name__}: {exc}"
finally:
    os.chdir(tempfile.gettempdir())
    shutil.rmtree(workdir, ignore_errors=True)
sys.stdout.write(json.dumps({"error": error}))
`;

export function findPython() {
  const candidates = process.env.PYTHON ? [process.env.PYTHON] : ["python3", "python"];
  for (const command of candidates) {
    const probe = spawnSync(command, ["--version"], { encoding: "utf8" });
    if (probe.status === 0 && /Python 3/.test(`${probe.stdout}${probe.stderr}`)) return command;
  }
  throw new Error("[validate-cheatsheets] Python 3 is required: put it on PATH or set PYTHON.");
}

/** Runs one snippet; returns null when it ran cleanly, otherwise the error text. */
export function runSnippet(python, code) {
  const result = spawnSync(python, ["-I", "-c", HARNESS], {
    input: JSON.stringify({ code }),
    encoding: "utf8",
    timeout: RUN_TIMEOUT_MS,
    env: { ...process.env, PYTHONIOENCODING: "utf-8", MPLBACKEND: "Agg" },
  });
  if (result.error) return `could not run: ${result.error.message}`;
  if (result.status !== 0) return `interpreter exited ${result.status}: ${result.stderr.trim().split("\n").pop()}`;
  try {
    return JSON.parse(result.stdout).error;
  } catch {
    return `unreadable result: ${result.stdout.slice(0, 200)}`;
  }
}

/** Structural problems only (no Python needed). */
export function checkSheetShape(sheets, moduleIds) {
  const problems = [];
  const seen = new Set();
  for (const sheet of sheets) {
    if (!moduleIds.includes(sheet.moduleId)) problems.push(`${sheet.moduleId}: no such module`);
    if (seen.has(sheet.moduleId)) problems.push(`${sheet.moduleId}: more than one sheet`);
    seen.add(sheet.moduleId);
    if (!sheet.title || !sheet.intro || !Array.isArray(sheet.sections) || sheet.sections.length === 0) {
      problems.push(`${sheet.moduleId}: needs title, intro and sections`);
      continue;
    }
    sheet.sections.forEach((section, s) => {
      if (!section.heading || !Array.isArray(section.rows) || section.rows.length === 0) {
        problems.push(`${sheet.moduleId} section ${s + 1}: needs a heading and rows`);
        return;
      }
      section.rows.forEach((row, r) => {
        const where = `${sheet.moduleId} "${section.heading}" row ${r + 1}`;
        if (typeof row.code !== "string" || !row.code.trim()) problems.push(`${where}: empty code`);
        if (typeof row.note !== "string" || !row.note.trim()) problems.push(`${where}: empty note`);
        if ("fragment" in row && typeof row.fragment !== "boolean") problems.push(`${where}: fragment must be true or false`);
      });
    });
  }
  for (const id of moduleIds) if (!seen.has(id)) problems.push(`${id}: no cheat sheet`);
  return problems;
}

/** Runs every non-fragment row; returns the failures. */
export function checkSheetRows(sheets, python = findPython()) {
  const failures = [];
  for (const sheet of sheets) {
    for (const section of sheet.sections) {
      section.rows.forEach((row, r) => {
        if (row.fragment) return;
        const error = runSnippet(python, row.code);
        if (error) failures.push(`${sheet.moduleId} "${section.heading}" row ${r + 1}: ${error}`);
      });
    }
  }
  return failures;
}

function moduleIdsFromLessons() {
  const lessons = JSON.parse(readFileSync(join("src", "content", "bundle.json"), "utf8"));
  return lessons.modules.map((module) => module.id);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const doc = JSON.parse(readFileSync(join("content", "cheatsheets.json"), "utf8"));
  const sheets = Array.isArray(doc) ? doc : doc.sheets;
  const problems = [...checkSheetShape(sheets, moduleIdsFromLessons()), ...checkSheetRows(sheets)];
  const rows = sheets.reduce((n, s) => n + s.sections.reduce((m, x) => m + x.rows.length, 0), 0);
  if (problems.length > 0) {
    for (const problem of problems) console.error(`[validate-cheatsheets] ${problem}`);
    process.exit(1);
  }
  console.log(`[validate-cheatsheets] ${sheets.length} sheets, ${rows} rows: every runnable row ran cleanly.`);
}
