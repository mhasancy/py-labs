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
  if (course.prerequisite !== null && !courseIds.has(course.prerequisite)) throw new Error(`Unknown prerequisite for course ${course.id}`);
}
if (courses.filter((course) => course.legacy).length !== 1) throw new Error("content/courses.json needs exactly one legacy course");

for (const moduleFile of moduleFiles) {
  const doc = read(moduleFile);
  if (!courseIds.has(doc.module.course)) throw new Error(`${moduleFile}: module.course must be a course id from content/courses.json`);
  const labs = doc.lessons.map((lesson) => {
    const bank = read("quizzes", `${lesson.id}.json`);
    lessonIndex.push({ id: lesson.id, moduleId: doc.module.id, title: lesson.title });
    if (practicePacks[lesson.id] || relatedReferences.lessons[lesson.id]) {
      lesson.practice = {
        example: practicePacks[lesson.id]?.example,
        references: resolveReferences("lessons", lesson.id),
      };
    }
    const rawLesson = tryRead("lessons", `${lesson.id}.json`);
    let enriched = undefined;
    if (rawLesson) {
      const ec = rawLesson.enriched_content || rawLesson;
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
        practice_tasks: (ec.practice_tasks || rawLesson.practice_tasks || []).map((task) => ({
          title: task.title || "Challenge",
          description: task.description || "",
          requirements: task.requirements || [],
          starterCode: task.starter_code || "",
          modelCode: task.solution || "",
          time: task.estimated_time_minutes || 15,
        })),
        key_takeaways: ec.key_takeaways || rawLesson.key_takeaways || [],
        faq: (ec.faq || rawLesson.faq || []).map((f) => ({
          question: f.question || f.q || "",
          answer: f.answer || f.a || "",
        })),
        industry_case_study: ec.industry_case_study || rawLesson.industry_case_study || null,
        guided_exercises: (ec.exercises || rawLesson.exercises || []).map((ex) => ({
          title: ex.title || "Guided Exercise",
          type: ex.type || "Coding Practice",
          difficulty: ex.difficulty || "Beginner",
          xp_reward: ex.xp_reward || 5,
          starter_code: ex.starter_code || "",
          instructions: ex.instructions || "",
          hints: ex.hints || [],
          solution: ex.solution || "",
          expected_output: ex.expected_output || "",
          common_mistakes: ex.common_mistakes || [],
        })),
        additional_quiz_questions: (ec.additional_quiz_questions || rawLesson.additional_quiz_questions || []).map((q) => ({
          id: q.id || "",
          q: q.q || "",
          options: q.options || [],
          answer: typeof q.answer === "number" ? q.answer : 0,
          explain: q.explain || "",
          difficulty: q.difficulty || "medium",
          kind: q.kind || "concept",
        })),
      };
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
  exercises: lessonExercises + practiceLabs,
  runnable: modules.reduce(
    (sum, module) =>
      sum +
      module.lessons.reduce(
        (n, lesson) => n + lesson.blocks.filter((block) => block.type === "code" && block.runnable).length,
        0,
      ),
    0,
  ),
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
    const { blocks, keyPoints, quiz, exercise, practice, enriched, extras, ...meta } = lesson;
    writeFileSync(join(lessonsDir, `${lesson.id}.json`), `${JSON.stringify({ blocks, keyPoints, quiz, exercise, practice, enriched, extras })}\n`);
    loaders.push(`  "${lesson.id}": () => import("./lessons/${lesson.id}.json").then((m) => m.default as unknown as LessonBody),`);
    // Same text the in-memory search used to build from the full lesson.
    searchLessons.push({
      id: lesson.id,
      title: lesson.title,
      subtitle: module.title,
      haystack: [
        lesson.title,
        lesson.summary,
        ...(keyPoints ?? []),
        ...blocks.map((block) => {
          if (block.type === "text" || block.type === "note") return stripTags(block.html);
          if (block.type === "heading") return block.text;
          if (block.type === "code" || block.type === "syntax") return block.code;
          if (block.type === "table") return [...block.headers, ...block.rows.flat()].join(" ");
          return "";
        }),
      ].join(" ").toLowerCase(),
    });
    // Same digest assessment.ts used to compute at runtime over the full quiz; stored review rows match on it.
    const quizRevision = createHash("sha256").update(JSON.stringify(quiz)).digest("hex");
    return { ...meta, hasExercise: Boolean(exercise), quizCount: quiz.length, quizRevision };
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
  if (Object.keys(secrets).length) lessonSecrets[id] = secrets;
}
writeFileSync(join(root, "src", "content", "lesson-secrets.json"), `${JSON.stringify(lessonSecrets)}
`);

console.log(
  `[content] ${stats.modules} modules · ${stats.lessons} lessons · ${stats.questions} quiz questions · ` +
    `${stats.exercises} exercises · ${stats.referenceEntries} reference entries · ` +
    `${stats.cheatsheetRows} cheat sheet rows`,
);
