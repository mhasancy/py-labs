/**
 * Achievement definitions.
 *
 * Each badge is a pure predicate over a snapshot of the learner's counters, so
 * awarding is idempotent: the checker can run after any write, re-evaluate
 * everything, and insert only what is missing. No badge has its own bespoke
 * event plumbing, which is what keeps this list cheap to extend.
 */
import { STATS } from "@/content/stats";

export type AchievementStats = {
  lessonsCompleted: number;
  exercisesPassed: number;
  quizzesTaken: number;
  perfectQuizzes: number;
  modulesCompleted: number;
  finalExamPassed: boolean;
  /** Best final-exam score as a percentage, for the binary badge's display. */
  finalExamScore?: number;
  streak: number;
  xp: number;
  reviewsCleared: number;
  notesWritten: number;
  playgroundRuns: number;
};

/**
 * The best course-final ratio among the learner's quiz bests (keys
 * `final:<courseId>`; placement exams are not finals), or 0 with none.
 */
export function bestFinalRatio(quizzes: Record<string, { best: number; total: number }>): number {
  let best = 0;
  for (const [key, quiz] of Object.entries(quizzes)) {
    if (!key.startsWith("final:") || key.endsWith(":placement") || quiz.total <= 0) continue;
    best = Math.max(best, quiz.best / quiz.total);
  }
  return best;
}

export type Achievement = {
  code: string;
  title: string;
  body: string;
  /** lucide-react icon name, resolved in the badge component. */
  icon: string;
  earned: (stats: AchievementStats) => boolean;
  /** Progress toward the badge, for the "not yet" state. */
  progress?: (stats: AchievementStats) => { value: number; target: number };
  /** The single counter and target of a count badge, so a write can tell when it can cross one. */
  counter?: { key: keyof AchievementStats; target: number };
  /** The stats a badge without a counter reads. A badge with neither is checked against every stat. */
  reads?: (keyof AchievementStats)[];
};

const count = (
  key: keyof AchievementStats,
  target: number,
): Pick<Achievement, "earned" | "progress" | "counter"> => ({
  earned: (stats) => Number(stats[key]) >= target,
  progress: (stats) => ({ value: Number(stats[key]), target }),
  counter: { key, target },
});

export const ACHIEVEMENTS: Achievement[] = [
  {
    code: "first-lesson",
    title: "First light",
    body: "Finish your first lesson.",
    icon: "Sunrise",
    ...count("lessonsCompleted", 1),
  },
  {
    code: "first-exercise",
    title: "It runs",
    body: "Complete your first self-reported coding practice.",
    icon: "Play",
    ...count("exercisesPassed", 1),
  },
  {
    code: "ten-lessons",
    title: "Getting fluent",
    body: "Finish ten lessons.",
    icon: "BookOpen",
    ...count("lessonsCompleted", 10),
  },
  {
    code: "all-lessons",
    title: "Course complete",
    body: "Finish every lesson in the course.",
    icon: "GraduationCap",
    ...count("lessonsCompleted", STATS.lessons),
  },
  {
    code: "ten-exercises",
    title: "Hands on",
    body: "Complete ten self-reported coding practice exercises.",
    icon: "Terminal",
    ...count("exercisesPassed", 10),
  },
  {
    code: "all-exercises",
    title: "Every exercise",
    body: `Complete all ${STATS.exercises} self-reported coding practice exercises.`,
    icon: "Wrench",
    ...count("exercisesPassed", STATS.exercises),
  },
  {
    code: "first-quiz",
    title: "Quizzed",
    body: "Complete your first quiz.",
    icon: "ListChecks",
    ...count("quizzesTaken", 1),
  },
  {
    code: "perfect-quiz",
    title: "Flawless",
    body: "Score full marks on a quiz.",
    icon: "Target",
    ...count("perfectQuizzes", 1),
  },
  {
    code: "five-perfect",
    title: "Five for five",
    body: "Score full marks on five quizzes.",
    icon: "Crosshair",
    ...count("perfectQuizzes", 5),
  },
  {
    code: "module-done",
    title: "Module cleared",
    body: "Complete every lesson in a module.",
    icon: "PackageCheck",
    ...count("modulesCompleted", 1),
  },
  {
    code: "all-modules",
    title: "Six modules",
    body: "Complete six modules.",
    icon: "Layers",
    ...count("modulesCompleted", 6),
  },
  {
    code: "final-exam",
    title: "Certified",
    body: "Score at least 80% on a server-scored final exam.",
    icon: "Award",
    earned: (stats) => stats.finalExamPassed,
    reads: ["finalExamPassed"],
  },
  {
    code: "streak-3",
    title: "Three in a row",
    body: "Practise three days running.",
    icon: "Flame",
    ...count("streak", 3),
  },
  {
    code: "streak-7",
    title: "A full week",
    body: "Practise seven days running.",
    icon: "CalendarCheck",
    ...count("streak", 7),
  },
  {
    code: "streak-30",
    title: "Thirty days",
    body: "Practise thirty days running.",
    icon: "Trophy",
    ...count("streak", 30),
  },
  {
    code: "reviews-25",
    title: "Second pass",
    body: "Clear twenty-five review cards.",
    icon: "RefreshCw",
    ...count("reviewsCleared", 25),
  },
  {
    code: "notes-5",
    title: "In your own words",
    body: "Write notes on five lessons.",
    icon: "NotebookPen",
    ...count("notesWritten", 5),
  },
  {
    code: "xp-500",
    title: "Five hundred",
    body: "Earn 500 XP.",
    icon: "Zap",
    ...count("xp", 500),
  },
  {
    code: "xp-2000",
    title: "Two thousand",
    body: "Earn 2,000 XP.",
    icon: "Rocket",
    ...count("xp", 2000),
  },
];

/**
 * Badges nobody can earn any more. Learners who hold one keep it and still see
 * it; no sync awards it and nobody else is shown it. Tinkerer retired on
 * 2026-12-09 when Playground Runs stopped being logged (owner decision: the
 * per-Run request was the one Workers Free cut off most).
 */
export const RETIRED_ACHIEVEMENTS: Achievement[] = [
  {
    code: "playground-10",
    title: "Tinkerer",
    body: "Run ten programs in the playground.",
    icon: "FlaskConical",
    ...count("playgroundRuns", 10),
  },
];

/**
 * The targets of every count badge on one counter. A write that only moves
 * this counter can earn a badge only when the new value equals one of them,
 * so it can skip the full badge sync at every other value. A missed sync is
 * repaired by the next sync from any other progress write.
 */
export function badgeTargets(key: keyof AchievementStats): number[] {
  return ACHIEVEMENTS.flatMap((achievement) => (achievement.counter?.key === key ? [achievement.counter.target] : []));
}

export const ACHIEVEMENT_STATS: readonly (keyof AchievementStats)[] = [
  "lessonsCompleted", "exercisesPassed", "quizzesTaken", "perfectQuizzes", "modulesCompleted", "finalExamPassed",
  "streak", "xp", "reviewsCleared", "notesWritten",
];

/** The stats one badge's predicate reads. */
export function badgeReads(achievement: Achievement): readonly (keyof AchievementStats)[] {
  if (achievement.counter) return [achievement.counter.key];
  return achievement.reads ?? ACHIEVEMENT_STATS;
}

export const ACHIEVEMENT_BY_CODE = new Map(
  [...ACHIEVEMENTS, ...RETIRED_ACHIEVEMENTS].map((entry) => [entry.code, entry] as const),
);
