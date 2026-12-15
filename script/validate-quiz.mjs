/**
 * Runs the code in every scored quiz question that has one on CPython and
 * fails if an authored answer is wrong:
 *
 * - fill-blank: the program with each accepted answer in the blank prints `output`.
 * - order-lines: the lines, in the authored order, print `output`.
 * - match-output: each snippet prints its own `output`.
 * - predict-output: the first <pre> block in the prompt prints the correct
 *   option. A program that raises matches an option naming the exception
 *   (for example "TypeError").
 *
 * Every program runs in a fresh namespace with empty stdin, in its own temp
 * directory; a quoted "/tmp/" path prefix points there instead, so file
 * questions also run on Windows. Output compares
 * like the Lab checks: line endings, trailing spaces and a trailing newline
 * are not a difference.
 *
 * Usage: `pnpm validate:quiz`. Needs Python 3 on PATH (or PYTHON=<path>).
 * The shapes come from script/content/quiz-questions.mjs.
 */
import { readdirSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { BLANK, checkQuizQuestions } from "./content/quiz-questions.mjs";
import { normalizeOutput } from "./validate-labs.mjs";

const QUIZ_DIR = join("content", "quizzes");
const RUN_TIMEOUT_MS = 120_000;

/** Python side: runs each job's code with stdout captured and prints one JSON list. */
const HARNESS = String.raw`
import io, json, os, re, shutil, sys, contextlib, tempfile
# -I ignores PYTHONIOENCODING, so decode the jobs as UTF-8 explicitly (Windows
# would otherwise use its ANSI code page and garble non-ASCII programs).
jobs = json.loads(sys.stdin.buffer.read().decode("utf-8"))
results = []
for code in jobs:
    workdir = tempfile.mkdtemp(prefix="pylabs-quiz-").replace("\\", "/")
    os.chdir(workdir)
    code = re.sub(r"(['\"])/tmp/", lambda match: match.group(1) + workdir + "/", code)
    buffer = io.StringIO()
    error = None
    sys.stdin = io.StringIO("")
    try:
        with contextlib.redirect_stdout(buffer):
            exec(compile(code, "<quiz>", "exec"), {"__name__": "__main__"})
    except BaseException as caught:
        error = type(caught).__name__
    os.chdir(tempfile.gettempdir())
    shutil.rmtree(workdir, ignore_errors=True)
    results.append({"output": buffer.getvalue(), "error": error})
sys.__stdout__.write(json.dumps(results))
`;

function findPython() {
  const candidates = process.env.PYTHON ? [process.env.PYTHON] : ["python3", "python"];
  for (const command of candidates) {
    const probe = spawnSync(command, ["--version"], { encoding: "utf8" });
    if (probe.status === 0 && /Python 3\./.test(`${probe.stdout}${probe.stderr}`)) return command;
  }
  throw new Error("[validate-quiz] Python 3 is required: put it on PATH or set PYTHON.");
}

/** Runs every program in one interpreter; results are in the same order. */
function runAll(python, programs) {
  if (!programs.length) return [];
  const result = spawnSync(python, ["-I", "-c", HARNESS], {
    input: JSON.stringify(programs),
    encoding: "utf8",
    timeout: RUN_TIMEOUT_MS,
    maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, PYTHONIOENCODING: "utf-8", MPLBACKEND: "Agg" },
  });
  if (result.error || result.status !== 0) {
    throw new Error(`[validate-quiz] harness failed: ${result.error?.message ?? result.stderr.trim()}`);
  }
  return JSON.parse(result.stdout);
}

/**
 * The programs one question needs and how to judge their results.
 * @returns {{ code: string, expect: string, label: string }[]} where `expect` is the output, or for
 *   predict-output the correct option text
 */
export function questionPrograms(question) {
  switch (question.kind) {
    case "fill-blank":
      return question.answer.map((token) => ({
        code: question.code.replace(BLANK, token),
        expect: question.output,
        label: `with ${JSON.stringify(token)} in the blank`,
      }));
    case "order-lines":
      return [{ code: question.lines.join("\n"), expect: question.output, label: "in the authored order" }];
    case "match-output":
      return question.pairs.map((pair, index) => ({ code: pair.code, expect: pair.output, label: `snippet ${index}` }));
    case "predict-output": {
      // Authored <pre> blocks hold raw Python (no entities, no nested tags), so the text is the program.
      const block = /<pre>([\s\S]*?)<\/pre>/.exec(question.q);
      return block ? [{ code: block[1], expect: question.options[question.answer], label: "prompt code", predict: true }] : [];
    }
    default:
      return [];
  }
}

/** Whether one run matches what the question claims. */
export function runMatches(program, run) {
  if (run.error) return Boolean(program.predict) && program.expect.includes(run.error);
  return normalizeOutput(run.output) === normalizeOutput(program.expect);
}

function quizBanks() {
  return readdirSync(QUIZ_DIR)
    .filter((file) => file.endsWith(".json"))
    .sort()
    .map((file) => {
      const lessonId = file.slice(0, -5);
      return { lessonId, questions: checkQuizQuestions(lessonId, JSON.parse(readFileSync(join(QUIZ_DIR, file), "utf8"))) };
    });
}

function main() {
  const python = findPython();
  const jobs = quizBanks().flatMap(({ lessonId, questions }) =>
    questions.flatMap((question) => questionPrograms(question).map((program) => ({ lessonId, question, program }))),
  );
  const runs = runAll(python, jobs.map((job) => job.program.code));
  const failures = [];
  const questions = new Set();
  jobs.forEach(({ lessonId, question, program }, index) => {
    questions.add(question.id);
    const run = runs[index];
    if (!runMatches(program, run)) {
      const got = run.error ? `raised ${run.error}` : `printed ${JSON.stringify(run.output)}`;
      failures.push(`${lessonId} ${question.id} (${question.kind}) ${program.label}: ${got}, expected ${JSON.stringify(program.expect)}`);
    }
  });
  if (failures.length) throw new Error(`[validate-quiz] ${failures.length} problems:\n${failures.join("\n")}`);
  console.log(`PASS: ${jobs.length} programs in ${questions.size} quiz questions run as authored on CPython`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
