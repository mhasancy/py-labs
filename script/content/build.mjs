/**
 * Builds every generated file under src/content from the authored JSON in
 * /content, without touching the disk beyond reading. `script/content.mjs`
 * writes the result; tests compare it with the committed files.
 *
 * Sources, one per kind of data:
 * - content/courses.json: courses (ids are permanent once a certificate exists)
 * - content/course-plan.json: the lessons each course holds and its merges
 * - content/m<N>.json: module metadata and the ordered lesson ids
 * - content/lessons/<id>.json: everything about one lesson, including its
 *   server-only Lab tasks (`labTasks`, checked by ./lab-tasks.mjs)
 * - content/quizzes/<id>.json: the scored lesson quiz (checked by ./quiz-questions.mjs)
 * - content/coding-practice.json, practice*.json, lesson-extras.json,
 *   related-references.json, reference/*.json, cheatsheets.json
 *
 * Reference entries list the lessons whose code uses them, and lesson text
 * and cheat sheet notes link their first inline-code mention of an entry
 * (./reference-links.mjs). The build fails on a reference link to no entry.
 */
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { splitLesson } from "../lesson-public.mjs";
import { stripTags } from "./html.mjs";
import { glossaryEntries } from "./glossary.mjs";
import { checkLabTasks } from "./lab-tasks.mjs";
import { lessonBody, normalizeQuestion } from "./lesson-body.mjs";
import { checkQuizQuestions, quizKindCounts } from "./quiz-questions.mjs";
import { brokenReferenceLinks, lessonCode, linkInlineCode, linkNote, referenceIndex, referencesInCode } from "./reference-links.mjs";

const REFERENCE_CATEGORIES = ["builtin", "list", "dict", "string", "set", "tuple", "file"];
const PRACTICE_PACKS = ["practice.json", "practice2.json", "practice3.json"];
const SAFE_LESSON_ID = /^[a-z0-9][a-z0-9-]*$/;
/** At most this many lessons are listed under a reference entry. */
export const USED_IN_LIMIT = 6;

/** Generated-file paths, relative to src/content. */
export const OUTPUT_DIRS = ["lessons", "lessons-public"];
export const GENERATED_BY = "script/content.mjs";

const fail = (message) => {
  throw new Error(`[content] ${message}`);
};
const jsonLine = (value) => `${JSON.stringify(value)}\n`;
const sumOf = (items, count) => items.reduce((sum, item) => sum + count(item), 0);

function reader(contentDir) {
  const read = (...parts) => JSON.parse(readFileSync(join(contentDir, ...parts), "utf8"));
  const optional = (file) => {
    try {
      return read(file);
    } catch {
      return undefined;
    }
  };
  const jsonFiles = (dir) =>
    readdirSync(join(contentDir, dir))
      .filter((name) => name.endsWith(".json"))
      .sort();
  return { read, optional, jsonFiles };
}

function loadCourses(read) {
  const { courses } = read("courses.json");
  const ids = new Set(courses.map((course) => course.id));
  if (ids.size !== courses.length) fail("Duplicate course id in content/courses.json");
  for (const course of courses) {
    if (course.prerequisite !== null && !ids.has(course.prerequisite)) fail(`Unknown prerequisite for course ${course.id}`);
  }
  if (courses.length === 0) fail("content/courses.json needs at least one course");
  return { courses, ids };
}

/** Related reading resolves to PyLabs reference entries by id, so one edit updates every link. */
function referenceResolver(reference, related) {
  const links = new Map(
    reference.flatMap((group) =>
      group.entries.map((entry) => [entry.id, { label: entry.name, url: `/reference/${group.category}/${entry.id}`, note: entry.summary }]),
    ),
  );
  return (scope, id) =>
    (related[scope]?.[id] ?? []).map((referenceId) => links.get(referenceId) ?? fail(`Unknown related reference ${referenceId} for ${scope}.${id}`));
}

