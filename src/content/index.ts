import bundle from "./bundle.json";

/* ----------------------------------------------------------------- types */

export type Block =
  | { type: "heading"; text: string }
  | { type: "text"; html: string }
  | { type: "note"; html: string; tone?: string }
  | { type: "syntax"; code: string; caption?: string }
  | { type: "table"; caption?: string; headers: string[]; rows: string[][] }
  | {
      type: "code";
      code: string;
      runnable?: boolean;
      caption?: string;
      output?: string;
      suggestedChange?: string;
    };

export type QuizQuestion = {
  id: string;
  q: string;
  options: string[];
  answer: number;
  explain: string;
  difficulty: "easy" | "medium" | "hard";
  kind: "concept" | "predict-output" | "spot-the-bug" | "syntax";
};

export type Exercise = {
  prompt: string;
  starter: string;
  solution: string;
  expectedOutput?: string;
  hints: string[];
  tests?: string;
};

/**
 * A worked example anchored in a real-life situation: the scenario, runnable
 * code, its exact output, and the reasoning steps between the two.
 */
export type WorkedExample = {
  scenario: string;
  code: string;
  output?: string;
  steps?: string[];
};

export type LessonReference = {
  label: string;
  url: string;
  note?: string;
};

/** The optional end-of-lesson support pack: example and further reading. */
export type PracticeSet = {
  example?: WorkedExample;
  references?: LessonReference[];
};

/**
 * A hands-on coding exercise on the MODULE page rather than inside one
 * lesson: the same shape as the graded lesson exercise (so it flows through
 * the identical editor/checks pipeline), plus an id and display title.
 */
export type CodingLab = Exercise & {
  id: string;
  title: string;
};

/** The module-level pack: hands-on labs and topic-matched reading. */
export type ModulePractice = {
  labs: CodingLab[];
  references?: LessonReference[];
};

export type EnrichedWorkedExample = {
  title: string;
  difficulty?: string;
  problem: string;
  code: string;
  output?: string;
  explanation?: string;
};

export type EnrichedPitfall = {
  name: string;
  buggy_code?: string;
  error_behavior?: string;
  why_it_happens?: string;
  how_to_fix?: string;
};

export type EnrichedRealWorld = {
  title: string;
  industry?: string;
  company_context?: string;
  code?: string;
  output?: string;
  explanation?: string;
};

export type EnrichedPracticeTask = {
  title: string;
  description?: string;
  requirements?: string[];
  starterCode?: string;
  modelCode?: string;
  time?: number;
};

export type EnrichedFaq = {
  question: string;
  answer: string;
};

export type EnrichedCaseStudy = {
  scale?: string;
  architecture_overview?: string;
  code_pattern?: string;
  key_takeaways?: string[];
  company?: string;
  how_they_use_it?: string;
};

export type EnrichedGuidedExercise = {
  title: string;
  type?: string;
  difficulty?: string;
  xp_reward?: number;
  starter_code?: string;
  instructions?: string;
  hints?: string[];
  solution?: string;
  expected_output?: string;
  common_mistakes?: string[];
};

export type EnrichedQuizQuestion = {
  id: string;
  q: string;
  options: string[];
  answer: number;
  explain?: string;
  difficulty?: string;
  kind?: string;
};

export type EnrichedContent = {
  concept_html: string;
  syntax_reference?: string;
  worked_examples: EnrichedWorkedExample[];
  common_pitfalls: EnrichedPitfall[];
  real_world_examples: EnrichedRealWorld[];
  practice_tasks: EnrichedPracticeTask[];
  key_takeaways: string[];
  faq: EnrichedFaq[];
  industry_case_study?: EnrichedCaseStudy | null;
  guided_exercises?: EnrichedGuidedExercise[];
  additional_quiz_questions?: EnrichedQuizQuestion[];
};

