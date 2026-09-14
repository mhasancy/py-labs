/**
 * Merges the authored JSON in /content into one bundle the client imports.
 * Run with `node script/content.mjs` (also wired into `npm run dev` / `build`).
 */
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const contentDir = join(root, "content");
const outFile = join(root, "src", "content", "bundle.json");

const read = (...parts) => JSON.parse(readFileSync(join(contentDir, ...parts), "utf8"));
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
// Related reading is resolved from PyLabs's own reference library. The map
// stores entry ids rather than duplicate labels/descriptions, so a reference
// edit is reflected everywhere it appears.

const moduleFiles = readdirSync(contentDir)
  .filter((file) => /^m\d+\.json$/.test(file))
  .sort((a, b) => parseInt(a.slice(1)) - parseInt(b.slice(1)));

for (const moduleFile of moduleFiles) {
  const doc = read(moduleFile);
  const labs = doc.lessons.map((lesson) => {
    const bank = read("quizzes", `${lesson.id}.json`);
    lessonIndex.push({ id: lesson.id, moduleId: doc.module.id, title: lesson.title });
    if (practicePacks[lesson.id] || relatedReferences.lessons[lesson.id]) {
      lesson.practice = {
        example: practicePacks[lesson.id]?.example,
        references: resolveReferences("lessons", lesson.id),
      };
    }
    return { ...lesson, quiz: bank.questions };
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

mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(
  outFile,
  `${JSON.stringify({ modules, cheatsheets, reference, stats }, null, 0)}\n`,
);

console.log(
  `[content] ${stats.modules} modules · ${stats.lessons} lessons · ${stats.questions} quiz questions · ` +
    `${stats.exercises} exercises · ${stats.referenceEntries} reference entries · ` +
    `${stats.cheatsheetRows} cheat sheet rows`,
);
