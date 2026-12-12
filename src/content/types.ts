/**
 * Shapes of the generated curriculum (see script/content/build.mjs). Import
 * them from "@/content"; this file only keeps the runtime module short.
 */
import type { LabTaskKind } from "../lib/lab-tasks";
import type { QuizKind, QuizQuestion } from "../lib/quiz-kinds";

export type { LabTaskKind };

/* ---------------------------------------------------------------- course */

/** A course from content/courses.json. Ids are permanent once a certificate is issued. */
export type Course = {
  id: string;
  name: string;
  badge: string;
  prerequisite: string | null;
  /** Unreleased courses serve no assessments and issue no certificates. */
  released: boolean;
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

export type CourseStats = {
  modules: number;
  lessons: number;
  questions: number;
  lessonExercises: number;
  practiceLabs: number;
  exercises: number;
  /** Lesson Lab tasks across every lesson; not part of `exercises`, which the exam gates count. */
  labTasks: number;
  minutes: number;
  referenceEntries: number;
  cheatsheetRows: number;
};

/* ---------------------------------------------------------------- lesson */

/**
 * List-level lesson data, always in memory. The heavy body (quiz, exercise,
 * renderer data) loads per lesson through loadLesson(), so a cold start does
 * not parse the whole course.
 */
export type LessonMeta = {
  id: string;
  title: string;
  summary: string;
  minutes: number;
  hasExercise: boolean;
  /** Id and kind of each Lab task in order; absent when the lesson has no Lab tasks. Hub counts read this, not the body. */
  labIndex?: { id: string; kind: LabTaskKind }[];
  quizCount: number;
  /** Questions per kind in the lesson quiz, in QUIZ_KINDS order; the quiz hub filter reads this, not the body. */
  quizKinds: Partial<Record<QuizKind, number>>;
  /** SHA-256 of JSON.stringify(quiz); lets review code match stored rows without loading the body. */
  quizRevision: string;
};

export type LessonBody = {
  quiz: QuizQuestion[];
  exercise?: Exercise;
  /** Server-only Lab tasks; clients get `clientLabTask` projections. */
  labTasks?: LabTask[];
  practice?: PracticeSet;
  enriched?: EnrichedContent;
  extras?: LessonExtras;
};

export type Lesson = LessonMeta & LessonBody;

/** Scored quiz questions, one shape per kind; defined with their rules in src/lib/quiz-kinds.ts. */
export type {
  ChoiceQuestion,
  FillBlankQuestion,
  MatchOutputQuestion,
  MultiSelectQuestion,
  OrderLinesQuestion,
  QuizKind,
  QuizQuestion,
  TrueFalseQuestion,
} from "../lib/quiz-kinds";

/** The lesson's coding exercise. Server-only: the client gets a projection without solution or hints. */
export type Exercise = {
  prompt: string;
  starter: string;
  solution: string;
  expectedOutput?: string;
  hints: string[];
  tests?: string;
};

/**
 * One task in a lesson's Lab (content/lessons/<id>.json `labTasks`). Server-only.
 * For `predict` and `trace` the program is `starter` and `solution` equals it;
 * `trace` has no expected output and is checked through its table instead.
 */
export type LabTask = Exercise & {
  id: string;
  kind: LabTaskKind;
  title: string;
  /** Refactor only: the rule in words, shown to the learner. */
  rule?: string;
  /** Refactor only: patterns the source must and must not match (see refactorRuleMet). */
  requires?: string[];
  forbids?: string[];
  /** Trace only: tracked variables and the expected table, one row per change. */
  trace?: { columns: string[]; rows: string[][] };
};

/** A worked example from a real-life situation: scenario, runnable code, output and reasoning. */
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

/** Per-lesson header and end-of-lesson data, authored in content/lesson-extras.json. */
export type LessonExtras = {
  /** Short "what you will learn" titles shown in the lesson header. */
  learn?: string[];
  /** Web searches to explore after the lesson. */
  explore?: { query: string; desc: string }[];
  /** Official documentation pages for the lesson's topic. */
  docs?: { label: string; url: string }[];
};

/* ---------------------------------------------------------- module labs */

/**
 * A module-level coding exercise. Same shape as the lesson exercise, so it runs
 * through the identical editor and checks, plus an id and display title.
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

/* ------------------------------------------------- lesson renderer data */

export type EnrichedWorkedExample = {
  title: string;
  difficulty?: string;
  problem: string;
  code: string;
  output?: string;
  explanation?: string;
  /** The owner offers Step through on this example's code (WI-20). */
  stepThrough?: true;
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

/** One piece of an anatomy line; a part without `label` is plain text (spaces). */
export type CodeAnatomyPart = { text: string; kind?: string; label?: string; note?: string };

/** One step of a code tour: the 1-based line that runs, what it does, what it prints, the names after it. */
export type CodeTourStep = { line: number; note: string; output?: string; vars?: Record<string, string> };

/**
 * Hands-on lesson activities (`enriched_content.activities`, optional,
 * authored). Each renders as its own lesson section, before the reading notes.
 * Nothing here is scored or saved; answers shown are public practice, never a
 * scored quiz key. Shapes are checked by `script/content/activities.mjs`.
 */
type ActivityBase = { id: string; nav: string; title: string; intro?: string };

export type ActivityCard = { title: string; body: string; icon?: string; tag?: string };
/**
 * `more` adds a second, compact row of tiles under its own heading and an
 * optional lead line; a tile's `tag` shows under its text, such as the tools it names.
 */
export type CardsActivity = ActivityBase & {
  type: "cards";
  cards: ActivityCard[];
  more?: { title: string; intro?: string; cards: ActivityCard[] };
};

export type AnatomyActivity = ActivityBase & { type: "anatomy"; code: string; output?: string; parts: CodeAnatomyPart[] };

export type PlaygroundPreset = {
  label: string;
  icon?: string;
  about: string;
  code: string;
  task: string;
  tip?: string;
  /** "Fix the bug" only: what the fixed program prints. A Run that prints it shows the success line. */
  expect?: string;
  /** "Fix the bug" only: the fixed program. Server-only: the public lesson copy drops it. */
  fixed?: string;
};
export type PlaygroundActivity = ActivityBase & { type: "playground"; tip?: string; presets: PlaygroundPreset[] };

/** Grid squares are `[column, row]` from the top left; the robot starts at [0, 0] facing right. */
export type RobotLevel = { title: string; goal: [number, number]; walls?: [number, number][]; hint: string };
export type RobotActivity = ActivityBase & { type: "robot"; size?: number; maxSteps?: number; levels: RobotLevel[] };

export type TourActivity = ActivityBase & { type: "tour"; code: string; steps: CodeTourStep[] };

/** `move` picks the loop body: a line then a right turn, a circle then a left turn, or a whole square then a right turn. */
export type TurtleShape = { label: string; move: "forward" | "circle" | "square"; repeat: number; size: number; turn: number };
export type TurtleChallenge = { text: string; move: TurtleShape["move"]; repeat: number; turn: number };
export type TurtleActivity = ActivityBase & { type: "turtle"; shapes: TurtleShape[]; challenges?: TurtleChallenge[] };

export type CompareTab = { name: string; badge: string; code: string; note: string };
export type CompareActivity = ActivityBase & { type: "compare"; python: string; pythonNote: string; tabs: CompareTab[] };

export type GuessQuestion = { q: string; code?: string; options: string[]; answer: number; explain: string };
export type GuessActivity = ActivityBase & { type: "guess"; questions: GuessQuestion[] };

export type MythActivity = ActivityBase & { type: "myths"; myths: { myth: string; truth: string }[] };

/**
 * A small diagram drawn from data (WI-6). Boxes sit on a grid of at most 3
 * columns and 8 rows; arrows join two boxes; steps light up a few boxes and
 * arrows (an arrow is named "from>to") with a note. `alt` is the text
 * alternative, read by screen readers and shown under "Read as text".
 */
export type DiagramBox = { id: string; label: string; col: number; row: number; shape?: "box" | "decision" | "pill" | "value"; code?: boolean };
/** `side` routes an arrow round the outside of the boxes, for a loop back or a jump past a box. */
export type DiagramArrow = { from: string; to: string; label?: string; side?: "left" | "right" };
export type DiagramStep = { note: string; focus: string[] };
export type DiagramActivity = ActivityBase & { type: "diagram"; alt: string; boxes: DiagramBox[]; arrows: DiagramArrow[]; steps: DiagramStep[] };

export type LessonActivity =
  | CardsActivity
  | AnatomyActivity
  | PlaygroundActivity
  | RobotActivity
  | TourActivity
  | TurtleActivity
  | CompareActivity
  | GuessActivity
  | MythActivity
  | DiagramActivity;

/** A reference entry the lesson names, shown as a tappable term (script/content/glossary.mjs). */
export type GlossaryTerm = {
  id: string;
  name: string;
  /** The entry's one-line summary. */
  summary: string;
  href: string;
  /** True when a term button for it sits in the concept text; false entries are listed after the notes. */
  inText: boolean;
};

/**
 * Bangla notes on a lesson (WI-8). `draft` is true for a note the owner has not
 * checked; only a staging build (BANGLA_DRAFTS=true) keeps those.
 */
export type BanglaNotes = { draft: boolean; why_this_matters?: string; key_takeaways?: string[] };

export type EnrichedContent = {
  concept_html: string;
  glossary?: GlossaryTerm[];
  activities?: LessonActivity[];
  bangla?: BanglaNotes;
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

/* ------------------------------------------------- reference and sheets */

export type CheatSheet = {
  moduleId: string;
  title: string;
  intro: string;
  sections: { heading: string; rows: CheatSheetRow[] }[];
};

/** A row. A fragment shows a shape and cannot run on its own. */
export type CheatSheetRow = {
  code: string;
  note: string;
  fragment?: boolean;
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
  /** Up to six lessons whose code uses this entry, in course order (built by the content pipeline). */
  usedIn?: { lessonId: string; title: string }[];
};

export type ReferenceGroup = {
  category: string;
  label: string;
  blurb: string;
  entries: ReferenceEntry[];
};
