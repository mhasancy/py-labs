import bundle from "./bundle.json";
import { LESSON_LOADERS } from "./lesson-loaders";
import { lessonHref } from "../lib/lesson-url";
import { LAB_TASK_KINDS, QUIZ_KINDS } from "./kinds";
export { LAB_TASK_KINDS, QUIZ_KINDS, isChoiceQuestion } from "./kinds";

/* ----------------------------------------------------------------- types */

export type QuizKind = (typeof QUIZ_KINDS)[number];

type QuizBase = {
  id: string;
  q: string;
  explain: string;
  difficulty: "easy" | "medium" | "hard";
};

/** Single answer from a list of options (true-false is two options). */
export type ChoiceQuestion = QuizBase & {
  options: string[];
  answer: number;
  kind: "concept" | "predict-output" | "spot-the-bug" | "syntax" | "true-false";
};
/** Choose every option that applies; graded as an exact set. */
export type MultiSelectQuestion = QuizBase & { kind: "multi-select"; options: string[]; answers: number[] };
/** `code` holds one ___ gap. Typed text is trimmed and must equal an `accept` entry exactly. */
export type FillBlankQuestion = QuizBase & { kind: "fill-blank"; code: string; accept: string[]; expectedOutput: string };
/** Parsons problem: `lines` are in working order (indentation kept); the learner sees them shuffled. */
export type OrderLinesQuestion = QuizBase & { kind: "order-lines"; lines: string[]; expectedOutput: string };
/** Pair each snippet with the output it prints; `pairs` are the true pairs. */
export type MatchOutputQuestion = QuizBase & { kind: "match-output"; pairs: { snippet: string; output: string }[] };

export type QuizQuestion = ChoiceQuestion | MultiSelectQuestion | FillBlankQuestion | OrderLinesQuestion | MatchOutputQuestion;

export type Exercise = {
  prompt: string;
  starter: string;
  solution: string;
  expectedOutput?: string;
  hints: string[];
  tests?: string;
};

export type LabTaskKind = (typeof LAB_TASK_KINDS)[number];

/**
 * One Lab task on a lesson (content/lessons/<id>.json `labTasks`). Same shape
 * as the graded exercise plus an id unique within the lesson, a kind and a
 * title. Progress id: `lab:<lessonId>:<taskId>` (see labTaskProgressId).
 */
export type LabTask = Exercise & {
  id: string;
  kind: LabTaskKind;
  title: string;
  /** refactor: source substrings the solution must contain / must not contain. Server-side only. */
  requires?: string[];
  forbids?: string[];
  /** trace: variable table checked cell by cell against the real trace. Rows are server-side only. */
  trace?: { columns: string[]; rows: string[][] };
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
  /** `lesson-secrets.json` path of the model solution; revealed only to signed-in learners. */
  solutionPath?: string;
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
  common_mistakes?: string[];
  /** Number of hints behind `hintsPath` (a string hint counts as one). */
  hintCount?: number;
  /** `lesson-secrets.json` paths; values are revealed only to signed-in learners. */
  hintsPath?: string;
  solutionPath?: string;
  expectedOutputPath?: string;
};

/** Booster question without its key; answer and explanation are revealed by path. */
export type EnrichedQuizQuestion = {
  id: string;
  q: string;
  options: string[];
  difficulty?: string;
  kind?: string;
  answerPath: string;
  explainPath: string;
};

/** A build-time sanitized HTML section rendered from extra authored lesson fields. */
export type EnrichedDeepDive = { id: string; title: string; html: string };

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
  deep_dive?: EnrichedDeepDive[];
};

/**
 * List-level lesson data, always in memory. The heavy body (text, quiz, exercise,
 * enriched pack) is loaded per lesson with loadLesson() so a cold start does not
 * parse the whole course.
 */
export type LessonMeta = {
  id: string;
  title: string;
  summary: string;
  minutes: number;
  hasExercise: boolean;
  /** Distinct question kinds of the lesson quiz bank. */
  quizKinds: QuizKind[];
  /** Task kinds of the lesson Lab, in order; empty when the lesson has no Lab tasks. */
  labKinds: LabTaskKind[];
  quizCount: number;
  /** SHA-256 of JSON.stringify(quiz); lets review code match stored rows without loading the body. */
  quizRevision: string;
};

/** Per-lesson header and end-of-lesson data, authored in content/lesson-extras.json. */
export type LessonExtras = {
  /** Short "what you will learn" titles shown in the lesson header. */
  learn?: string[];
  /** Web searches to explore after the lesson. */
  explore?: { query: string; desc: string }[];
  /** Official documentation pages for the lesson's topic. */
  docs?: { label: string; url: string }[];
};

export type LessonBody = {
  quiz: QuizQuestion[];
  exercise?: Exercise;
  labTasks?: LabTask[];
  practice?: PracticeSet;
  enriched?: EnrichedContent;
  extras?: LessonExtras;
};

