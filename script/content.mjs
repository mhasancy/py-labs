/**
 * Merges the authored JSON in /content into one bundle the client imports.
 * Run with `node script/content.mjs` (also wired into `npm run dev` / `build`).
 */
import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { marked } from "marked";
import sanitizeHtml from "sanitize-html";
import { splitLesson } from "./lesson-public.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const contentDir = join(root, "content");
const outFile = join(root, "src", "content", "bundle.json");

const read = (...parts) => JSON.parse(readFileSync(join(contentDir, ...parts), "utf8"));
const tryRead = (...parts) => {
  try {
    return read(...parts);
  } catch {
    return undefined;
  }
};
const readOptional = (...parts) => {
  for (const part of parts) {
    try {
      return read(part);
    } catch {
      // Try the next file.
    }
  }
  return undefined;
};

const modules = [];
const lessonIndex = [];

const referenceCategories = ["builtin", "list", "dict", "string", "set", "tuple", "file"];
const reference = referenceCategories.map((category) => read("reference", `${category}.json`));
const relatedReferences = read("related-references.json");
const referenceById = new Map(
  reference.flatMap((group) =>
    group.entries.map((entry) => [
      entry.id,
      {
        label: entry.name,
        url: `/reference/${group.category}/${entry.id}`,
        note: entry.summary,
      },
    ]),
  ),
);

function resolveReferences(scope, id) {
  return (relatedReferences[scope]?.[id] ?? []).map((referenceId) => {
    const referenceEntry = referenceById.get(referenceId);
    if (!referenceEntry) {
      throw new Error(
        `[content] Unknown related reference ${referenceId} for ${scope}.${id}`,
      );
    }
    return referenceEntry;
  });
}

const QUIZ_CHOICE_KINDS = ["concept", "predict-output", "spot-the-bug", "syntax", "true-false"];
const QUIZ_KINDS = [...QUIZ_CHOICE_KINDS, "multi-select", "fill-blank", "order-lines", "match-output"];
/** Shape rules for quiz bank questions of every kind; script/validate-quiz-kinds.mjs additionally runs the code kinds. */
function checkQuizBank(lessonId, questions) {
  const ids = new Set();
  for (const q of questions) {
    const where = `quizzes/${lessonId}.json ${q?.id}`;
    if (!QUIZ_KINDS.includes(q?.kind)) throw new Error(`${where}: unknown kind ${q?.kind}`);
    if (ids.has(q.id)) throw new Error(`${where}: duplicate id`);
    ids.add(q.id);
    for (const key of ["q", "explain"]) if (typeof q[key] !== "string" || !q[key].trim()) throw new Error(`${where}: ${key} must be text`);
    if (!["easy", "medium", "hard"].includes(q.difficulty)) throw new Error(`${where}: difficulty`);
    const strings = (value, min, max) => Array.isArray(value) && value.length >= min && value.length <= max && value.every((v) => typeof v === "string" && v.length > 0) && new Set(value).size === value.length;
    if (QUIZ_CHOICE_KINDS.includes(q.kind)) {
      const count = q.kind === "true-false" ? 2 : 4;
      if (!strings(q.options, count, count) || !Number.isInteger(q.answer) || q.answer < 0 || q.answer >= count) throw new Error(`${where}: needs ${count} distinct options and an answer index`);
    } else if (q.kind === "multi-select") {
      if (!strings(q.options, 3, 6) || !Array.isArray(q.answers) || !q.answers.length || new Set(q.answers).size !== q.answers.length || q.answers.some((i) => !Number.isInteger(i) || i < 0 || i >= q.options.length)) throw new Error(`${where}: multi-select needs 3 to 6 options and a set of answer indexes`);
    } else if (q.kind === "fill-blank") {
      if (typeof q.code !== "string" || q.code.split("___").length !== 2 || !strings(q.accept, 1, 6) || q.accept.some((a) => a !== a.trim() || a.length > 200) || typeof q.expectedOutput !== "string") throw new Error(`${where}: fill-blank needs code with one ___ gap, trimmed accept entries and expectedOutput`);
    } else if (q.kind === "order-lines") {
      if (!strings(q.lines, 3, 10) || typeof q.expectedOutput !== "string") throw new Error(`${where}: order-lines needs 3 to 10 distinct lines and expectedOutput`);
    } else if (!Array.isArray(q.pairs) || q.pairs.length < 3 || q.pairs.length > 6 || new Set(q.pairs.map((p) => p.output)).size !== q.pairs.length || q.pairs.some((p) => typeof p.snippet !== "string" || typeof p.output !== "string")) {
      throw new Error(`${where}: match-output needs 3 to 6 pairs with distinct outputs`);
    }
  }
}