/**
 * Checks the modules against content/course-plan.json (when present): every
 * course serves exactly its planned lessons and projects, and a merged-away id
 * is never a lesson. Returns the merged-away id to survivor map, which the app
 * uses so a completion stored under a merged id counts for its survivor
 * (progress and unlocks only, never XP).
 */
function checkCoursePlan(plan, modules) {
  if (!plan) return {};
  const aliases = {};
  for (const [courseId, course] of Object.entries(plan.courses)) {
    const planned = [...course.lessons, ...course.projects].sort();
    const served = modules.filter((courseModule) => courseModule.course === courseId).flatMap((courseModule) => courseModule.lessons).sort();
    if (JSON.stringify(planned) !== JSON.stringify(served)) fail(`Modules of ${courseId} do not serve exactly the lessons in content/course-plan.json`);
    for (const [survivor, merged] of Object.entries(course.merges ?? {})) {
      if (!planned.includes(survivor)) fail(`Merge survivor ${survivor} is not a lesson of ${courseId}`);
      for (const id of merged) {
        if (aliases[id] || modules.some((courseModule) => courseModule.lessons.includes(id))) fail(`Merged lesson ${id} must not be served or merged twice`);
        aliases[id] = survivor;
      }
    }
  }
  return aliases;
}

/** The authored lesson without its Lab tasks: they are server-only and never part of the public copy or renderer data. */
const withoutLab = ({ labTasks, ...lesson }) => lesson;

/** Module files m1.json, m2.json, ... in numeric order. */
function moduleFiles(contentDir) {
  return readdirSync(contentDir)
    .filter((file) => /^m\d+\.json$/.test(file))
    .sort((a, b) => Number(a.slice(1, -5)) - Number(b.slice(1, -5)));
}

/**
 * @returns `{ files, stats }`: `files` maps each generated path (relative to
 *   src/content) to its exact text; `stats` is the course summary.
 */