export type Lesson = LessonMeta & LessonBody;

/** A course from content/courses.json. Ids are permanent once a certificate is issued. */
export type Course = {
  id: string;
  name: string;
  badge: string;
  /** One-line description for course cards. */
  blurb: string;
  prerequisite: string | null;
  /** Unreleased courses serve no assessments and issue no certificates. */
  released: boolean;
  /** The original single course; its final keeps the historical target id "all". */
  legacy: boolean;
};

export type Module = {
  id: string;
  /** Id of the owning course in content/courses.json. */
  course: string;
  title: string;
  blurb: string;
  lessons: LessonMeta[];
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
  /** Lesson Lab tasks (content/lessons/<id>.json labTasks). */
  labTasks: number;
  exercises: number;
  minutes: number;
  referenceEntries: number;
  cheatsheetRows: number;
};

type Bundle = {
  courses: Course[];
  modules: Module[];
  cheatsheets: CheatSheet[];
  reference: ReferenceGroup[];
  stats: CourseStats;
};

const data = bundle as unknown as Bundle;

export const COURSES: Course[] = data.courses;
export const MODULES: Module[] = data.modules;
export const CHEATSHEETS: CheatSheet[] = data.cheatsheets;
export const REFERENCE: ReferenceGroup[] = data.reference;
export const STATS: CourseStats = data.stats;

/* --------------------------------------------------------------- indexes */

export const LESSONS: LessonMeta[] = MODULES.flatMap(
  (courseModule) => courseModule.lessons,
);

const lessonById = new Map(LESSONS.map((lesson) => [lesson.id, lesson]));
const lessonIndexMap = new Map(LESSONS.map((lesson, idx) => [lesson.id, idx]));
const moduleById = new Map(MODULES.map((courseModule) => [courseModule.id, courseModule]));
const moduleOfLesson = new Map<string, Module>();
for (const courseModule of MODULES) {
  for (const lesson of courseModule.lessons) {
    moduleOfLesson.set(lesson.id, courseModule);
  }
}

const courseById = new Map(COURSES.map((course) => [course.id, course]));
export const getCourse = (id: string): Course | undefined => courseById.get(id);
/** The build validates exactly one legacy course. */
export const LEGACY_COURSE: Course = COURSES.find((course) => course.legacy)!;
export const courseModules = (courseId: string): Module[] =>
  MODULES.filter((courseModule) => courseModule.course === courseId);

let referenceById: Map<string, { entry: ReferenceEntry; group: ReferenceGroup }> | undefined;
function getReferenceByIdMap(): Map<string, { entry: ReferenceEntry; group: ReferenceGroup }> {
  if (!referenceById) {
    const map = new Map<string, { entry: ReferenceEntry; group: ReferenceGroup }>();
    for (const group of REFERENCE) {
      for (const entry of group.entries) {
        map.set(entry.id, { entry, group });
      }
    }
    referenceById = map;
  }
  return referenceById;
}

let referenceGroupByCategory: Map<string, ReferenceGroup> | undefined;
function getReferenceGroupMap(): Map<string, ReferenceGroup> {
  if (!referenceGroupByCategory) {
    referenceGroupByCategory = new Map(REFERENCE.map((group) => [group.category, group]));
  }
  return referenceGroupByCategory;
}

let cheatSheetByModuleId: Map<string, CheatSheet> | undefined;
function getCheatSheetMap(): Map<string, CheatSheet> {
  if (!cheatSheetByModuleId) {
    cheatSheetByModuleId = new Map(CHEATSHEETS.map((sheet) => [sheet.moduleId, sheet]));
  }
  return cheatSheetByModuleId;
}

/** Light lesson record (no body). Use loadLesson() when the quiz, exercise or content is needed. */
export const getLesson = (id: string) => lessonById.get(id);

const lessonBodies = new Map<string, Promise<LessonBody>>();
/** Full lesson, loading its body chunk on first use. Undefined for an unknown id. */
export async function loadLesson(id: string): Promise<Lesson | undefined> {
  const meta = lessonById.get(id);
  const loader = meta && LESSON_LOADERS[id];
  if (!meta || !loader) return undefined;
  let body = lessonBodies.get(id);
  if (!body) {
    body = loader();
    lessonBodies.set(id, body);
    // A failed chunk load must stay retryable.
    body.catch(() => lessonBodies.delete(id));
  }
  return { ...meta, ...(await body) };
}
export const getModule = (id: string) => moduleById.get(id);
export const moduleForLesson = (id: string) => moduleOfLesson.get(id);
export const getCheatSheet = (moduleId: string) => getCheatSheetMap().get(moduleId);
export const getReferenceEntry = (id: string) => getReferenceByIdMap().get(id);
export const getReferenceGroup = (category: string) => getReferenceGroupMap().get(category);

