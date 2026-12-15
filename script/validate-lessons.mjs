/**
 * Gate for the lessons a new course holds (content/course-plan.json). Fails
 * when a lesson breaks the lesson budget in docs/THREE_COURSE_PLAN.md section 4,
 * or its Lab or quiz bank misses the section 7 and 8 targets:
 *
 * - prose: `minWords` to `maxWords` words (code, outputs and the syntax
 *   reference do not count); one concept section, 2 worked examples,
 *   3 pitfalls, 1 real-world example; no case study, guided exercises,
 *   in-lesson tasks, booster questions or deep-dive fields; no Level 3 tier
 * - minutes: `minutes`, `readingTime` and `time_estimate_minutes` agree and
 *   are within 25% of words / 150
 * - text: no emoji and no em dash anywhere in the lesson or its quiz
 * - Lab: 6 to 8 tasks, every task kind at least once, a challenge last
 * - quiz: 12 questions (5 easy / 5 medium / 2 hard) or a bank of 18 (7 easy /
 *   8 medium / 3 hard) from which the server draws 12 per attempt (plan V13);
 *   every question kind at least once and 3 predict-output either way
 * - every worked and real-world example prints its stated output on CPython
 * - every runnable concept block and every playground preset but "Fix the bug"
 *   runs on its own (a fresh interpreter, like the page's Run), unless its
 *   first line says `# This raises <Name> on purpose.` or it waits for input()
 * - every "Fix the bug" preset has `expect` and `fixed`: its code fails as it
 *   stands (an error, or output other than `expect`), and `fixed` runs and
 *   prints exactly `expect`
 *
 * Shapes are already checked by `pnpm content`; Lab tasks and quiz code run
 * through validate:labs and validate:quiz.
 *
 * Usage: `pnpm validate:lessons [lessonId ...]`. Needs Python 3 on PATH (or PYTHON=<path>).
 */
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { DEEP_DIVE_FIELDS } from "./content/html.mjs";
import { LAB_TASK_KINDS } from "./content/lab-tasks.mjs";
import { QUIZ_KINDS } from "./content/quiz-questions.mjs";
import { normalizeOutput } from "./validate-labs.mjs";

const CONTENT = "content";
export const WORDS_PER_MINUTE = 150;
export const QUIZ_SIZE = 12;
export const DIFFICULTY_MIX = { easy: 5, medium: 5, hard: 2 };
/** A lesson bank: one attempt draws QUIZ_SIZE of these with DIFFICULTY_MIX. */
export const QUIZ_BANK_SIZE = 18;
export const BANK_DIFFICULTY_MIX = { easy: 7, medium: 8, hard: 3 };
export const SECTION_COUNTS = { worked_examples: 2, common_pitfalls: 3, real_world_examples: 1 };
const LAB_RANGE = [6, 8];
/** STEP_LIMITS.lines in src/lib/step-through.ts. */
const STEP_THROUGH_MAX_LINES = 60;
const RUN_TIMEOUT_MS = 120_000;

/** Lesson sections the budget leaves out: the Lab and the quiz bank replace them. */
const DROPPED_FIELDS = [
  "industry_case_study",
  "exercises",
  "practice_exercises",
  "self_study_exercises",
  "practice_tasks",
  "additional_quiz_questions",
  "interactive_quiz",
  "quiz_questions",
];
/** Deep-dive fields a budget lesson may still use; every other one is a second concept section. */
const KEPT_DEEP_DIVE = new Set(["why_this_matters", "learning_objectives", "cheat_sheet_reference", "summary_next_steps"]);
const EXTRA_SECTIONS = DEEP_DIVE_FIELDS.map(([key]) => key).filter((key) => !KEPT_DEEP_DIVE.has(key));
/** Fields holding code, output or ids rather than prose. */
const NOT_PROSE = new Set([
  "code",
  "solution",
  "buggy_code",
  "how_to_fix",
  "output",
  "syntax_reference",
  "cheat_sheet_reference",
  "related_reference_entries",
  "prerequisites",
  "time_estimate_minutes",
  "difficulty",
  "title",
  // Hands-on activities (game levels, card blurbs, guess cards) are not reading prose.
  "activities",
]);
// Built from code points so this file never holds the character it bans.
const EM_DASH = String.fromCodePoint(0x2014);
const EM_DASH_ESCAPE = `\\u${(0x2014).toString(16)}`;
const EMOJI = /\p{Extended_Pictographic}/u;

const words = (text) =>
  String(text)
    .replace(/```[\s\S]*?```/g, " ")
    .split(/\s+/)
    .filter((word) => /[A-Za-z0-9]/.test(word)).length;