const LAB_TASK_KINDS = ["write", "complete", "fix", "predict", "trace", "refactor", "challenge"];
/** Shape rules for lesson Lab tasks; script/validate-labs.mjs additionally runs every solution. */
function checkLabTasks(lessonId, tasks) {
  if (!Array.isArray(tasks)) throw new Error(`${lessonId}: labTasks must be an array`);
  const seen = new Set();
  for (const task of tasks) {
    const where = `${lessonId}: lab task ${task?.id}`;
    if (!/^[a-z0-9][a-z0-9-]*$/.test(task?.id ?? "")) throw new Error(`${where}: id must be lowercase letters, digits and hyphens`);
    if (seen.has(task.id)) throw new Error(`${where}: duplicate id`);
    seen.add(task.id);
    if (!LAB_TASK_KINDS.includes(task.kind)) throw new Error(`${where}: unknown kind ${task.kind}`);
    for (const key of ["title", "prompt", "starter", "solution", "expectedOutput"]) {
      if (typeof task[key] !== "string" || (key !== "starter" && !task[key].trim())) throw new Error(`${where}: ${key} must be a string`);
    }
    if (!Array.isArray(task.hints) || !task.hints.length || task.hints.length > 10) throw new Error(`${where}: hints needs 1 to 10 entries`);
    if (task.kind === "refactor" && !(task.requires?.length || task.forbids?.length)) throw new Error(`${where}: refactor needs requires or forbids`);
    if (task.kind === "trace") {
      const { columns, rows } = task.trace ?? {};
      if (!Array.isArray(columns) || !columns.length || !Array.isArray(rows) || !rows.length || rows.some((row) => row.length !== columns.length)) {
        throw new Error(`${where}: trace needs columns and equal-width rows`);
      }
    } else if (task.trace) throw new Error(`${where}: only trace tasks carry a trace`);
  }
}

// End-of-lesson worked examples are authored across files keyed by lesson id.
// The old reveal-answer question arrays are deliberately not bundled: every
// learner exercise now goes through the real editor/checks pipeline.
const practicePacks = Object.assign(
  {},
  ...["practice.json", "practice2.json", "practice3.json"].map(
    (file) => readOptional(file) ?? {},
  ),
);

// Module-level coding labs: write-and-run exercises shared by module pages and
// the dedicated Practice area.
const modulePractice = readOptional("coding-practice.json");
// Lesson header "what you will learn" titles, explore searches and official docs links.
const lessonExtras = readOptional("lesson-extras.json") ?? {};
// Related reading is resolved from PyLabs's own reference library. The map
// stores entry ids rather than duplicate labels/descriptions, so a reference
// edit is reflected everywhere it appears.