export type Lesson = {
  id: string;
  title: string;
  summary: string;
  minutes: number;
  blocks: Block[];
  keyPoints?: string[];
  quiz: QuizQuestion[];
  exercise?: Exercise;
  practice?: PracticeSet;
  enriched?: EnrichedContent;
};

export type Module = {
  id: string;
  title: string;
  blurb: string;
  lessons: Lesson[];
  practice?: ModulePractice;
};

export type CheatSheet = {
  moduleId: string;
  title: string;
  intro: string;
  sections: { heading: string; rows: { code: string; note: string }[] }[];
};

export type ReferenceEntry = {
  id: string;
  name: string;
  signature: string;
  summary: string;
  description: string;
  params?: { name: string; desc: string }[];
  returns: string;
  example: string;
  output?: string;
  example2?: string;
  output2?: string;
  notes?: string[];
  related?: string[];
};

export type ReferenceGroup = {
  category: string;
  label: string;
  blurb: string;
  entries: ReferenceEntry[];
};

export type CourseStats = {
  modules: number;
  lessons: number;
  questions: number;
  lessonExercises: number;
  practiceLabs: number;
  exercises: number;
  runnable: number;
  minutes: number;
  referenceEntries: number;
  cheatsheetRows: number;
};

type Bundle = {
  modules: Module[];
  cheatsheets: CheatSheet[];
  reference: ReferenceGroup[];
  stats: CourseStats;
};

const data = bundle as unknown as Bundle;

export const MODULES: Module[] = data.modules;
export const CHEATSHEETS: CheatSheet[] = data.cheatsheets;
export const REFERENCE: ReferenceGroup[] = data.reference;
export const STATS: CourseStats = data.stats;

/* --------------------------------------------------------------- indexes */

export const LESSONS: Lesson[] = MODULES.flatMap(
  (courseModule) => courseModule.lessons,
);

const lessonById = new Map(LESSONS.map((lesson) => [lesson.id, lesson]));
const moduleOfLesson = new Map<string, Module>();
for (const courseModule of MODULES) {
  for (const lesson of courseModule.lessons) {
    moduleOfLesson.set(lesson.id, courseModule);
  }
}
const referenceById = new Map(
  REFERENCE.flatMap((group) =>
    group.entries.map((entry) => [entry.id, { entry, group }]),
  ),
);

export const getLesson = (id: string) => lessonById.get(id);
export const getModule = (id: string) =>
  MODULES.find((courseModule) => courseModule.id === id);
export const moduleForLesson = (id: string) => moduleOfLesson.get(id);
export const getCheatSheet = (moduleId: string) =>
  CHEATSHEETS.find((sheet) => sheet.moduleId === moduleId);
export const getReferenceEntry = (id: string) => referenceById.get(id);
export const getReferenceGroup = (category: string) =>
  REFERENCE.find((group) => group.category === category);

export const lessonPosition = (id: string) =>
  LESSONS.findIndex((lesson) => lesson.id === id);
export const nextLesson = (id: string) => LESSONS[lessonPosition(id) + 1];
export const previousLesson = (id: string) => LESSONS[lessonPosition(id) - 1];

/**
 * Module labs share the exercise-attempt table with lesson exercises. Prefixing
 * their ids keeps one stable progress key wherever a lab is rendered: its
 * module page, the Practice area, or a future deep link.
 */
export const practiceLabProgressId = (labId: string) => `practice:${labId}`;

/** Every saved exercise id in one module, used by practice progress cards. */
export function exerciseIdsForModule(courseModule: Module): string[] {
  return [
    ...courseModule.lessons
      .filter((lesson) => Boolean(lesson.exercise))
      .map((lesson) => lesson.id),
    ...(courseModule.practice?.labs ?? []).map((lab) =>
      practiceLabProgressId(lab.id),
    ),
  ];
}

const exerciseProgressIds = new Set(MODULES.flatMap(exerciseIdsForModule));
export const isExerciseProgressId = (id: string) =>
  exerciseProgressIds.has(id);

