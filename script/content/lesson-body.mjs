/**
 * Turns one authored lesson (content/lessons/<id>.json) into the data the
 * lesson renderer reads (`enriched`), plus the secret paths the renderer is
 * allowed to reveal. The renderer only ever sees the public split: answer
 * keys, solutions, hints and expected output are replaced by dotted paths
 * into lesson-secrets.json, which `revealLessonSecret` serves one at a time.
 */
import { splitLesson } from "../lesson-public.mjs";
import { deepDiveSections, markdownHtml, sanitize, stripCodeFences } from "./html.mjs";
import { checkedActivities } from "./activities.mjs";
import { markTerms } from "./glossary.mjs";
import { BANGLA_KEYS, checkedBangla } from "./bangla.mjs";

/** Whitespace- and case-insensitive question text, to match booster copies of scored questions. */
export const normalizeQuestion = (text) => String(text).replace(/\s+/g, " ").trim().toLowerCase();

const GUIDED_KINDS = [
  ["exercises", { title: "Guided Exercise", type: "Coding Practice" }],
  ["practice_exercises", { title: "Practice Exercise", type: "Coding Practice" }],
  ["self_study_exercises", { title: "Self-Study Exercise", type: "Self Study" }],
];
const BOOSTER_KINDS = ["additional_quiz_questions", "interactive_quiz", "quiz_questions"];

/**
 * @param authoredLesson the raw lesson JSON
 * @param scoredQuestions normalized text of every scored lesson-quiz question;
 *   booster copies of these are dropped so a reveal cannot leak a scored key
 * @param scoredTexts normalized prompts and code of every scored question; a
 *   public guess-card activity may not repeat one
 * @param glossary the lesson's reference entries (glossary.mjs `glossaryEntries`);
 *   the first inline-code use of each in the concept text becomes a term button
 * @param banglaDrafts keep Bangla notes the owner has not checked yet (a
 *   staging build sets BANGLA_DRAFTS=true); production leaves them out
 * @returns `{ enriched, secrets, revealable }`, where `revealable` is the set of
 *   secret paths the renderer references
 */