const LESSON_HTML_CONFIG = {
  allowedTags: [
    "h1", "h2", "h3", "h4", "h5", "h6", "p", "ul", "ol", "li", "blockquote", "pre", "code",
    "strong", "em", "hr", "br", "table", "thead", "tbody", "tr", "th", "td",
    "a", "div", "span", "svg", "g", "rect", "circle", "text", "line", "path",
    "marker", "defs", "linearGradient", "stop",
  ],
  allowedAttributes: {
    "*": ["class", "id"],
    a: ["href", "title"],
    svg: ["viewBox", "width", "height", "xmlns"],
    rect: ["x", "y", "width", "height", "rx", "fill", "stroke", "stroke-width", "opacity", "fill-opacity", "stroke-opacity"],
    circle: ["cx", "cy", "r", "fill", "stroke", "stroke-width", "opacity", "fill-opacity", "stroke-opacity"],
    text: ["x", "y", "fill", "font-size", "font-weight", "font-family", "text-anchor", "opacity"],
    line: ["x1", "y1", "x2", "y2", "stroke", "stroke-width", "stroke-dasharray", "stroke-opacity", "opacity", "marker-end", "marker-start"],
    path: ["d", "fill", "stroke", "stroke-width", "stroke-dasharray", "stroke-opacity", "fill-opacity", "opacity"],
    marker: ["id", "viewBox", "markerWidth", "markerHeight", "refX", "refY", "orient"],
    th: ["align"],
    td: ["align"],
    linearGradient: ["id", "x1", "y1", "x2", "y2"],
    stop: ["offset", "stop-color", "stop-opacity"],
    g: ["fill", "stroke", "transform"],
  },
  allowedSchemes: ["http", "https", "mailto"],
  allowVulnerableTags: false,
};

function sanitizeLessonHtml(html) {
  if (!html) return "";
  return sanitizeHtml(html, LESSON_HTML_CONFIG);
}

// Authored lesson fields the structured sections do not cover, rendered once at
// build time into sanitized HTML so the single lesson renderer shows them.
const DEEP_DIVE_FIELDS = [
  ["why_this_matters", "Why it matters"],
  ["learning_objectives", "Learning objectives"],
  ["overview", "Overview"],
  ["mental_model", "Mental model"],
  ["sections", "In depth"],
  ["what_happens_under_the_hood", "Under the hood"],
  ["cpython_internals", "CPython internals"],
  ["syntax_breakdown", "Syntax breakdown"],
  ["syntax_reference_table", "Syntax table"],
  ["code_examples", "More code examples"],
  ["interactive_examples", "Interactive examples"],
  ["edge_cases", "Edge cases"],
  ["anti_patterns", "Anti-patterns"],
  ["debugging_scenarios", "Debugging scenarios"],
  ["debugging_guide", "Debugging guide"],
  ["best_practices", "Best practices"],
  ["design_patterns", "Design patterns"],
  ["memory_performance_tradeoffs", "Memory and performance"],
  ["performance_benchmarks", "Performance"],
  ["security_implications", "Security"],
  ["real_world_applications", "Real-world applications"],
  ["real_world_projects", "Real-world projects"],
  ["ecosystem_context", "Ecosystem"],
  ["cheat_sheet_reference", "Cheat sheet"],
  ["summary_next_steps", "Next steps"],
];
const TITLE_KEYS = ["title", "name", "case", "scenario"];
const CODE_KEY = /(^|_)(code|example|bad|good|output|buggy|syntax|snippet)(_|$)/;
const escapeHtml = (text) => String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const humanize = (key) => key.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
const inline = (text) => marked.parseInline(String(text));
const fieldHtml = (key, value) => {
  if (value === null || value === undefined || value === "") return "";
  if (Array.isArray(value)) return `<p><strong>${escapeHtml(humanize(key))}:</strong></p><ul>${value.map((item) => `<li>${inline(typeof item === "string" ? item : JSON.stringify(item))}</li>`).join("")}</ul>`;
  const text = typeof value === "string" ? value : JSON.stringify(value);
  if (CODE_KEY.test(key)) return `<p><strong>${escapeHtml(humanize(key))}:</strong></p><pre><code>${escapeHtml(text)}</code></pre>`;
  return `<p><strong>${escapeHtml(humanize(key))}:</strong> ${inline(text)}</p>`;
};
function deepDiveHtml(key, value) {
  if (typeof value === "string") return marked.parse(value);
  if (Array.isArray(value)) {
    if (value.every((item) => typeof item === "string")) return `<ul>${value.map((item) => `<li>${inline(item)}</li>`).join("")}</ul>`;
    if (key === "sections") return value.map((s) => `<h4>${escapeHtml(s.title || "")}</h4>${s.content || ""}`).join("");
    if (key === "syntax_reference_table") {
      const columns = [...new Set(value.flatMap((row) => Object.keys(row)))];
      const cell = (column, text) => (CODE_KEY.test(column) ? `<code>${escapeHtml(text)}</code>` : inline(text));
      return `<table><thead><tr>${columns.map((c) => `<th>${escapeHtml(humanize(c))}</th>`).join("")}</tr></thead><tbody>${value
        .map((row) => `<tr>${columns.map((c) => `<td>${row[c] === undefined ? "" : cell(c, row[c])}</td>`).join("")}</tr>`)
        .join("")}</tbody></table>`;
    }
    return value
      .map((item) => {
        const titleKey = TITLE_KEYS.find((k) => typeof item[k] === "string");
        const body = Object.entries(item).filter(([k]) => k !== titleKey && k !== "id").map(([k, v]) => fieldHtml(k, v)).join("");
        return `${titleKey ? `<h4>${inline(item[titleKey])}</h4>` : ""}${body}`;
      })
      .join("<hr>");
  }
  if (value && typeof value === "object") return Object.entries(value).map(([k, v]) => fieldHtml(k, v)).join("");
  return "";
}
/** Reads each field from enriched_content first, then the lesson root. Input must be the public split. */
function deepDive(publicLesson) {
  const ec = publicLesson.enriched_content || {};
  return DEEP_DIVE_FIELDS.flatMap(([key, title]) => {
    const value = ec[key] ?? publicLesson[key];
    const html = value === undefined ? "" : sanitizeLessonHtml(deepDiveHtml(key, value));
    return html.trim() ? [{ id: key.replace(/_/g, "-"), title, html }] : [];
  });
}