/** Prose word count of a lesson's `enriched_content`. */
export function proseWords(enriched) {
  let total = 0;
  const walk = (value, key) => {
    if (NOT_PROSE.has(key)) return;
    if (typeof value === "string") total += words(value);
    else if (Array.isArray(value)) value.forEach((item) => walk(item, key));
    else if (value && typeof value === "object") Object.entries(value).forEach(([child, item]) => walk(item, child));
  };
  walk(enriched, "");
  return total;
}

const countBy = (items, key) => items.reduce((counts, item) => ({ ...counts, [item[key]]: (counts[item[key]] ?? 0) + 1 }), {});

/**
 * Budget problems of one lesson, without running anything.
 * @param lesson the authored lesson JSON
 * @param bank the authored quiz bank JSON
 * @param budget `{ minWords, maxWords }`
 */
export function lessonProblems(lesson, bank, budget) {
  const problems = [];
  const enriched = lesson.enriched_content;
  if (!enriched || typeof enriched !== "object") return ["needs enriched_content"];

  const prose = proseWords(enriched);
  if (prose < budget.minWords || prose > budget.maxWords) problems.push(`prose is ${prose} words, budget ${budget.minWords} to ${budget.maxWords}`);
  if (typeof enriched.concept_explanation !== "string" || !enriched.concept_explanation.trim()) problems.push("needs one concept_explanation");
  for (const [field, count] of Object.entries(SECTION_COUNTS)) {
    const found = Array.isArray(enriched[field]) ? enriched[field].length : 0;
    if (found !== count) problems.push(`needs ${count} ${field}, has ${found}`);
  }
  // A worked example may offer Step through (WI-20): `stepThrough: true` only, on code the tracer accepts.
  for (const [index, example] of (enriched.worked_examples ?? []).entries()) {
    if (example?.stepThrough === undefined) continue;
    const code = String(example.solution || example.code || "");
    if (example.stepThrough !== true) problems.push(`worked example ${index + 1}: stepThrough must be true or absent`);
    else if (code.replace(/\s+$/, "").split("\n").length > STEP_THROUGH_MAX_LINES) problems.push(`worked example ${index + 1}: Step through allows at most ${STEP_THROUGH_MAX_LINES} lines`);
  }
  for (const field of [...DROPPED_FIELDS, ...EXTRA_SECTIONS]) {
    if (enriched[field] !== undefined || lesson[field] !== undefined) problems.push(`drop ${field}: the budget allows one concept section, and the Lab and quiz replace in-lesson practice`);
  }

  const minutes = [lesson.minutes, lesson.readingTime, enriched.time_estimate_minutes];
  if (!minutes.every((value) => value === lesson.minutes)) problems.push(`minutes, readingTime and time_estimate_minutes differ: ${minutes.join(", ")}`);
  const target = prose / WORDS_PER_MINUTE;
  if (!Number.isInteger(lesson.minutes) || Math.abs(lesson.minutes - target) > target * 0.25) {
    problems.push(`minutes ${lesson.minutes} is not within 25% of ${target.toFixed(1)} (words / ${WORDS_PER_MINUTE})`);
  }

  const text = JSON.stringify(lesson) + JSON.stringify(bank);
  if (text.includes(EM_DASH) || text.toLowerCase().includes(EM_DASH_ESCAPE)) problems.push("contains an em dash");
  if (EMOJI.test(text)) problems.push("contains an emoji");
  if (/level\s*3/i.test(JSON.stringify(enriched))) problems.push("has a Level 3 tier");

  const tasks = lesson.labTasks ?? [];
  if (tasks.length < LAB_RANGE[0] || tasks.length > LAB_RANGE[1]) problems.push(`needs ${LAB_RANGE[0]} to ${LAB_RANGE[1]} Lab tasks, has ${tasks.length}`);
  const taskKinds = new Set(tasks.map((task) => task.kind));
  const missingTasks = LAB_TASK_KINDS.filter((kind) => !taskKinds.has(kind));
  if (missingTasks.length) problems.push(`Lab misses task kinds: ${missingTasks.join(", ")}`);
  if (tasks.length && tasks.at(-1).kind !== "challenge") problems.push("the last Lab task must be the challenge");

  const questions = bank?.questions ?? [];
  const bankSize = questions.length === QUIZ_BANK_SIZE ? QUIZ_BANK_SIZE : QUIZ_SIZE;
  if (questions.length !== bankSize) problems.push(`needs ${QUIZ_SIZE} quiz questions (or a bank of ${QUIZ_BANK_SIZE}), has ${questions.length}`);
  const kinds = countBy(questions, "kind");
  const missingKinds = QUIZ_KINDS.filter((kind) => !kinds[kind]);
  if (missingKinds.length) problems.push(`quiz misses kinds: ${missingKinds.join(", ")}`);
  if ((kinds["predict-output"] ?? 0) < 3) problems.push("quiz needs at least 3 predict-output questions");
  const difficulty = countBy(questions, "difficulty");
  for (const [level, count] of Object.entries(bankSize === QUIZ_BANK_SIZE ? BANK_DIFFICULTY_MIX : DIFFICULTY_MIX)) {
    if ((difficulty[level] ?? 0) !== count) problems.push(`quiz needs ${count} ${level} questions, has ${difficulty[level] ?? 0}`);
  }
  return problems;
}