/** All quiz questions for a module, used by module exams. */
export const moduleQuestions = (moduleId: string): QuizQuestion[] => {
  const courseModule = getModule(moduleId);
  if (!courseModule) return [];
  return courseModule.lessons.flatMap((lesson) => lesson.quiz);
};

/** Deterministic-ish shuffle so an exam feels fresh on each attempt. */
export function sampleQuestions(
  pool: QuizQuestion[],
  count: number,
): QuizQuestion[] {
  const copy = [...pool];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, Math.min(count, copy.length));
}

export const FINAL_EXAM_SIZE = 30;
export const MODULE_EXAM_SIZE = 15;

/* ---------------------------------------------------------------- search */

const stripTags = (html: string) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

type SearchDoc = {
  kind: "lesson" | "reference" | "cheatsheet";
  id: string;
  href: string;
  title: string;
  subtitle: string;
  haystack: string;
};

let cachedSearchDocs: SearchDoc[] | undefined;

function getSearchDocs(): SearchDoc[] {
  if (cachedSearchDocs) return cachedSearchDocs;

  cachedSearchDocs = [
    ...LESSONS.map((lesson) => ({
      kind: "lesson" as const,
      id: lesson.id,
      href: `/lesson/${lesson.id}`,
      title: lesson.title,
      subtitle: moduleOfLesson.get(lesson.id)?.title ?? "Lesson",
      haystack: [
        lesson.title,
        lesson.summary,
        ...(lesson.keyPoints ?? []),
        ...lesson.blocks.map((block) => {
          if (block.type === "text" || block.type === "note")
            return stripTags(block.html);
          if (block.type === "heading") return block.text;
          if (block.type === "code" || block.type === "syntax") return block.code;
          if (block.type === "table")
            return [...block.headers, ...block.rows.flat()].join(" ");
          return "";
        }),
      ]
        .join(" ")
        .toLowerCase(),
    })),
    ...REFERENCE.flatMap((group) =>
      group.entries.map((entry) => ({
        kind: "reference" as const,
        id: entry.id,
        href: `/reference/${group.category}/${entry.id}`,
        title: entry.name,
        subtitle: group.label,
        haystack: [
          entry.name,
          entry.signature,
          entry.summary,
          stripTags(entry.description),
          entry.example,
        ]
          .join(" ")
          .toLowerCase(),
      })),
    ),
    ...CHEATSHEETS.map((sheet) => ({
      kind: "cheatsheet" as const,
      id: sheet.moduleId,
      href: `/cheatsheet/${sheet.moduleId}`,
      title: sheet.title,
      subtitle: "Cheat sheet",
      haystack: [
        sheet.title,
        sheet.intro,
        ...sheet.sections.flatMap((section) => [
          section.heading,
          ...section.rows.flatMap((row) => [row.code, row.note]),
        ]),
      ]
        .join(" ")
        .toLowerCase(),
    })),
  ];

  return cachedSearchDocs;
}

export type SearchResult = SearchDoc & { score: number; snippet: string };

export function searchContent(query: string, limit = 24): SearchResult[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return [];
  const phrase = query.toLowerCase().trim();

  const results: SearchResult[] = [];
  for (const doc of getSearchDocs()) {
    if (!terms.every((term) => doc.haystack.includes(term))) continue;
    let score = 0;
    if (doc.title.toLowerCase().includes(phrase)) score += 40;
    if (doc.haystack.includes(phrase)) score += 15;
    for (const term of terms) {
      if (doc.title.toLowerCase().includes(term)) score += 12;
      score += Math.min(6, doc.haystack.split(term).length - 1);
    }
    if (doc.kind === "reference") score += 4;

    const at = doc.haystack.indexOf(terms[0]);
    const start = Math.max(0, at - 60);
    const snippet = `${start > 0 ? "…" : ""}${doc.haystack.slice(start, start + 160).trim()}…`;
    results.push({ ...doc, score, snippet });
  }
  return results.sort((a, b) => b.score - a.score).slice(0, limit);
}