// Normalized text of every scored lesson-quiz question. Booster copies of these
// are dropped: revealing their keys would expose the scored quiz before finalization.
const normalizeQuestion = (text) => String(text).replace(/\s+/g, " ").trim().toLowerCase();
const scoredQuestions = new Set(
  readdirSync(join(contentDir, "quizzes"))
    .filter((name) => name.endsWith(".json"))
    .flatMap((name) => read("quizzes", name).questions.map((q) => normalizeQuestion(q.q))),
);
// Per lesson, the only secret paths the renderer may reveal (written to lesson-secrets.json).
const revealable = {};

function stripCodeFences(code) {
  if (!code) return "";
  let c = code.trim();
  if (c.startsWith("```python")) c = c.slice(9);
  else if (c.startsWith("```py")) c = c.slice(5);
  else if (c.startsWith("```")) c = c.slice(3);
  if (c.endsWith("```")) c = c.slice(0, -3);
  return c.trim();
}

const moduleFiles = readdirSync(contentDir)
  .filter((file) => /^m\d+\.json$/.test(file))
  .sort((a, b) => parseInt(a.slice(1)) - parseInt(b.slice(1)));

// Course ids are permanent once a certificate is issued: never rename or reuse one.
const { courses } = read("courses.json");
const courseIds = new Set(courses.map((course) => course.id));
if (courseIds.size !== courses.length) throw new Error("Duplicate course id in content/courses.json");
for (const course of courses) {
  if (typeof course.blurb !== "string" || !course.blurb.trim()) throw new Error(`Course ${course.id} needs a blurb`);
  if (course.prerequisite !== null && !courseIds.has(course.prerequisite)) throw new Error(`Unknown prerequisite for course ${course.id}`);
}
if (courses.filter((course) => course.legacy).length !== 1) throw new Error("content/courses.json needs exactly one legacy course");