/** Example programs of a lesson that must print their stated output. */
export function examplePrograms(enriched) {
  const examples = [
    ...(enriched.worked_examples ?? []).map((example, index) => ({ code: example.solution || example.code || "", output: example.output, label: `worked example ${index + 1}` })),
    ...(enriched.real_world_examples ?? []).map((example, index) => ({ code: example.code || "", output: example.output, label: `real-world example ${index + 1}` })),
  ];
  for (const activity of enriched.activities ?? []) {
    // A code tour's step outputs, in order, are what its program prints.
    if (activity.type === "tour") {
      const printed = (activity.steps ?? []).flatMap((step) => (step.output ? [step.output] : [])).join("\n");
      examples.push({ code: activity.code, output: printed, label: `activity ${activity.id}` });
    }
    // An anatomy line with a stated output must print it.
    if (activity.type === "anatomy" && activity.output !== undefined) {
      examples.push({ code: activity.code, output: activity.output, label: `activity ${activity.id}` });
    }
  }
  return examples.filter((example) => example.code.trim());
}

/**
 * Fenced blocks of the concept text that the lesson page makes runnable: no
 * language, `python` or `py`. Must agree with `conceptSegments()` in
 * src/components/lesson/reading.tsx, which turns exactly these into "Try it"
 * cards; ` ```text ` and any other language stay static.
 */
const CONCEPT_FENCE = /```([A-Za-z0-9_+-]*)[^\n]*\n([\s\S]*?)```/g;
const RUNNABLE_LANGUAGES = new Set(["", "python", "py"]);
/** The playground preset that is meant to fail: the reader fixes it. */
export const FIX_THE_BUG = "Fix the bug";
/** First line of a block that raises an error on purpose: `# This raises ValueError on purpose.` */
const ON_PURPOSE = /^\s*#\s*This raises (\w+) on purpose\.\s*$/;

/**
 * Code the reader can Run with no stated output: every runnable concept block
 * and every playground preset except "Fix the bug". Each Run starts a fresh
 * interpreter, so each must work on its own.
 */
export function conceptPrograms(enriched) {
  const programs = [];
  let block = 0;
  for (const match of (enriched.concept_explanation ?? "").matchAll(CONCEPT_FENCE)) {
    if (!RUNNABLE_LANGUAGES.has(match[1].toLowerCase())) continue;
    block += 1;
    programs.push({ code: match[2].replace(/\n+$/, ""), label: `concept block ${block}` });
  }
  for (const activity of enriched.activities ?? []) {
    if (activity.type !== "playground") continue;
    (activity.presets ?? []).forEach((preset, index) => {
      if (preset.label !== FIX_THE_BUG) programs.push({ code: preset.code ?? "", label: `try-it preset ${index + 1}` });
    });
  }
  return programs.filter((program) => program.code.trim());
}

/**
 * The "Fix the bug" presets with what each must show: its code (meant to fail)
 * and its hidden fix (meant to print `expect`). Missing fields are reported as
 * problems instead of programs.
 */
export function fixTheBugPrograms(enriched) {
  const programs = [];
  const problems = [];
  for (const activity of enriched.activities ?? []) {
    if (activity.type !== "playground") continue;
    (activity.presets ?? []).forEach((preset, index) => {
      if (preset.label !== FIX_THE_BUG) return;
      const label = `try-it preset ${index + 1} (Fix the bug)`;
      if (typeof preset.expect !== "string" || !preset.expect.trim()) problems.push(`${label} needs a non-empty "expect"`);
      if (typeof preset.fixed !== "string" || !preset.fixed.trim()) problems.push(`${label} needs a "fixed" program`);
      else if (preset.fixed.trim() === (preset.code ?? "").trim()) problems.push(`${label} "fixed" is the same as its code`);
      if (typeof preset.expect === "string" && typeof preset.fixed === "string") {
        programs.push({ code: preset.code ?? "", fixed: preset.fixed, expect: preset.expect, label });
      }
    });
  }
  return { programs, problems };
}

/**
 * Why a "Fix the bug" run is wrong, or null: the buggy code must fail (raise,
 * or print something other than `expect`); the fixed code must print `expect`.
 */
export function fixTheBugProblem(kind, run, expect) {
  const matches = !run.error && normalizeOutput(run.output) === normalizeOutput(expect);
  if (kind === "bug") return matches ? "already prints its expected output, so there is no bug to fix" : null;
  if (run.error) return `fixed code raises ${run.error}`;
  return matches ? null : `fixed code prints ${JSON.stringify(run.output)}, not its "expect"`;
}