export const lessonPosition = (id: string) => lessonIndexMap.get(id) ?? -1;
export const nextLesson = (id: string) => {
  const pos = lessonPosition(id);
  return pos >= 0 ? LESSONS[pos + 1] : undefined;
};
export const previousLesson = (id: string) => {
  const pos = lessonPosition(id);
  return pos > 0 ? LESSONS[pos - 1] : undefined;
};

/**
 * Module labs share the exercise-attempt table with lesson exercises. Prefixing
 * their ids keeps one stable progress key wherever a lab is rendered: its
 * module page, the Practice area, or a future deep link.
 */
export const practiceLabProgressId = (labId: string) => `practice:${labId}`;

/** Progress id of one lesson Lab task. Lesson and task ids never contain ":". */
export const labTaskProgressId = (lessonId: string, taskId: string) => `lab:${lessonId}:${taskId}`;

/** Every saved exercise id in one module, used by practice progress cards. */
export function exerciseIdsForModule(courseModule: Module): string[] {
  return [
    ...courseModule.lessons
      .filter((lesson) => lesson.hasExercise)
      .map((lesson) => lesson.id),
    ...(courseModule.practice?.labs ?? []).map((lab) =>
      practiceLabProgressId(lab.id),
    ),
  ];
}

let exerciseProgressIds: Set<string> | undefined;
export const isExerciseProgressId = (id: string) => {
  exerciseProgressIds ??= new Set(MODULES.flatMap(exerciseIdsForModule));
  return exerciseProgressIds.has(id);
};

/** All quiz questions for a module, used by module exams. */
export const moduleQuestions = async (moduleId: string): Promise<QuizQuestion[]> => {
  const courseModule = getModule(moduleId);
  if (!courseModule) return [];
  const lessons = await Promise.all(courseModule.lessons.map((lesson) => loadLesson(lesson.id)));
  return lessons.flatMap((lesson) => lesson?.quiz ?? []);
};

/** Every quiz question in the course (loads all lesson bodies; exam/finalization paths only). */
export const allQuestions = async (): Promise<QuizQuestion[]> => {
  const lessons = await Promise.all(LESSONS.map((lesson) => loadLesson(lesson.id)));
  return lessons.flatMap((lesson) => lesson?.quiz ?? []);
};
/** Every quiz question in one course's modules (final and placement exams). */
export const courseQuestions = async (courseId: string): Promise<QuizQuestion[]> => {
  const lessons = await Promise.all(courseModules(courseId).flatMap((courseModule) => courseModule.lessons).map((lesson) => loadLesson(lesson.id)));
  return lessons.flatMap((lesson) => lesson?.quiz ?? []);
};

/**
 * One quiz question by id. Question ids start with their lesson id, so only
 * lessons whose id prefixes it are loaded (longest first) instead of the whole bank.
 */
export async function findQuestion(questionId: string): Promise<QuizQuestion | undefined> {
  const candidates = LESSONS.filter((lesson) => questionId.startsWith(lesson.id)).sort((a, b) => b.id.length - a.id.length);
  for (const candidate of candidates) {
    const question = (await loadLesson(candidate.id))?.quiz.find((q) => q.id === questionId);
    if (question) return question;
  }
  return undefined;
}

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

let cachedSearchDocs: Promise<SearchDoc[]> | undefined;

/** Lesson text comes from a prebuilt index loaded only when someone searches. */
function getSearchDocs(): Promise<SearchDoc[]> {
  cachedSearchDocs ??= (async () => {
    const lessonDocs = (await import("./search-lessons.json")).default as unknown as Array<{
      id: string; title: string; subtitle: string; haystack: string;
    }>;
    return [
      ...lessonDocs.map((lesson) => ({
        kind: "lesson" as const,
        id: lesson.id,
        href: lessonHref(lesson.id),
        title: lesson.title,
        subtitle: lesson.subtitle,
        haystack: lesson.haystack,
      })),
      ...REFERENCE.flatMap((group) =>
        group.entries.map((entry) => ({
          kind: "reference" as const,
          id: entry.id,
          href: `/reference/${group.category}/${entry.id}`,
          title: entry.name,
          subtitle: group.label,
          haystack: [entry.name, entry.signature, entry.summary, stripTags(entry.description), entry.example]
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
          ...sheet.sections.flatMap((section) => [section.heading, ...section.rows.flatMap((row) => [row.code, row.note])]),
        ]
          .join(" ")
          .toLowerCase(),
      })),
    ];
  })();
  cachedSearchDocs.catch(() => { cachedSearchDocs = undefined; });
  return cachedSearchDocs;
}

export type SearchResult = SearchDoc & { score: number; snippet: string };

export async function searchContent(query: string, limit = 24): Promise<SearchResult[]> {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return [];
  const phrase = query.toLowerCase().trim();

  const results: SearchResult[] = [];
  for (const doc of await getSearchDocs()) {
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