for (const moduleFile of moduleFiles) {
  const doc = read(moduleFile);
  if (!courseIds.has(doc.module.course)) throw new Error(`${moduleFile}: module.course must be a course id from content/courses.json`);
  // m*.json holds module metadata and lesson order only; every lesson's
  // metadata, exercise and content come from content/lessons/<id>.json.
  const labs = doc.lessons.map((lessonId) => {
    const { id, title, summary, minutes, exercise, labTasks } = read("lessons", `${lessonId}.json`);
    if (id !== lessonId) throw new Error(`content/lessons/${lessonId}.json has id ${id}`);
    if (labTasks) checkLabTasks(lessonId, labTasks);
    const lesson = { id, title, summary, minutes, ...(exercise ? { exercise } : {}), ...(labTasks?.length ? { labTasks } : {}) };
    const bank = read("quizzes", `${lesson.id}.json`);
    checkQuizBank(lesson.id, bank.questions);
    lessonIndex.push({ id: lesson.id, moduleId: doc.module.id, title: lesson.title });
    if (practicePacks[lesson.id] || relatedReferences.lessons[lesson.id]) {
      lesson.practice = {
        example: practicePacks[lesson.id]?.example,
        references: resolveReferences("lessons", lesson.id),
      };
    }
    const authoredLesson = tryRead("lessons", `${lesson.id}.json`);
    let enriched = undefined;
    if (authoredLesson) {
      // The renderer is a client component, so it only ever sees the public
      // split. Secrets stay in lesson-secrets.json and are revealed by path.
      const { publicLesson: rawLesson, secrets } = splitLesson(authoredLesson);
      const ecKey = authoredLesson.enriched_content ? "enriched_content." : "";
      const ec = rawLesson.enriched_content || rawLesson;
      /** Items of an authored array with the dotted secrets path of each entry. */
      const authored = (key) => {
        if (ec[key]) return ec[key].map((item, index) => [item, `${ecKey}${key}.${index}`]);
        return (rawLesson[key] || []).map((item, index) => [item, `${key}.${index}`]);
      };
      const secretPath = (base, ...fields) => {
        for (const field of fields) if (Object.hasOwn(secrets, `${base}.${field}`)) return `${base}.${field}`;
        return undefined;
      };
      const hintCount = (path) => (path ? [secrets[path]].flat().filter(Boolean).length : 0);
      const guided = (key, defaults) => authored(key).map(([ex, base]) => {
        const hintsPath = secretPath(base, "hints", "hint");
        return {
          title: ex.title || defaults.title,
          type: ex.type || defaults.type,
          difficulty: ex.difficulty || "Beginner",
          xp_reward: ex.xp_reward || 0,
          starter_code: ex.starter_code || "",
          instructions: ex.instructions || ex.prompt || ex.problem || "",
          common_mistakes: ex.common_mistakes || [],
          hintCount: hintCount(hintsPath),
          hintsPath,
          solutionPath: secretPath(base, "solution", "solution_code"),
          expectedOutputPath: secretPath(base, "expected_output", "expectedOutput"),
        };
      });
      const booster = (key) => authored(key).map(([q, base]) => ({
        id: q.id || "",
        q: q.q || "",
        options: q.options || [],
        difficulty: q.difficulty || "medium",
        kind: q.kind || "concept",
        answerPath: `${base}.answer`,
        explainPath: `${base}.explain`,
      })).filter((q) => Object.hasOwn(secrets, q.answerPath) && !scoredQuestions.has(normalizeQuestion(q.q)));
      const rawConcept = ec.concept_explanation || rawLesson.concept_explanation || "";
      const rawSyntax = stripCodeFences(ec.syntax_reference || rawLesson.syntax_reference || "");
      enriched = {
        concept_html: sanitizeLessonHtml(marked.parse(rawConcept)),
        syntax_reference: rawSyntax,
        worked_examples: (ec.worked_examples || rawLesson.worked_examples || []).map((ex) => ({
          title: ex.title || "Worked Example",
          difficulty: ex.difficulty || "Beginner",
          problem: ex.problem || "",
          code: ex.solution || ex.code || "",
          output: ex.output || "",
          explanation: ex.explanation || "",
        })),
        common_pitfalls: (ec.common_pitfalls || rawLesson.common_pitfalls || []).map((pit) => ({
          name: pit.name || pit.title || "Common Pitfall",
          buggy_code: pit.buggy_code || "",
          error_behavior: pit.error_behavior || "",
          why_it_happens: pit.why_it_happens || "",
          how_to_fix: pit.how_to_fix || "",
        })),
        real_world_examples: (ec.real_world_examples || rawLesson.real_world_examples || []).map((rw) => ({
          title: rw.title || "Production System",
          industry: rw.industry || "General",
          company_context: rw.company_context || rw.scenario || "",
          code: rw.code || "",
          output: rw.output || "",
          explanation: rw.explanation || "",
        })),
        practice_tasks: authored("practice_tasks").map(([task, base]) => ({
          title: task.title || "Challenge",
          description: task.description || "",
          requirements: task.requirements || [],
          starterCode: task.starter_code || "",
          solutionPath: secretPath(base, "solution", "solution_code"),
          time: task.estimated_time_minutes || 15,
        })),
        key_takeaways: ec.key_takeaways || rawLesson.key_takeaways || [],
        faq: (ec.faq || rawLesson.faq || []).map((f) => ({
          question: f.question || f.q || "",
          answer: f.answer || f.a || "",
        })),
        industry_case_study: ec.industry_case_study || rawLesson.industry_case_study || null,
        guided_exercises: [
          ...guided("exercises", { title: "Guided Exercise", type: "Coding Practice" }),
          ...guided("practice_exercises", { title: "Practice Exercise", type: "Coding Practice" }),
          ...guided("self_study_exercises", { title: "Self-Study Exercise", type: "Self Study" }),
        ],
        additional_quiz_questions: [
          ...booster("additional_quiz_questions"),
          ...booster("interactive_quiz"),
          ...booster("quiz_questions"),
        ],
        deep_dive: deepDive(rawLesson),
      };
      revealable[lesson.id] = new Set([
        ...enriched.guided_exercises.flatMap((ex) => [ex.hintsPath, ex.solutionPath, ex.expectedOutputPath]),
        ...enriched.practice_tasks.map((task) => task.solutionPath),
        ...enriched.additional_quiz_questions.flatMap((q) => [q.answerPath, q.explainPath]),
      ].filter((path) => path && Object.hasOwn(secrets, path)));
    }
    return { ...lesson, quiz: bank.questions, enriched, extras: lessonExtras[lesson.id] };
  });
  modules.push({
    ...doc.module,
    lessons: labs,
    practice: modulePractice?.[doc.module.id]
      ? {
          labs: modulePractice[doc.module.id].labs,
          references: resolveReferences("modules", doc.module.id),
        }
      : undefined,
  });
}