/**
 * Why a runnable block's Run fails, or null when it is fine: it finishes, or
 * it raises the error its first line names, or it waits for `input()`
 * (empty stdin raises EOFError; the page shows an input box).
 */
export function conceptRunProblem(code, error) {
  const intended = ON_PURPOSE.exec(code.split("\n", 1)[0])?.[1];
  const kind = error ? error.split(":", 1)[0] : null;
  if (kind === "EOFError" && code.includes("input(")) return null;
  if (intended) return kind === intended ? null : kind ? `raises ${error}, not the ${intended} its first line names` : `says it raises ${intended} but finishes`;
  return error ? `fails: ${error}` : null;
}

const HARNESS = String.raw`
import io, json, os, shutil, sys, contextlib, tempfile
# -I ignores PYTHONIOENCODING, so decode the jobs as UTF-8 explicitly (Windows
# would otherwise use its ANSI code page and garble non-ASCII programs).
jobs = json.loads(sys.stdin.buffer.read().decode("utf-8"))
results = []
for code in jobs:
    workdir = tempfile.mkdtemp(prefix="pylabs-lesson-")
    os.chdir(workdir)
    buffer = io.StringIO()
    error = None
    sys.stdin = io.StringIO("")
    try:
        with contextlib.redirect_stdout(buffer):
            exec(compile(code, "<example>", "exec"), {"__name__": "__main__"})
    except BaseException as caught:
        error = type(caught).__name__ + ": " + str(caught)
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
  throw new Error("[validate-lessons] Python 3 is required: put it on PATH or set PYTHON.");
}

function runAll(python, programs) {
  if (!programs.length) return [];
  const result = spawnSync(python, ["-I", "-c", HARNESS], {
    input: JSON.stringify(programs),
    encoding: "utf8",
    timeout: RUN_TIMEOUT_MS,
    maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, PYTHONIOENCODING: "utf-8", MPLBACKEND: "Agg" },
  });
  if (result.error || result.status !== 0) throw new Error(`[validate-lessons] harness failed: ${result.error?.message ?? result.stderr.trim()}`);
  return JSON.parse(result.stdout);
}

function main(only) {
  const read = (...parts) => JSON.parse(readFileSync(join(CONTENT, ...parts), "utf8"));
  const plan = read("course-plan.json");
  const failures = [];
  const jobs = [];
  let checked = 0;
  for (const course of Object.values(plan.courses)) {
    for (const id of [...course.lessons, ...(course.projects ?? [])]) {
      if (only.length && !only.includes(id)) continue;
      checked += 1;
      const lesson = read("lessons", `${id}.json`);
      const bank = read("quizzes", `${id}.json`);
      for (const problem of lessonProblems(lesson, bank, course.budget)) failures.push(`${id}: ${problem}`);
      for (const example of examplePrograms(lesson.enriched_content ?? {})) jobs.push({ id, example });
      for (const program of conceptPrograms(lesson.enriched_content ?? {})) jobs.push({ id, example: program, free: true });
      const bugs = fixTheBugPrograms(lesson.enriched_content ?? {});
      for (const problem of bugs.problems) failures.push(`${id}: ${problem}`);
      for (const program of bugs.programs) {
        jobs.push({ id, example: { code: program.code, label: program.label }, bug: "bug", expect: program.expect });
        jobs.push({ id, example: { code: program.fixed, label: program.label }, bug: "fixed", expect: program.expect });
      }
    }
  }
  const runs = runAll(findPython(), jobs.map((job) => job.example.code));
  let runnable = 0;
  let bugs = 0;
  jobs.forEach(({ id, example, free, bug, expect }, index) => {
    const run = runs[index];
    if (bug) {
      if (bug === "fixed") bugs += 1;
      const problem = fixTheBugProblem(bug, run, expect);
      if (problem) failures.push(`${id}: ${example.label} ${problem}`);
      return;
    }
    if (free) {
      runnable += 1;
      const problem = conceptRunProblem(example.code, run.error);
      if (problem) failures.push(`${id}: ${example.label} ${problem}`);
      return;
    }
    if (run.error) failures.push(`${id}: ${example.label} raised ${run.error}`);
    else if (normalizeOutput(run.output) !== normalizeOutput(example.output ?? "")) {
      failures.push(`${id}: ${example.label} prints ${JSON.stringify(run.output)}, not its stated output`);
    }
  });
  if (failures.length) throw new Error(`[validate-lessons] ${failures.length} problems:\n${failures.join("\n")}`);
  console.log(
    `PASS: ${checked} course-plan lessons meet the budget; ${jobs.length - runnable - bugs * 2} examples print their stated output, ${runnable} Try it blocks run and ${bugs} Fix the bug presets fail as written and pass when fixed, on CPython`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2));
}
