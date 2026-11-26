/**
 * The XP table (XP_SEASONS_PLAN.md section 3), shared by the server award
 * paths and the pages that explain them. Client-safe: no server imports.
 *
 * XP rewards verified learning only: server-graded quizzes and exams, plus
 * lesson completion as a small once-only step. There are no penalties, and
 * practice (Lab tasks, exercises), streaks, achievements, notifications,
 * names and account actions earn 0 XP.
 */
import type { AssessmentScope } from "@/lib/assessment-contract";

export const XP_RULES = {
  /** Once per lesson. */
  lessonComplete: 5,
  /** Lesson quiz: per correct answer of the learner's best score; retakes pay only the improvement. */
  quizPerCorrect: 2,
  /** Once per lesson, for a perfect lesson quiz. */
  quizPerfectBonus: 6,
  /** Once per module, for a module exam passed at 80% or more. */
  moduleExamPass: 40,
  /** Once per module, for a perfect module exam. */
  moduleExamPerfectBonus: 20,
  /** Once per course, for a course final passed at 80% or more. */
  courseFinalPass: 150,
} as const;

/** Same bar as certificates and lesson-quiz completion: 80%, in integer arithmetic. */
export const passesAt80 = (score: number, total: number) => total > 0 && score * 5 >= total * 4;

export const XP_AWARD_SOURCES = [
  "lesson",
  "quiz",
  "quiz_perfect",
  "module_exam",
  "module_exam_perfect",
  "course_final",
] as const;
export type XpAwardSource = (typeof XP_AWARD_SOURCES)[number];

/**
 * One award an assessment result asks for. The ledger pays `min(earned, cap)`
 * minus what the learner is already credited for this source and target, so a
 * once-only award is `earned = cap`. `bonus` awards use the attempt's bonus key.
 */
export type AssessmentAward = { source: Exclude<XpAwardSource, "lesson">; earned: number; cap: number; bonus: boolean };

/** Awards a verified result can earn, before subtracting earlier credit. A placement exam earns none. */
export function assessmentAwards(scope: AssessmentScope, score: number, total: number, placement = false): AssessmentAward[] {
  if (!Number.isSafeInteger(score) || !Number.isSafeInteger(total) || total <= 0 || score < 0 || score > total) return [];
  const perfect = score === total;
  if (scope === "lesson") {
    const awards: AssessmentAward[] = [
      { source: "quiz", earned: XP_RULES.quizPerCorrect * score, cap: XP_RULES.quizPerCorrect * total, bonus: false },
    ];
    if (perfect) awards.push({ source: "quiz_perfect", earned: XP_RULES.quizPerfectBonus, cap: XP_RULES.quizPerfectBonus, bonus: true });
    return awards.filter((award) => award.earned > 0);
  }
  if (scope === "module") {
    if (!passesAt80(score, total)) return [];
    const awards: AssessmentAward[] = [
      { source: "module_exam", earned: XP_RULES.moduleExamPass, cap: XP_RULES.moduleExamPass, bonus: false },
    ];
    if (perfect) awards.push({ source: "module_exam_perfect", earned: XP_RULES.moduleExamPerfectBonus, cap: XP_RULES.moduleExamPerfectBonus, bonus: true });
    return awards;
  }
  if (placement || !passesAt80(score, total)) return [];
  return [{ source: "course_final", earned: XP_RULES.courseFinalPass, cap: XP_RULES.courseFinalPass, bonus: false }];
}

/** One line on the quiz start card: what this assessment can earn. */
export function assessmentXpRule(scope: AssessmentScope, placement = false): string {
  if (scope === "lesson") {
    return `${XP_RULES.quizPerCorrect} XP per correct answer of your best score, plus ${XP_RULES.quizPerfectBonus} XP once for a perfect score. A retake earns only the improvement over your previous best.`;
  }
  if (scope === "module") {
    return `Pass with 80% or more for ${XP_RULES.moduleExamPass} XP, plus ${XP_RULES.moduleExamPerfectBonus} XP for a perfect score. Each is paid once per module.`;
  }
  if (placement) return "A placement exam earns no XP; passing it unlocks the next course.";
  return `Pass with 80% or more for ${XP_RULES.courseFinalPass} XP, once per course, and your certificate.`;
}

/** Rows for the pages that explain XP, in the plan's order. */
export const XP_TABLE: readonly { action: string; xp: string; rule: string }[] = [
  { action: "Complete a lesson", xp: `${XP_RULES.lessonComplete}`, rule: "Once per lesson." },
  { action: "Lesson quiz", xp: `${XP_RULES.quizPerCorrect} per correct answer`, rule: "Counts your best score. A retake pays only the improvement over your previous best." },
  { action: "Perfect lesson quiz", xp: `+${XP_RULES.quizPerfectBonus}`, rule: "Once per lesson." },
  { action: "Module exam pass (80% or more)", xp: `${XP_RULES.moduleExamPass}`, rule: "Once per module." },
  { action: "Perfect module exam", xp: `+${XP_RULES.moduleExamPerfectBonus}`, rule: "Once per module." },
  { action: "Course final pass (80% or more)", xp: `${XP_RULES.courseFinalPass}`, rule: "Once per course; your certificate is issued." },
  { action: "Placement exam", xp: "0", rule: "Unlocks the next course only." },
  { action: "Lab tasks and coding practice", xp: "0", rule: "Counts toward Lab progress, badges and streaks." },
  { action: "Daily streaks and achievements", xp: "0", rule: "Shown as streaks and badges." },
];
