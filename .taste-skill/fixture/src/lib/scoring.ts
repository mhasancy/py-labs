/**
 * Scoring rules, validation contracts and shared types.
 *
 * This module is imported by server actions, server components and client
 * components alike, so it must stay free of any Node-only imports.
 */
import { z } from "zod";
import type {
  users,
  sessions,
  lessonProgress,
  exerciseAttempts,
  quizAttempts,
  activity,
} from "@/db/schema";

/**
 * XP weights. Quiz XP is awarded once per scope/target — on the learner's
 * first completed attempt: +2 per correct answer, -2 per incorrect answer
 * (net floored at zero), plus a +10 perfect bonus. Later attempts earn
 * nothing. Totals are built from the immutable quiz_attempts.xp_earned
 * receipts applied by the migration 0024 trigger, so changing a number here
 * does NOT retroactively rescore history — it only affects new awards.
 */
export const XP = {
  lessonCompleted: 10,
  exercisePassed: 25,
  quizCorrect: 2,
  quizIncorrect: 2,
  perfectQuizBonus: 10,
} as const;

/**
 * Username rules.
 *
 * The username IS the login ID, so it stays conservative and typed easily:
 * lowercase letters, digits, dots, hyphens and underscores, starting with a
 * letter, 4–15 long.
 */
export const USERNAME_MIN = 4;
export const USERNAME_MAX = 15;
export const USERNAME_PATTERN = /^[a-z][a-z0-9._-]{3,14}$/;

export const normalizeUsername = (raw: string): string =>
  raw.trim().toLowerCase();

/** Handle suggestion from a Google address; empty when nothing usable remains. */
export const usernameFromEmail = (email: string): string => {
  const base = normalizeUsername(email)
    .split("@")[0]
    .replace(/[^a-z0-9._-]/g, "");
  return base.length >= USERNAME_MIN ? base.slice(0, USERNAME_MAX) : "";
};

/** Placeholder domain for accounts that have not linked an email yet. */
export const PLACEHOLDER_EMAIL_SUFFIX = "@accounts.invalid";
export const LEGACY_PLACEHOLDER_EMAIL_SUFFIX = "@pylabs.local";

export function isPlaceholderEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const lower = email.toLowerCase();
  return (
    lower.endsWith(PLACEHOLDER_EMAIL_SUFFIX) ||
    lower.endsWith(LEGACY_PLACEHOLDER_EMAIL_SUFFIX)
  );
}

/**
 * Password policy: 8–64 characters with at least one lowercase letter, one
 * uppercase letter, one digit and one symbol. The rules live here as data so
 * the same list drives server validation AND the colour-coded checklist in the
 * sign-up form — they cannot drift apart.
 */
export type PasswordRule = { label: string; test: (pw: string) => boolean };

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 64;

export const PASSWORD_RULES: PasswordRule[] = [
  {
    label: "Between 8 and 64 characters",
    test: (pw) => pw.length >= PASSWORD_MIN && pw.length <= PASSWORD_MAX,
  },
  { label: "At least 1 lowercase letter", test: (pw) => /[a-z]/.test(pw) },
  { label: "At least 1 uppercase letter", test: (pw) => /[A-Z]/.test(pw) },
  { label: "At least 1 digit", test: (pw) => /[0-9]/.test(pw) },
  {
    label: "At least 1 symbol",
    test: (pw) => /[^A-Za-z0-9]/.test(pw),
  },
];

/** Every rule the password currently fails, in display order. */
export function passwordFailedRules(pw: string): PasswordRule[] {
  return PASSWORD_RULES.filter((rule) => !rule.test(pw));
}

const passwordMessage = (pw: string): string => {
  const failed = passwordFailedRules(pw);
  if (!failed.length) return "";
  if (
    failed.length === 1 &&
    failed[0].label === "Between 8 and 64 characters"
  ) {
    return "Passwords are 8–64 characters.";
  }
  return `Password needs: ${failed.map((rule) => rule.label.toLowerCase()).join(", ")}.`;
};

const passwordField = z
  .string()
  .superRefine((pw, ctx) => {
    const message = passwordMessage(pw);
    if (message) ctx.addIssue({ code: "custom", message });
  });

/** Sign-up: a unique username, a display name, a matched password pair. */
export const signupSchema = z
  .object({
    username: z
      .string()
      .trim()
      .toLowerCase()
      .regex(
        USERNAME_PATTERN,
        `Usernames are ${USERNAME_MIN}–${USERNAME_MAX} characters: letters, digits, dots, hyphens and underscores, starting with a letter.`,
      ),
    name: z
      .string()
      .trim()
      .min(2, "Please enter your name.")
      .max(30, "Names can be up to 30 characters."),
    password: passwordField,
    confirm: z.string(),
  })
  .refine((data) => data.password === data.confirm, {
    message: "Passwords do not match.",
    path: ["confirm"],
  });

