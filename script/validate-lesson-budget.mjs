#!/usr/bin/env node
/**
 * Lesson budget gate for the Foundations course (THREE_COURSE_PLAN "Lesson budget").
 *
 * For every Foundations lesson outside the projects module:
 * - 1,200 to 1,800 prose words. Prose is the lesson text a learner reads in
 *   enriched_content: objectives, why it matters, concept, syntax reference,
 *   worked-example problem and explanation, pitfall explanations, the
 *   real-world example text, key takeaways and the summary. Code, program
 *   output, titles and difficulty labels are not counted.
 * - exactly 2 worked examples, 3 pitfalls and 1 real-world example;
 * - no industry case study and no Level 3 (Advanced) worked example or exercise;
 * - stated minutes within 25% of words / 150;
 * - no emoji and no em dash in enriched_content.
 *
 * Usage: node script/validate-lesson-budget.mjs [--print]
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const CODE_KEYS = new Set(["solution", "output", "code", "buggy_code", "bad_code", "good_code", "fixed_code", "starter_code", "test_cases", "expected_output", "difficulty", "industry", "title", "name"]);
const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/u;
const EM_DASH = /\u2014/;

export const BUDGET = { min: 1200, max: 1800, workedExamples: 2, pitfalls: 3, realWorld: 1 };

const words = (value, key) => {
  if (CODE_KEYS.has(key)) return 0;
  if (typeof value === "string") return value.replace(/```[\s\S]*?```/g, " ").replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
  if (Array.isArray(value)) return value.reduce((sum, item) => sum + words(item), 0);
  if (value && typeof value === "object") return Object.entries(value).reduce((sum, [k, item]) => sum + words(item, k), 0);
  return 0;
};

export function proseWords(lesson) {
  const e = lesson.enriched_content ?? {};
  return ["learning_objectives", "why_this_matters", "concept_explanation", "syntax_reference", "worked_examples", "common_pitfalls", "real_world_examples", "key_takeaways", "summary_next_steps"].reduce(
    (sum, key) => sum + words(e[key]),
    0,
  );
}

const strings = (value, out = []) => {
  if (typeof value === "string") out.push(value);
  else if (Array.isArray(value)) value.forEach((item) => strings(item, out));
  else if (value && typeof value === "object") Object.values(value).forEach((item) => strings(item, out));
  return out;
};

export function foundationsLessonIds() {
  const ids = [];
  for (let n = 1; n <= 16; n += 1) {
    const mod = JSON.parse(readFileSync(join(root, "content", `m${n}.json`), "utf8"));
    if (mod.module.course === "python-foundations-v1" && mod.module.id !== "projects") ids.push(...mod.lessons);
  }
  return ids;
}

export function check(id, lesson) {
  const problems = [];
  const e = lesson.enriched_content ?? {};
  const count = proseWords(lesson);
  if (count < BUDGET.min || count > BUDGET.max) problems.push(`${count} prose words, expected ${BUDGET.min} to ${BUDGET.max}`);
  const sizes = [["worked_examples", BUDGET.workedExamples], ["common_pitfalls", BUDGET.pitfalls], ["real_world_examples", BUDGET.realWorld]];
  for (const [key, want] of sizes) if ((e[key] ?? []).length !== want) problems.push(`${key} has ${(e[key] ?? []).length}, expected ${want}`);
  if (e.industry_case_study) problems.push("industry_case_study must be removed");
  const advanced = [...(e.worked_examples ?? []), ...(e.exercises ?? [])].filter((x) => String(x.difficulty).toLowerCase() === "advanced" || /Level 3/.test(x.title ?? ""));
  if (advanced.length) problems.push(`${advanced.length} Level 3 / Advanced item(s)`);
  const minutes = lesson.minutes;
  const want = count / 150;
  if (!(minutes >= want * 0.75 && minutes <= want * 1.25)) problems.push(`minutes ${minutes} not within 25% of ${(want).toFixed(1)}`);
  const text = strings(e);
  if (text.some((s) => EMOJI.test(s))) problems.push("emoji in enriched_content");
  if (text.some((s) => EM_DASH.test(s))) problems.push("em dash in enriched_content");
  return { count, problems };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const print = process.argv.includes("--print");
  let failed = 0;
  for (const id of foundationsLessonIds()) {
    const lesson = JSON.parse(readFileSync(join(root, "content", "lessons", `${id}.json`), "utf8"));
    const { count, problems } = check(id, lesson);
    if (print) console.log(id.padEnd(26), count, `min ${lesson.minutes}`);
    for (const problem of problems) {
      failed += 1;
      console.error(`${id}: ${problem}`);
    }
  }
  if (failed) {
    console.error(`validate-lesson-budget: ${failed} problem(s)`);
    process.exit(1);
  }
  console.log(`validate-lesson-budget: ${foundationsLessonIds().length} Foundations lessons within budget`);
}