export function buildContent(contentDir) {
  const { read, optional, jsonFiles } = reader(contentDir);
  const { courses, ids: courseIds } = loadCourses(read);
  const reference = REFERENCE_CATEGORIES.map((category) => read("reference", `${category}.json`));
  const relatedReferences = read("related-references.json");
  const references = referenceResolver(reference, relatedReferences);
  const referenceLinks = referenceIndex(reference);
  /** Reference entry id to the lessons whose code uses it, in course order. */
  const usedIn = new Map();
  // End-of-lesson worked examples, keyed by lesson id across several files.
  const practicePacks = Object.assign({}, ...PRACTICE_PACKS.map((file) => optional(file) ?? {}));
  const moduleLabs = optional("coding-practice.json");
  const lessonExtras = optional("lesson-extras.json") ?? {};
  const aliases = checkCoursePlan(
    optional("course-plan.json"),
    moduleFiles(contentDir).map((file) => ({ course: read(file).module.course, lessons: read(file).lessons })),
  );
  const scoredQuestions = new Set(jsonFiles("quizzes").flatMap((file) => read("quizzes", file).questions.map((question) => normalizeQuestion(question.q))));
  // Every prompt and code fragment of every scored question, so a public guess card cannot repeat one.
  const scoredTexts = new Set(
    jsonFiles("quizzes").flatMap((file) =>
      read("quizzes", file).questions.flatMap((question) =>
        [question.q, question.code, ...(question.lines ?? []), ...(question.pairs ?? []).map((pair) => pair.code)]
          .filter((text) => typeof text === "string")
          .map((text) => String(text).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().toLowerCase()),
      ),
    ),
  );

  const files = new Map();
  /** Lesson id to `{ publicLesson, secrets, revealable }` from the module pass. */
  const bodies = new Map();
  const searchLessons = [];
  /** WI-18: Lab task titles and prompts only, never starter, solution, output, tests or hints. */
  const searchLabs = [];
  const loaders = [];

  const modules = moduleFiles(contentDir).map((file) => {
    const { module: meta, lessons: lessonIds } = read(file);
    if (!courseIds.has(meta.course)) fail(`${file}: module.course must be a course id from content/courses.json`);
    const lessons = lessonIds.map((lessonId) => {
      if (!SAFE_LESSON_ID.test(lessonId)) fail(`Unsafe lesson id for a file name: ${lessonId}`);
      const authored = read("lessons", `${lessonId}.json`);
      const { id, title, summary, minutes, exercise } = authored;
      const labTasks = authored.labTasks === undefined ? undefined : checkLabTasks(lessonId, authored.labTasks);
      if (id !== lessonId) fail(`content/lessons/${lessonId}.json has id ${id}`);
      const quiz = checkQuizQuestions(id, read("quizzes", `${id}.json`));
      const practice =
        practicePacks[id] || relatedReferences.lessons?.[id]
          ? { example: practicePacks[id]?.example, references: references("lessons", id) }
          : undefined;
      const body = lessonBody(withoutLab(authored), scoredQuestions, scoredTexts, glossaryEntries(reference, relatedReferences.lessons?.[id]));
      bodies.set(id, body);
      const { enriched } = body;
      for (const target of new Map(lessonCode(enriched).flatMap((code) => referencesInCode(code, referenceLinks)).map((t) => [t.id, t])).values()) {
        usedIn.set(target.id, [...(usedIn.get(target.id) ?? []), { lessonId: id, title }]);
      }
      enriched.concept_html = linkInlineCode(enriched.concept_html, referenceLinks);
      enriched.deep_dive = enriched.deep_dive.map((section) => ({ ...section, html: linkInlineCode(section.html, referenceLinks) }));

      files.set(`lessons/${id}.json`, jsonLine({ quiz, exercise, labTasks, practice, enriched, extras: lessonExtras[id] }));
      loaders.push(`  "${id}": () => import("./lessons/${id}.json").then((m) => m.default as unknown as LessonBody),`);
      searchLessons.push({
        id,
        title,
        subtitle: meta.title,
        // In its own case: the search page shows a piece of it. Matching lowers it once, at load.
        text: [
          summary,
          ...enriched.key_takeaways,
          stripTags(enriched.concept_html),
          enriched.syntax_reference,
          ...enriched.worked_examples.flatMap((example) => [example.title, example.code]),
        ].join(" "),
      });
      (labTasks ?? []).forEach((task, index) => {
        searchLabs.push({ lessonId: id, n: index + 1, title: task.title, text: stripTags(task.prompt) });
      });
      // Stored review rows match a quiz by this digest without loading its body.
      const quizRevision = createHash("sha256").update(JSON.stringify(quiz)).digest("hex");
      return {
        id,
        title,
        summary,
        minutes,
        hasExercise: Boolean(exercise),
        ...(labTasks ? { labIndex: labTasks.map((task) => ({ id: task.id, kind: task.kind })) } : {}),
        quizCount: quiz.length,
        quizKinds: quizKindCounts(quiz),
        quizRevision,
        exercise,
        quiz,
      };
    });
    const labs = moduleLabs?.[meta.id];
    return {
      ...meta,
      lessons,
      practice: labs ? { labs: labs.labs, references: references("modules", meta.id) } : undefined,
    };
  });

  const cheatsheetsDoc = read("cheatsheets.json");
  // Notes link their first mention of an entry once per sheet section.
  const cheatsheets = (Array.isArray(cheatsheetsDoc) ? cheatsheetsDoc : cheatsheetsDoc.sheets).map((sheet) => ({
    ...sheet,
    sections: sheet.sections.map((section) => {
      const linked = new Set();
      return { ...section, rows: section.rows.map((row) => ({ ...row, note: linkNote(row.note, referenceLinks, linked) })) };
    }),
  }));
  const referenceWithLessons = reference.map((group) => ({
    ...group,
    entries: group.entries.map((entry) => {
      const lessons = usedIn.get(entry.id);
      return lessons ? { ...entry, usedIn: lessons.slice(0, USED_IN_LIMIT) } : entry;
    }),
  }));
  const allLessons = modules.flatMap((courseModule) => courseModule.lessons);
  const lessonExercises = allLessons.filter((lesson) => lesson.exercise).length;
  const practiceLabs = sumOf(modules, (courseModule) => courseModule.practice?.labs.length ?? 0);
  const stats = {
    modules: modules.length,
    lessons: allLessons.length,
    questions: sumOf(allLessons, (lesson) => lesson.quiz.length),
    lessonExercises,
    practiceLabs,
    exercises: lessonExercises + practiceLabs,
    labTasks: sumOf(allLessons, (lesson) => lesson.labIndex?.length ?? 0),
    minutes: sumOf(allLessons, (lesson) => lesson.minutes ?? 0),
    referenceEntries: sumOf(reference, (group) => group.entries.length),
    cheatsheetRows: sumOf(cheatsheets, (sheet) => sumOf(sheet.sections, (section) => section.rows.length)),
  };

  // bundle.json carries list-level lesson metadata only; bodies load per lesson.
  const indexModules = modules.map((courseModule) => ({
    ...courseModule,
    lessons: courseModule.lessons.map(({ exercise, quiz, ...meta }) => meta),
  }));
  files.set("bundle.json", jsonLine({ courses, modules: indexModules, aliases, cheatsheets, reference: referenceWithLessons, stats }));
  files.set("search-lessons.json", jsonLine(searchLessons));
  files.set("search-labs.json", jsonLine(searchLabs));
  files.set(
    "lesson-loaders.ts",
    `// Generated by ${GENERATED_BY}. Do not edit.\nimport type { LessonBody } from "./index";\n\n` +
      `export const LESSON_LOADERS: Record<string, () => Promise<LessonBody>> = {\n${loaders.join("\n")}\n};\n`,
  );
  // Counts alone, so signup and achievements do not import the bundle for a few numbers.
  files.set("stats.json", jsonLine(stats));
  // The ids old addresses need (src/lib/edge-paths.ts), so the Worker answers them
  // before Next loads, without carrying the whole bundle (CPU limit work, 2026-12-21).
  files.set(
    "routing.json",
    jsonLine({
      courses: courses.map((course) => course.id),
      modules: Object.fromEntries(modules.map((courseModule) => [courseModule.id, courseModule.course])),
      lessons: Object.fromEntries(modules.flatMap((courseModule) => courseModule.lessons.map((lesson) => [lesson.id, courseModule.id]))),
      aliases,
    }),
  );

  // Browser-safe copy of every authored lesson file, and the server-only secrets
  // the renderer may reveal. A lesson outside every module reveals nothing, and
  // scored-quiz keys are never revealable before finalization.
  const lessonSecrets = {};
  for (const file of jsonFiles("lessons")) {
    const id = file.slice(0, -5);
    const { publicLesson, secrets, revealable } = bodies.get(id) ?? { ...splitLesson(withoutLab(read("lessons", file))), revealable: new Set() };
    files.set(`lessons-public/${file}`, jsonLine(publicLesson));
    const allowed = Object.entries(secrets).filter(([path]) => revealable.has(path));
    if (allowed.length) lessonSecrets[id] = Object.fromEntries(allowed);
  }
  files.set("lesson-secrets.json", jsonLine(lessonSecrets));

  // Every reference link in every generated file, authored or linked here, names an entry.
  const broken = [...files].flatMap(([path, text]) => brokenReferenceLinks(text, referenceLinks).map((url) => `${path}: ${url}`));
  if (broken.length) fail(`Reference links to no entry:\n${[...new Set(broken)].join("\n")}`);

  return { files, stats };
}