/** Sign-in accepts either the username or a linked email address. */
export const identifierSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "Enter your username or email.").max(320);

export const loginSchema = z.object({
  identity: identifierSchema,
  password: z.string().min(1, "Enter your password.").max(1024),
});

/** Optional recovery phone number, validated loosely (see lib/recovery.ts). */
export const phoneSchema = z
  .string()
  .trim()
  .regex(/^[+0-9 ()\-.]+$/, "Enter a valid phone number.");

/** Step two of SMS recovery: the one-time code plus a matched password pair. */
export const otpResetSchema = z
  .object({
    code: z.string().trim().regex(/^\d{6}$/, "Enter the six-digit code."),
    next: passwordField,
    confirm: z.string(),
  })
  .refine((data) => data.next === data.confirm, {
    message: "Passwords do not match.",
    path: ["confirm"],
  });

/** Administrator approval unlocks a matched replacement-password pair. */
export const approvedAdminResetSchema = z
  .object({
    next: passwordField,
    confirm: z.string(),
  })
  .refine((data) => data.next === data.confirm, {
    message: "Passwords do not match.",
    path: ["confirm"],
  });

/** Two question answers plus a matched replacement password. */
export const securityResetSchema = z
  .object({
    question1: z.string().min(1),
    answer1: z.string().trim().min(2).max(80),
    question2: z.string().min(1),
    answer2: z.string().trim().min(2).max(80),
    next: passwordField,
    confirm: z.string(),
  })
  .refine((data) => data.question1 !== data.question2, {
    message: "Choose two different security questions.",
    path: ["question2"],
  })
  .refine((data) => data.next === data.confirm, {
    message: "Passwords do not match.",
    path: ["confirm"],
  });

/** Change password: verify the current one, then a matched new pair. */
export const passwordSchema = z
  .object({
    current: z.string().min(1, "Enter your current password."),
    next: passwordField,
    confirm: z.string(),
  })
  .refine((data) => data.next === data.confirm, {
    message: "Passwords do not match.",
    path: ["confirm"],
  });

export const progressSchema = z.object({
  lessonId: z.string().min(1),
  completed: z.boolean().optional(),
});

/** Practice payloads are bounded, but browser execution can never certify mastery. */
export const exerciseSchema = z.object({
  lessonId: z.string().min(1).max(100),
  hintsUsed: z.number().int().min(0).max(10).default(0),
  code: z.string().min(1).max(20000),
  reportedOutput: z.string().max(20000).default(""),
}).strict();
export { quizSubmissionSchema as quizSubmitSchema } from "@/lib/assessment-contract";

export type User = typeof users.$inferSelect;
export type Session = typeof sessions.$inferSelect;
export type LessonProgress = typeof lessonProgress.$inferSelect;
export type ExerciseAttempt = typeof exerciseAttempts.$inferSelect;
export type QuizAttempt = typeof quizAttempts.$inferSelect;
export type Activity = typeof activity.$inferSelect;

export type Signup = z.infer<typeof signupSchema>;
export type Login = z.infer<typeof loginSchema>;

/** Shape handed to client components for the signed-in user. */
export type AuthUser = {
  id: number;
  username: string | null;
  email: string;
  name: string;
  role: "learner" | "admin";
  image: string | null;
  phone: string | null;
  phoneVerifiedAt: number | null;
  school: string | null;
  dailyGoal: number;
  forceNameChange?: boolean;
  createdAt: number;
};

export type ProgressSnapshot = {
  lessons: Record<string, { completed: boolean; viewedAt: number }>;
  exercises: Record<string, { passed: boolean; attempts: number; xpEarned?: number; status?: string }>;
  quizzes: Record<string, { best: number; total: number; attempts: number }>;
  xp: number;
  rank: number | null;
  streak: number;
};

export type LeaderboardRow = {
  userId: number;
  name: string;
  lessonsCompleted: number;
  exercisesPassed: number;
  quizPoints: number;
  quizzesTaken: number;
  accuracy: number;
  xp: number;
  otherXp: number;
  position: number;
  isYou?: boolean;
};

export const EMPTY_PROGRESS: ProgressSnapshot = {
  lessons: {},
  exercises: {},
  quizzes: {},
  xp: 0,
  rank: null,
  streak: 0,
};

/** Result envelope every server action returns, so forms can render errors. */
export type ActionResult<T = undefined> =
  | ({ ok: true; message?: string } & (T extends undefined
      ? { data?: undefined }
      : { data: T }))
  | { ok: false; message: string };

/** Signup/sign-in return a destination for the hydrated client to enter. */
export type AuthActionResult = ActionResult<{ redirectTo: string }>;

/**
 * Looser envelope for actions that also carry a message on success (e.g.
 * "Saved. Codes will go to •••••10").
 */
export type FormResult = { ok: boolean; message?: string; xpAwarded?: number };