const cheatsheetsDoc = read("cheatsheets.json");
const cheatsheets = Array.isArray(cheatsheetsDoc) ? cheatsheetsDoc : cheatsheetsDoc.sheets;

const lessonExercises = modules.reduce(
  (sum, module) =>
    sum + module.lessons.filter((lesson) => lesson.exercise).length,
  0,
);
const labTaskTotal = modules.reduce(
  (sum, module) => sum + module.lessons.reduce((n, lesson) => n + (lesson.labTasks?.length ?? 0), 0),
  0,
);
const practiceLabs = modules.reduce(
  (sum, module) => sum + (module.practice?.labs.length ?? 0),
  0,
);

const stats = {
  modules: modules.length,
  lessons: lessonIndex.length,
  questions: modules.reduce(
    (sum, module) => sum + module.lessons.reduce((n, lesson) => n + lesson.quiz.length, 0),
    0,
  ),
  lessonExercises,
  practiceLabs,
  labTasks: labTaskTotal,
  exercises: lessonExercises + practiceLabs,
  minutes: modules.reduce(
    (sum, module) => sum + module.lessons.reduce((n, lesson) => n + (lesson.minutes ?? 0), 0),
    0,
  ),
  referenceEntries: reference.reduce((sum, group) => sum + group.entries.length, 0),
  cheatsheetRows: cheatsheets.reduce(
    (sum, sheet) => sum + sheet.sections.reduce((n, section) => n + section.rows.length, 0),
    0,
  ),
};