export function lessonBody(authoredLesson, scoredQuestions, scoredTexts = new Set(), glossary = [], banglaDrafts = process.env.BANGLA_DRAFTS === "true") {
  const { publicLesson, secrets } = splitLesson(authoredLesson);
  // Content may sit under `enriched_content` or at the lesson root.
  const source = publicLesson.enriched_content || publicLesson;
  const sourcePrefix = authoredLesson.enriched_content ? "enriched_content." : "";
  /** First of `source[key]` or `publicLesson[key]`, or the fallback. */
  const field = (key, fallback) => source[key] || publicLesson[key] || fallback;
  /** Array items of an authored list, each with its dotted secrets path. */
  const items = (key) =>
    source[key]
      ? source[key].map((item, index) => [item, `${sourcePrefix}${key}.${index}`])
      : (publicLesson[key] || []).map((item, index) => [item, `${key}.${index}`]);
  const secretPath = (base, ...names) => names.map((name) => `${base}.${name}`).find((path) => Object.hasOwn(secrets, path));
  const countHints = (path) => (path ? [secrets[path]].flat().filter(Boolean).length : 0);

  const guided = ([key, defaults]) =>
    items(key).map(([exercise, base]) => {
      const hintsPath = secretPath(base, "hints", "hint");
      return {
        title: exercise.title || defaults.title,
        type: exercise.type || defaults.type,
        difficulty: exercise.difficulty || "Beginner",
        starter_code: exercise.starter_code || "",
        instructions: exercise.instructions || exercise.prompt || exercise.problem || "",
        common_mistakes: exercise.common_mistakes || [],
        hintCount: countHints(hintsPath),
        hintsPath,
        solutionPath: secretPath(base, "solution", "solution_code"),
        expectedOutputPath: secretPath(base, "expected_output", "expectedOutput"),
      };
    });

  const boosters = (key) =>
    items(key)
      .map(([question, base]) => ({
        id: question.id || "",
        q: question.q || "",
        options: question.options || [],
        difficulty: question.difficulty || "medium",
        kind: question.kind || "concept",
        answerPath: `${base}.answer`,
        explainPath: `${base}.explain`,
      }))
      .filter((question) => Object.hasOwn(secrets, question.answerPath) && !scoredQuestions.has(normalizeQuestion(question.q)));

  const concept = markTerms(markdownHtml(field("concept_explanation", "")), glossary);
  const enriched = {
    concept_html: sanitize(concept.html),
    // Tappable terms: absent when the lesson lists no reference entries.
    ...(glossary.length ? { glossary: glossary.map((entry) => ({ ...entry, inText: concept.marked.has(entry.id) })) } : {}),
    // Optional hands-on activities: absent stays absent, so lessons without them build unchanged.
    ...(() => {
      const activities = checkedActivities(field("activities", null), authoredLesson.id, scoredTexts);
      return activities ? { activities } : {};
    })(),
    // Optional Bangla notes (WI-8): absent unless the lesson has notes to show.
    ...(() => {
      const bangla = checkedBangla(source, authoredLesson.id, banglaDrafts);
      return bangla ? { bangla } : {};
    })(),
    syntax_reference: stripCodeFences(field("syntax_reference", "")),
    worked_examples: field("worked_examples", []).map((example) => ({
      title: example.title || "Worked Example",
      difficulty: example.difficulty || "Beginner",
      problem: example.problem || "",
      code: example.solution || example.code || "",
      output: example.output || "",
      explanation: example.explanation || "",
      // Opt-in per example (WI-20): absent stays absent.
      ...(example.stepThrough === true ? { stepThrough: true } : {}),
    })),
    common_pitfalls: field("common_pitfalls", []).map((pitfall) => ({
      name: pitfall.name || pitfall.title || "Common Pitfall",
      buggy_code: pitfall.buggy_code || "",
      error_behavior: pitfall.error_behavior || "",
      why_it_happens: pitfall.why_it_happens || "",
      how_to_fix: pitfall.how_to_fix || "",
    })),
    real_world_examples: field("real_world_examples", []).map((example) => ({
      title: example.title || "Production System",
      industry: example.industry || "General",
      company_context: example.company_context || example.scenario || "",
      code: example.code || "",
      output: example.output || "",
      explanation: example.explanation || "",
    })),
    practice_tasks: items("practice_tasks").map(([task, base]) => ({
      title: task.title || "Challenge",
      description: task.description || "",
      requirements: task.requirements || [],
      starterCode: task.starter_code || "",
      solutionPath: secretPath(base, "solution", "solution_code"),
      time: task.estimated_time_minutes || 15,
    })),
    key_takeaways: field("key_takeaways", []),
    faq: field("faq", []).map((entry) => ({
      question: entry.question || entry.q || "",
      answer: entry.answer || entry.a || "",
    })),
    industry_case_study: field("industry_case_study", null),
    guided_exercises: GUIDED_KINDS.flatMap(guided),
    additional_quiz_questions: BOOSTER_KINDS.flatMap(boosters),
    deep_dive: deepDiveSections(publicLesson),
  };

  const revealable = new Set(
    [
      ...enriched.guided_exercises.flatMap((exercise) => [exercise.hintsPath, exercise.solutionPath, exercise.expectedOutputPath]),
      ...enriched.practice_tasks.map((task) => task.solutionPath),
      ...enriched.additional_quiz_questions.flatMap((question) => [question.answerPath, question.explainPath]),
    ].filter((path) => path && Object.hasOwn(secrets, path)),
  );
  // The Bangla source fields stay out of the public lesson: `enriched.bangla`
  // carries what may be shown, so an unchecked draft never ships in production.
  for (const key of BANGLA_KEYS) {
    delete source[key];
    delete publicLesson[key];
  }
  return { enriched, publicLesson, secrets, revealable };
}
