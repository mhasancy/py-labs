/**
 * Contracts, constants, and validation rules for the unified XP and Timer service.
 */

export const ONE_TIME_REWARDS = {
  FIRST_BOOKMARK: "first_bookmark",
  FIRST_BOOKMARKS_VISIT: "first_bookmarks_visit",
  FIRST_XP_TRACKER: "first_xp_tracker",
  FIRST_NOTE: "first_note",
  FIRST_FILE_UPLOAD: "first_file_upload",
  FIRST_PLAYGROUND: "first_playground",
  FIRST_GOAL: "first_goal",
  FIRST_REFERENCE: "first_reference",
  FIRST_PRIVACY: "first_privacy",
  FIRST_TERMS: "first_terms",
  ACTION_SECURITY_QUESTIONS: "action_security_questions",
  ACTION_GOOGLE_LOGIN: "action_google_login",
  ACTION_PHONE_VERIFIED: "action_phone_verified",
} as const;

export type OneTimeRewardKey = typeof ONE_TIME_REWARDS[keyof typeof ONE_TIME_REWARDS];

export const XP_VALUES = {
  ONE_TIME_REWARD: 5,
  WORKED_EXAMPLE: 1,
  NOTIFICATION_VIEW: 2,
  CHEAT_SHEET_TIMER: 5,
  CHEAT_SHEET_MINUTES: 5,
  DOCS_TIMER: 15,
  DOCS_MINUTES: 15,
  QUIZ_CORRECT: 2,
  QUIZ_INCORRECT: -2,
  QUIZ_PERFECT_BONUS: 10,
  ACCOUNT_ACTION: 10,
  MEANINGFUL_NAME_REWARD: 20,
  NON_MEANINGFUL_NAME_PENALTY: -20,
  DAILY_NAME_PENALTY: -5,
} as const;

export type ExerciseDifficulty = "easy" | "medium" | "hard" | "very_hard";

export const EXERCISE_BASE_XP: Record<ExerciseDifficulty, number> = {
  easy: 5,
  medium: 10,
  hard: 15,
  very_hard: 20,
};

/**
 * Evaluates whether a display name is meaningful (first and second name).
 * Requirements:
 * 1. Contains at least two non-empty name parts (first name and second/last name).
 * 2. Each part has at least 2 characters.
 * 3. Consists of valid letters, hyphens, and apostrophes (not digits, symbols, or placeholders).
 * 4. Not gibberish / placeholder text (e.g., "asdf asdf", "test user", "user 123", "aaaa bbbb").
 */
export function isMeaningfulName(name: string): boolean {
  const trimmed = name.trim();
  if (trimmed.length < 4 || trimmed.length > 50) return false;

  const parts = trimmed.split(/\s+/);
  if (parts.length < 2) return false;

  const firstName = parts[0];
  const lastName = parts.slice(1).join(" ");

  if (firstName.length < 2 || lastName.length < 2) return false;

  // Name regex: letters (including international letters), hyphens, and apostrophes
  const namePartRegex = /^[\p{L}][\p{L}'-]*[\p{L}]$/u;
  if (!namePartRegex.test(firstName)) return false;

  // Last name may have multiple parts (e.g. "Van Der Bilt")
  const lastNameParts = lastName.split(/\s+/);
  for (const part of lastNameParts) {
    if (part.length < 2 || !namePartRegex.test(part)) return false;
  }

  // Placeholder and gibberish checks
  const lower = trimmed.toLowerCase();
  const placeholderWords = new Set([
    "asdf", "test", "user", "admin", "null", "undefined",
    "anonymous", "learner", "student", "root",
    "qwerty", "placeholder", "unknown", "first", "last", "sample",
  ]);

  for (const part of parts) {
    if (placeholderWords.has(part.toLowerCase())) {
      return false;
    }
  }

  const exactPlaceholders = ["john doe", "jane doe", "first last", "foo bar"];
  if (exactPlaceholders.includes(lower)) {
    return false;
  }

  // Repeated character check (e.g. "aaaaa", "bbbbb")
  if (/^(.)\1+$/i.test(firstName) || /^(.)\1+$/i.test(lastName)) {
    return false;
  }

  return true;
}

export type ExerciseSubmissionResult = {
  exerciseId: string;
  status: "solved" | "solution_revealed" | "unsolved";
  xpAwarded: number;
  availableXp: number;
  hintsUsed: number;
  alreadySolved: boolean;
};

export type QuizAwardResult = {
  score: number;
  total: number;
  xpEarned: number;
  isPerfect: boolean;
};

/**
 * Calculates the XP penalty per hint based on proportional scaling:
 * Math.max(1, Math.round(startingXp * 0.10)) (10% of starting XP, minimum 1 XP).
 */
export function calculateHintPenalty(startingXp: number): number {
  return Math.max(1, Math.round(startingXp * 0.1));
}

/**
 * Calculates available XP for an exercise based on hints used and solution revelation.
 * Floor at 0.
 */
export function calculateExerciseAvailableXp(
  startingXp: number,
  hintsUsed: number,
  solutionRevealed = false,
): number {
  if (solutionRevealed) return 0;
  const penaltyPerHint = calculateHintPenalty(startingXp);
  return Math.max(0, startingXp - hintsUsed * penaltyPerHint);
}