// Split: bundle.json keeps only list-level lesson metadata so a cold start does not
// parse every lesson body; each body is its own lazily loaded chunk (lesson-loaders.ts).
const outDir = dirname(outFile);
const lessonsDir = join(outDir, "lessons");
rmSync(lessonsDir, { recursive: true, force: true });
mkdirSync(lessonsDir, { recursive: true });
const stripTags = (html) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const searchLessons = [];
const loaders = [];
const indexModules = modules.map((module) => ({
  ...module,
  lessons: module.lessons.map((lesson) => {
    if (!/^[a-z0-9][a-z0-9-]*$/.test(lesson.id)) throw new Error(`Unsafe lesson id for a file name: ${lesson.id}`);
    const { quiz, exercise, labTasks, practice, enriched, extras, ...meta } = lesson;
    writeFileSync(join(lessonsDir, `${lesson.id}.json`), `${JSON.stringify({ quiz, exercise, labTasks, practice, enriched, extras })}\n`);
    loaders.push(`  "${lesson.id}": () => import("./lessons/${lesson.id}.json").then((m) => m.default as unknown as LessonBody),`);
    // Searchable text: the published lesson content the renderer shows.
    searchLessons.push({
      id: lesson.id,
      title: lesson.title,
      subtitle: module.title,
      haystack: [
        lesson.title,
        lesson.summary,
        ...(enriched?.key_takeaways ?? []),
        stripTags(enriched?.concept_html ?? ""),
        enriched?.syntax_reference ?? "",
        ...(enriched?.worked_examples ?? []).flatMap((example) => [example.title, example.code]),
      ].join(" ").toLowerCase(),
    });
    // Same digest assessment.ts used to compute at runtime over the full quiz; stored review rows match on it.
    const quizRevision = createHash("sha256").update(JSON.stringify(quiz)).digest("hex");
    return { ...meta, hasExercise: Boolean(exercise), quizKinds: [...new Set(quiz.map((question) => question.kind))], labKinds: (labTasks ?? []).map((task) => task.kind), quizCount: quiz.length, quizRevision };
  }),
}));

mkdirSync(outDir, { recursive: true });
writeFileSync(
  outFile,
  `${JSON.stringify({ courses, modules: indexModules, cheatsheets, reference, stats }, null, 0)}\n`,
);
writeFileSync(join(outDir, "search-lessons.json"), `${JSON.stringify(searchLessons)}\n`);
writeFileSync(
  join(outDir, "lesson-loaders.ts"),
  `// Generated by script/content.mjs. Do not edit.\nimport type { LessonBody } from "./index";\n\n` +
    `export const LESSON_LOADERS: Record<string, () => Promise<LessonBody>> = {\n${loaders.join("\n")}\n};\n`,
);

// Counts alone, so signup/achievements do not import the multi-MB bundle for a few numbers.
writeFileSync(join(dirname(outFile), "stats.json"), `${JSON.stringify(stats)}\n`);

// Browser-safe lesson JSON for the bespoke views, plus the server-only secrets
// that `revealLessonSecret` serves one item at a time to signed-in learners.
const publicDir = join(root, "src", "content", "lessons-public");
rmSync(publicDir, { recursive: true, force: true });
mkdirSync(publicDir, { recursive: true });
const lessonSecrets = {};
for (const file of readdirSync(join(contentDir, "lessons")).filter((name) => name.endsWith(".json"))) {
  const { publicLesson, secrets } = splitLesson(read("lessons", file));
  const id = file.slice(0, -5);
  writeFileSync(join(publicDir, file), `${JSON.stringify(publicLesson)}
`);
  // Only paths the lesson renderer reveals. Scored-quiz keys (root `quiz` and
  // booster copies of scored questions) are never revealable before finalization.
  const allowed = Object.fromEntries(Object.entries(secrets).filter(([path]) => revealable[id]?.has(path)));
  if (Object.keys(allowed).length) lessonSecrets[id] = allowed;
}
writeFileSync(join(root, "src", "content", "lesson-secrets.json"), `${JSON.stringify(lessonSecrets)}
`);

console.log(
  `[content] ${stats.modules} modules · ${stats.lessons} lessons · ${stats.questions} quiz questions · ` +
    `${stats.exercises} exercises · ${stats.referenceEntries} reference entries · ` +
    `${stats.cheatsheetRows} cheat sheet rows`,
);
