/**
 * Splits one authored lesson JSON into a browser-safe copy and its server-only
 * secrets. The lesson renderer is built from the public copy; anything that
 * grades or teaches a learner's answer (quiz keys, exercise solutions, hints,
 * expected output, tests) stays server-side, and only the subset the renderer
 * references is revealable through the signed-in `revealLessonSecret` action. Worked examples, FAQ answers and explanation prose are
 * published curriculum and stay in the public copy.
 */

/** Array/object keys whose entries are exercises; solutions, hints and checks are secret. */
const EXERCISE_KEYS = new Set(["exercise", "exercises", "practice_tasks", "practice_exercises", "self_study_exercises"]);
const EXERCISE_SECRET_FIELDS = new Set(["solution", "solution_code", "hints", "hint", "test_cases", "tests", "expected_output", "expectedOutput"]);
/** Array keys whose entries are quiz questions; the answer key and explanation are secret. */
const QUIZ_KEYS = new Set(["quiz", "interactive_quiz", "quiz_questions", "additional_quiz_questions"]);
const QUIZ_SECRET_FIELDS = new Set(["answer", "explain"]);
/**
 * Lab tasks (`labTasks`) are server-only as a whole; the content build drops
 * them before the public copy is made. This split exists so build-output
 * guards such as verify-client-secrets.mjs also cover their secrets: the
 * exercise fields plus the trace table and the refactor patterns.
 */
const LAB_KEYS = new Set(["labTasks"]);
const LAB_SECRET_FIELDS = new Set([...EXERCISE_SECRET_FIELDS, "trace", "requires", "forbids"]);
/** Playground presets: the fixed program of a "Fix the bug" preset is the answer, so it stays server-side. */
const PRESET_KEYS = new Set(["presets"]);
const PRESET_SECRET_FIELDS = new Set(["fixed"]);

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

function strip(value, fields, path, secrets) {
  const out = {};
  for (const [key, child] of Object.entries(value)) {
    if (fields.has(key)) {
      secrets[`${path}.${key}`] = child;
      if (key === "hints" && Array.isArray(child)) out.hintCount = child.length;
    } else {
      out[key] = child;
    }
  }
  return out;
}

function walk(value, path, secrets, mode) {
  if (Array.isArray(value)) {
    return value.map((item, index) => {
      const itemPath = `${path}.${index}`;
      if (isObject(item) && mode) return walk(strip(item, mode, itemPath, secrets), itemPath, secrets, null);
      return walk(item, itemPath, secrets, mode);
    });
  }
  if (!isObject(value)) return value;
  const out = {};
  for (const [key, child] of Object.entries(value)) {
    const childPath = path ? `${path}.${key}` : key;
    let childMode = null;
    if (EXERCISE_KEYS.has(key)) childMode = EXERCISE_SECRET_FIELDS;
    else if (LAB_KEYS.has(key)) childMode = LAB_SECRET_FIELDS;
    else if (QUIZ_KEYS.has(key)) childMode = QUIZ_SECRET_FIELDS;
    else if (PRESET_KEYS.has(key)) childMode = PRESET_SECRET_FIELDS;
    if (childMode && isObject(child)) {
      out[key] = walk(strip(child, childMode, childPath, secrets), childPath, secrets, null);
    } else {
      out[key] = walk(child, childPath, secrets, childMode);
    }
  }
  return out;
}

/** Returns `{ publicLesson, secrets }`; secrets maps dotted paths such as `exercises.3.solution` to their values. */
export function splitLesson(lesson) {
  const secrets = {};
  const publicLesson = walk(lesson, "", secrets, null);
  return { publicLesson, secrets };
}
