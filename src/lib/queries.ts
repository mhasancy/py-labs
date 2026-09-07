/**
 * Server-only data access. Ported from the Express build with the connection
 * setup moved into `src/db/client.ts` so the Next.js server owns one handle.
 */
import "server-only";
import { cache } from "react";
import {
  getDb,
  rawAll,
  rawGet,
  rawRun,
  rowsWritten,
  runAtomic,
} from "@/db/client";
import {
  users,
  sessions,
  lessonProgress,
  exerciseAttempts,
  quizAttempts,
  activity,
  oauthAccounts,
  notes,
  bookmarks,
  reviewItems,
  achievements,
  files,
  fileShares,
  recoveryCodes,
  phoneVerificationCodes,
  securityQuestions,
  securityRecoveryLimits,
  adminRecoveryRequests,
  feedback,
  notifications,
  storageOperationsLedger,
  certificateIssuances,
} from "@/db/schema";
import {
  USERNAME_MAX,
  XP,
  normalizeUsername,
  usernameFromEmail,
} from "@/lib/scoring";
import {
  adminRecoveryCooldownMs,
  isPlaceholderEmail,
  placeholderEmail,
} from "@/lib/recovery";
import { isAdminEmail, roleForNewAccount } from "@/lib/roles";
import type {
  User,
  AuthUser,
  ProgressSnapshot,
  LeaderboardRow,
  QuizAttempt,
} from "@/lib/scoring";
import { and, count, desc, eq, gte, isNull, like, lt, lte, or, sql } from "drizzle-orm";
import { isMastered, schedule } from "@/lib/review";
import { ACHIEVEMENTS } from "@/lib/achievements";
import type { AchievementStats } from "@/lib/achievements";
import { MODULES } from "@/content";
import {
  MAX_GLOBAL_MONTHLY_BYTES,
  MAX_GLOBAL_MONTHLY_CLASS_A_OPS,
  deleteObject,
  formatBytes,
  getMonthlyResetInfo,
  getStorageBackendName,
  isEmergencyStoragePaused,
} from "@/lib/storage";

/** lessonId → moduleId, built once from the content bundle. */
const LESSON_MODULE = new Map<string, string>(
  MODULES.flatMap((courseModule) =>
    courseModule.lessons.map(
      (lesson) => [lesson.id, courseModule.id] as const,
    ),
  ),
);

const moduleIdForLesson = (lessonId: string): string =>
  LESSON_MODULE.get(lessonId) ?? "unknown";

const now = () => Date.now();
const DAY = 86_400_000;

export function toAuthUser(user: User): AuthUser {
  return {
    id: user.id,
    username: user.username ?? null,
    email: user.email,
    name: user.name,
    role: user.role === "admin" ? "admin" : "learner",
    image: user.image ?? null,
    phone: user.phone ?? null,
    phoneVerifiedAt: user.phoneVerifiedAt ?? null,
    school: user.school ?? null,
    dailyGoal: user.dailyGoal ?? 2,
    createdAt: user.createdAt,
  };
}

/* ------------------------------------------------------------------ users */

export async function getUserById(id: number): Promise<User | undefined> {
  return await (await getDb()).select().from(users).where(eq(users.id, id)).get();
}

export async function getUserByEmail(email: string): Promise<User | undefined> {
  return await (await getDb()).select().from(users).where(eq(users.email, email)).get();
}

export async function getUserByUsername(username: string): Promise<User | undefined> {
  return await (await getDb()).select()
    .from(users)
    .where(eq(users.username, normalizeUsername(username)))
    .get();
}

/**
 * Sign-in identifier: a username, or a real (linked) email address. Placeholder
 * addresses are excluded so they can never be used to sign in.
 */
export async function getUserByIdentity(identity: string): Promise<User | undefined> {
  const value = normalizeUsername(identity);
  if (value.includes("@")) {
    if (isPlaceholderEmail(value)) return undefined;
    return await getUserByEmail(value);
  }
  return await getUserByUsername(value);
}

/** First free variant of a desired username: `ada`, `ada2`, `ada3`, … */
export async function uniqueUsername(desired: string): Promise<string> {
  const base = normalizeUsername(desired).slice(0, USERNAME_MAX) || "user";
  let candidate = base;
  let n = 2;
  while (await getUserByUsername(candidate)) {
    const suffix = String(n++);
    candidate = `${base.slice(0, USERNAME_MAX - suffix.length)}${suffix}`;
  }
  return candidate;
}

export async function createUser(input: {
  username: string;
  name: string;
  passwordHash: string;
  role?: "learner" | "admin";
  image?: string | null;
  /** Defaults to the reserved placeholder for accounts with no linked email. */
  email?: string;
}): Promise<User> {
  const stamp = now();
  const username = normalizeUsername(input.username);
  return await (await getDb()).insert(users)
    .values({
      username,
      email: input.email ?? placeholderEmail(username),
      name: input.name,
      passwordHash: input.passwordHash,
      image: input.image ?? null,
      role: input.role ?? "learner",
      createdAt: stamp,
      lastSeenAt: stamp,
      active: 1,
    })
    .returning()
    .get();
}

export async function touchUser(id: number): Promise<void> {
  await (await getDb()).update(users).set({ lastSeenAt: now() }).where(eq(users.id, id)).run();
}

export async function touchUserConditional(
  id: number,
  nowMs = Date.now(),
  cutoffMs = Date.now() - 300_000,
): Promise<void> {
  await (await getDb())
    .update(users)
    .set({ lastSeenAt: nowMs })
    .where(
      and(
        eq(users.id, id),
        or(isNull(users.lastSeenAt), lt(users.lastSeenAt, cutoffMs)),
      ),
    )
    .run();
}

export async function setUserRole(id: number, role: "learner" | "admin"): Promise<void> {
  await (await getDb()).update(users).set({ role }).where(eq(users.id, id)).run();
}

export async function setUserActive(id: number, active: boolean): Promise<void> {
  await (await getDb()).update(users)
    .set({ active: active ? 1 : 0 })
    .where(eq(users.id, id))
    .run();
  if (!active) await deleteSessionsForUser(id);
}

export async function setUserPassword(id: number, passwordHash: string): Promise<void> {
  await (await getDb()).update(users).set({ passwordHash }).where(eq(users.id, id)).run();
}

export async function setUserPhone(id: number, phone: string | null): Promise<void> {
  await (await getDb()).update(users)
    .set({ phone, phoneVerifiedAt: null })
    .where(eq(users.id, id))
    .run();
}

/** Saves a number only after the matching verification OTP was spent. */
export async function setUserVerifiedPhone(id: number, phone: string): Promise<boolean> {
  try {
    await (await getDb()).update(users)
      .set({ phone, phoneVerifiedAt: now() })
      .where(eq(users.id, id))
      .run();
    return true;
  } catch {
    // The partial unique index prevents one verified number recovering two IDs.
    return false;
  }
}

/** Display name is the one self-editable identity field. */
export async function setUserName(id: number, name: string): Promise<void> {
  await (await getDb()).update(users).set({ name }).where(eq(users.id, id)).run();
}

export async function setUserProfile(
  id: number,
  input: { name: string; school: string | null },
): Promise<void> {
  await (await getDb()).update(users).set(input).where(eq(users.id, id)).run();
}

/** Changes a learner's username and updates any associated placeholder email. */
export async function setUserUsername(id: number, username: string): Promise<void> {
  const normalized = normalizeUsername(username);
  const user = await getUserById(id);
  if (!user) throw new Error("User not found");

  const updates: { username: string; email?: string } = {
    username: normalized,
  };
  if (isPlaceholderEmail(user.email)) {
    updates.email = placeholderEmail(normalized);
  }
  await (await getDb()).update(users).set(updates).where(eq(users.id, id)).run();
}

/** Replaces a placeholder address once a real one is verified via Google. */
export async function promotePlaceholderEmail(
  id: number,
  email: string,
): Promise<boolean> {
  const user = await getUserById(id);
  if (!user || !isPlaceholderEmail(user.email)) return false;
  try {
    await (await getDb()).update(users).set({ email }).where(eq(users.id, id)).run();
    return true;
  } catch {
    // UNIQUE violation: another account already holds that address.
    return false;
  }
}

/* --------------------------------------------------------- recovery codes */

export async function createRecoveryCode(
  userId: number,
  codeHash: string,
  ttlMs: number,
): Promise<void> {
  const stamp = now();
  // A fresh request invalidates any earlier code for the same account.
  await (await getDb()).delete(recoveryCodes).where(eq(recoveryCodes.userId, userId)).run();
  await (await getDb()).insert(recoveryCodes)
    .values({
      userId,
      codeHash,
      attempts: 0,
      createdAt: stamp,
      expiresAt: stamp + ttlMs,
    })
    .run();
}

export async function findRecoveryCode(
  userId: number,
): Promise<{ id: number; codeHash: string; attempts: number; expiresAt: number; usedAt: number | null } | undefined> {
  return await (await getDb()).select({
      id: recoveryCodes.id,
      codeHash: recoveryCodes.codeHash,
      attempts: recoveryCodes.attempts,
      expiresAt: recoveryCodes.expiresAt,
      usedAt: recoveryCodes.usedAt,
    })
    .from(recoveryCodes)
    .where(eq(recoveryCodes.userId, userId))
    .get();
}

export async function burnRecoveryCode(id: number): Promise<void> {
  await (await getDb()).update(recoveryCodes)
    .set({ usedAt: now() })
    .where(eq(recoveryCodes.id, id))
    .run();
}

export async function countRecoveryAttempt(id: number, attempts: number): Promise<void> {
  await (await getDb()).update(recoveryCodes)
    .set({ attempts })
    .where(eq(recoveryCodes.id, id))
    .run();
}

export async function deleteRecoveryCodesForUser(userId: number): Promise<void> {
  await (await getDb()).delete(recoveryCodes).where(eq(recoveryCodes.userId, userId)).run();
}

/* ---------------------------------------------- profile phone verification */

export async function createPhoneVerificationCode(
  userId: number,
  phone: string,
  codeHash: string,
  ttlMs: number,
): Promise<void> {
  const stamp = now();
  await (await getDb()).delete(phoneVerificationCodes)
    .where(eq(phoneVerificationCodes.userId, userId))
    .run();
  await (await getDb()).insert(phoneVerificationCodes)
    .values({
      userId,
      phone,
      codeHash,
      attempts: 0,
      createdAt: stamp,
      expiresAt: stamp + ttlMs,
    })
    .run();
}

export async function findPhoneVerificationCode(userId: number) {
  return await (await getDb()).select()
    .from(phoneVerificationCodes)
    .where(eq(phoneVerificationCodes.userId, userId))
    .orderBy(desc(phoneVerificationCodes.createdAt))
    .get();
}

export async function countPhoneVerificationAttempt(
  id: number,
  attempts: number,
): Promise<void> {
  await (await getDb()).update(phoneVerificationCodes)
    .set({ attempts })
    .where(eq(phoneVerificationCodes.id, id))
    .run();
}

export async function burnPhoneVerificationCode(id: number): Promise<void> {
  await (await getDb()).update(phoneVerificationCodes)
    .set({ usedAt: now() })
    .where(eq(phoneVerificationCodes.id, id))
    .run();
}

export async function deletePhoneVerificationCodes(userId: number): Promise<void> {
  await (await getDb()).delete(phoneVerificationCodes)
    .where(eq(phoneVerificationCodes.userId, userId))
    .run();
}

export async function verifiedPhoneBelongsToAnother(
  phone: string,
  userId: number,
): Promise<boolean> {
  const row = await rawGet(`SELECT id FROM users
       WHERE phone = ? AND phone_verified_at IS NOT NULL AND id <> ? LIMIT 1`, phone, userId) as { id: number } | undefined;
  return Boolean(row);
}

/* ---------------------------------------------------- security questions */

export type StoredSecurityQuestion = {
  questionKey: string;
  answerHash: string;
};

export async function listSecurityQuestions(
  userId: number,
): Promise<StoredSecurityQuestion[]> {
  return await (await getDb()).select({
      questionKey: securityQuestions.questionKey,
      answerHash: securityQuestions.answerHash,
    })
    .from(securityQuestions)
    .where(eq(securityQuestions.userId, userId))
    .orderBy(securityQuestions.id)
    .all();
}

export async function replaceSecurityQuestions(
  userId: number,
  entries: StoredSecurityQuestion[],
): Promise<void> {
  const stamp = now();
  // Delete-then-insert must be atomic: a reader that observed the gap between
  // the two would see an account with no security questions at all and could
  // conclude recovery is not configured. D1 has no interactive transactions, so
  // `runAtomic` sends the statements as one batch there and wraps them in a
  // real transaction on local SQLite.
  await runAtomic((database) => [
    database
      .delete(securityQuestions)
      .where(eq(securityQuestions.userId, userId)),
    ...entries.map((entry) =>
      database.insert(securityQuestions).values({
        userId,
        questionKey: entry.questionKey,
        answerHash: entry.answerHash,
        createdAt: stamp,
        updatedAt: stamp,
      }),
    ),
  ] as [unknown, ...unknown[]]);
}

const SECURITY_WINDOW_MS = 15 * 60 * 1000;
export const SECURITY_MAX_ATTEMPTS = 5;

export async function securityRecoveryLockedUntil(userId: number): Promise<number | null> {
  const row = await (await getDb()).select()
    .from(securityRecoveryLimits)
    .where(eq(securityRecoveryLimits.userId, userId))
    .get();
  return row?.lockedUntil && row.lockedUntil > now() ? row.lockedUntil : null;
}

/** Records a wrong pair and returns whether the account is now temporarily locked. */
export async function countSecurityRecoveryFailure(userId: number): Promise<boolean> {
  const stamp = now();
  const db = await getDb();
  await db.insert(securityRecoveryLimits)
    .values({
      userId,
      attempts: 1,
      windowStartedAt: stamp,
      lockedUntil: null,
    })
    .onConflictDoUpdate({
      target: securityRecoveryLimits.userId,
      set: {
        attempts: sql`CASE WHEN ${stamp} - ${securityRecoveryLimits.windowStartedAt} < ${SECURITY_WINDOW_MS} THEN ${securityRecoveryLimits.attempts} + 1 ELSE 1 END`,
        windowStartedAt: sql`CASE WHEN ${stamp} - ${securityRecoveryLimits.windowStartedAt} < ${SECURITY_WINDOW_MS} THEN ${securityRecoveryLimits.windowStartedAt} ELSE ${stamp} END`,
        lockedUntil: sql`CASE WHEN (CASE WHEN ${stamp} - ${securityRecoveryLimits.windowStartedAt} < ${SECURITY_WINDOW_MS} THEN ${securityRecoveryLimits.attempts} + 1 ELSE 1 END) >= ${SECURITY_MAX_ATTEMPTS} THEN ${stamp} + ${SECURITY_WINDOW_MS} ELSE NULL END`,
      },
    })
    .run();

  const current = await db.select({ lockedUntil: securityRecoveryLimits.lockedUntil })
    .from(securityRecoveryLimits)
    .where(eq(securityRecoveryLimits.userId, userId))
    .get();

  return Boolean(current?.lockedUntil && current.lockedUntil > stamp);
}

export async function clearSecurityRecoveryFailures(userId: number): Promise<void> {
  await (await getDb()).delete(securityRecoveryLimits)
    .where(eq(securityRecoveryLimits.userId, userId))
    .run();
}

/* ------------------------------------------------ admin-assisted recovery */

export type AdminRecoveryStatus =
  | "none"
  | "pending"
  | "approved"
  | "rejected"
  | "used"
  | "expired"
  | "cooldown";

export async function latestAdminRecoveryRequest(userId: number) {
  return await (await getDb()).select()
    .from(adminRecoveryRequests)
    .where(eq(adminRecoveryRequests.userId, userId))
    .orderBy(desc(adminRecoveryRequests.createdAt))
    .get();
}

export async function activeAdminRecoveryState(userId: number): Promise<{
  status: AdminRecoveryStatus;
  requestId?: number;
  expiresAt?: number;
  retryAt?: number;
}> {
  let request = await latestAdminRecoveryRequest(userId);
  if (!request) return { status: "none" };
  const stamp = now();
  if (
    request.status === "approved" &&
    request.expiresAt &&
    request.expiresAt <= stamp
  ) {
    await (await getDb()).update(adminRecoveryRequests)
      .set({ status: "expired", closedAt: stamp })
      .where(eq(adminRecoveryRequests.id, request.id))
      .run();
    request = {
      ...request,
      status: "expired",
      closedAt: stamp,
    };
  }

  if (
    request.status === "used" ||
    request.status === "rejected" ||
    request.status === "expired"
  ) {
    const row = await rawGet("SELECT COUNT(*) AS n FROM admin_recovery_requests WHERE user_id = ?", userId) as { n: number };
    const closedAt =
      request.closedAt ??
      request.usedAt ??
      request.reviewedAt ??
      request.createdAt;
    const retryAt = closedAt + adminRecoveryCooldownMs(row.n);
    if (retryAt > stamp) {
      return {
        status: "cooldown",
        requestId: request.id,
        retryAt,
      };
    }
  }

  return {
    status: request.status,
    requestId: request.id,
    ...(request.expiresAt ? { expiresAt: request.expiresAt } : {}),
  };
}

export async function createAdminRecoveryRequest(
  userId: number,
  requestTokenHash: string,
): Promise<{
  id: number;
  created: boolean;
  status: AdminRecoveryStatus;
  retryAt?: number;
}> {
  const current = await activeAdminRecoveryState(userId);
  if (current.status === "pending" || current.status === "approved") {
    return {
      id: current.requestId!,
      created: false,
      status: current.status,
    };
  }
  if (current.status === "cooldown") {
    return {
      id: current.requestId!,
      created: false,
      status: "cooldown",
      retryAt: current.retryAt,
    };
  }
  const row = await (await getDb()).insert(adminRecoveryRequests)
    .values({
      userId,
      status: "pending",
      attempts: 0,
      requestTokenHash,
      createdAt: now(),
    })
    .returning()
    .get();
  return { id: row.id, created: true, status: "pending" };
}

export async function listAdminRecoveryRequests(limit = 100) {
  return await rawAll(`SELECT r.id, r.user_id AS userId, r.status, r.attempts,
              r.created_at AS createdAt, r.reviewed_at AS reviewedAt,
              r.expires_at AS expiresAt, r.used_at AS usedAt,
              r.closed_at AS closedAt,
              u.username, u.name, u.active
       FROM admin_recovery_requests r
       JOIN users u ON u.id = r.user_id
       ORDER BY CASE r.status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END,
                r.created_at DESC LIMIT ?`, limit) as Array<{
    id: number;
    userId: number;
    status: Exclude<AdminRecoveryStatus, "none">;
    attempts: number;
    createdAt: number;
    reviewedAt: number | null;
    expiresAt: number | null;
    usedAt: number | null;
    closedAt: number | null;
    username: string;
    name: string;
    active: number;
  }>;
}

export async function pendingAdminRecoveryCount(): Promise<number> {
  const row = await rawGet("SELECT COUNT(*) AS n FROM admin_recovery_requests WHERE status = 'pending'") as { n: number };
  return row.n;
}

export async function approveAdminRecoveryRequest(
  requestId: number,
  adminId: number,
  ttlMs: number,
): Promise<boolean> {
  const stamp = now();
  const result = await rawRun(`UPDATE admin_recovery_requests
       SET status = 'approved', code_hash = NULL, attempts = 0,
           reviewed_at = ?, reviewed_by = ?, expires_at = ?, used_at = NULL
       WHERE id = ? AND status = 'pending'
         AND request_token_hash IS NOT NULL
         AND EXISTS (
           SELECT 1 FROM users
           WHERE users.id = admin_recovery_requests.user_id AND users.active = 1
         )`, stamp, adminId, stamp + ttlMs, requestId);
  return result === 1;
}

export async function rejectAdminRecoveryRequest(
  requestId: number,
  adminId: number,
): Promise<boolean> {
  const stamp = now();
  const result = await (await getDb()).update(adminRecoveryRequests)
    .set({
      status: "rejected",
      reviewedAt: stamp,
      reviewedBy: adminId,
      closedAt: stamp,
    })
    .where(
      and(
        eq(adminRecoveryRequests.id, requestId),
        eq(adminRecoveryRequests.status, "pending"),
      ),
    )
    .run();
  return rowsWritten(result) === 1;
}

/** True only for the browser-bound token attached to this live approval. */
export async function adminRecoveryGrantMatches(
  requestId: number,
  userId: number,
  requestTokenHash: string,
): Promise<boolean> {
  const row = await rawGet(`SELECT id FROM admin_recovery_requests
       WHERE id = ? AND user_id = ? AND status = 'approved'
         AND request_token_hash = ? AND expires_at > ? AND used_at IS NULL`, requestId, userId, requestTokenHash, now()) as
    | { id: number }
    | undefined;
  return Boolean(row);
}

/**
 * Atomically spends an approved browser grant. A double click or replay can
 * change at most one row, so the same approval cannot reset twice.
 */
export async function consumeAdminRecoveryGrant(
  requestId: number,
  userId: number,
  requestTokenHash: string,
): Promise<boolean> {
  const stamp = now();
  const result = await rawRun(`UPDATE admin_recovery_requests
       SET status = 'used', used_at = ?, closed_at = ?
       WHERE id = ? AND user_id = ? AND status = 'approved'
         AND request_token_hash = ? AND expires_at > ? AND used_at IS NULL`, stamp,
      stamp,
      requestId,
      userId,
      requestTokenHash,
      stamp);
  return result === 1;
}

export async function deleteUser(id: number): Promise<void> {
  const db = await getDb();
  const userFiles = await db.select({ storageKey: files.storageKey }).from(files).where(eq(files.userId, id)).all();
  for (const f of userFiles) {
    if (f.storageKey) {
      try {
        await deleteObject(f.storageKey);
      } catch {
        // Proceed with user purge
      }
    }
  }
  await db.delete(feedback).where(eq(feedback.userId, id)).run();
  await db.delete(sessions).where(eq(sessions.userId, id)).run();
  await db.delete(users).where(eq(users.id, id)).run();
}

export async function countUsers(): Promise<number> {
  const row = await rawGet(`SELECT COUNT(*) AS n FROM users`) as {
    n: number;
  };
  return row.n;
}

/* --------------------------------------------------------------- sessions */

export async function hashSessionToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`pyquest:session:${token}`),
  );
  return Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}

export async function createSession(
  userId: number,
  token: string,
  ttlDays = 30,
): Promise<void> {
  const stamp = now();
  const tokenHash = await hashSessionToken(token);
  await (await getDb()).insert(sessions)
    .values({
      token: tokenHash,
      userId,
      createdAt: stamp,
      expiresAt: stamp + ttlDays * DAY,
    })
    .run();
}

export async function getSessionUser(token: string): Promise<User | undefined> {
  const tokenHash = await hashSessionToken(token);
  const db = await getDb();
  const row = await db.select()
    .from(sessions)
    .where(and(or(eq(sessions.token, tokenHash), eq(sessions.token, token)), gte(sessions.expiresAt, now())))
    .get();
  if (!row) return undefined;
  if (row.token === token && token !== tokenHash) {
    await db.update(sessions).set({ token: tokenHash }).where(eq(sessions.token, token)).run();
  }
  const user = await getUserById(row.userId);
  if (!user || user.active !== 1) return undefined;
  return user;
}

export async function deleteSession(token: string): Promise<void> {
  const tokenHash = await hashSessionToken(token);
  await (await getDb()).delete(sessions).where(or(eq(sessions.token, tokenHash), eq(sessions.token, token))).run();
}

export async function deleteSessionsForUser(userId: number): Promise<void> {
  await (await getDb()).delete(sessions).where(eq(sessions.userId, userId)).run();
}

/* --------------------------------------------------------------- activity */

export async function logActivity(
  userId: number | null,
  kind: string,
  detail = "",
): Promise<void> {
  await (await getDb()).insert(activity).values({ userId, kind, detail, createdAt: now() }).run();
}

/* --------------------------------------------------------------- progress */

export async function markLessonViewed(
  userId: number,
  lessonId: string,
  completed?: boolean,
): Promise<boolean> {
  const stamp = now();
  const db = await getDb();
  const prior = await db
    .select({ completed: lessonProgress.completed })
    .from(lessonProgress)
    .where(
      and(
        eq(lessonProgress.userId, userId),
        eq(lessonProgress.lessonId, lessonId),
      ),
    )
    .get();

  const becameCompleted = completed === true && prior?.completed !== 1;

  await db
    .insert(lessonProgress)
    .values({
      userId,
      lessonId,
      moduleId: moduleIdForLesson(lessonId),
      completed: completed ? 1 : 0,
      viewedAt: stamp,
      completedAt: completed ? stamp : null,
    })
    .onConflictDoUpdate({
      target: [lessonProgress.userId, lessonProgress.lessonId],
      set: {
        viewedAt: stamp,
        completed: completed === true ? 1 : sql`${lessonProgress.completed}`,
        completedAt:
          completed === true
            ? sql`COALESCE(${lessonProgress.completedAt}, ${stamp})`
            : sql`${lessonProgress.completedAt}`,
      },
    })
    .run();

  return becameCompleted;
}

export async function recordExercise(input: {
  userId: number;
  lessonId: string;
  passed: boolean;
  hintsUsed: number;
  code: string;
}): Promise<boolean> {
  const alreadyPassed = Boolean(
    await (await getDb()).select({ id: exerciseAttempts.id })
      .from(exerciseAttempts)
      .where(
        and(
          eq(exerciseAttempts.userId, input.userId),
          eq(exerciseAttempts.lessonId, input.lessonId),
          eq(exerciseAttempts.passed, 1),
        ),
      )
      .get(),
  );
  await (await getDb()).insert(exerciseAttempts)
    .values({
      userId: input.userId,
      lessonId: input.lessonId,
      passed: input.passed ? 1 : 0,
      hintsUsed: input.hintsUsed,
      code: input.code.slice(0, 20000),
      createdAt: now(),
    })
    .run();
  return input.passed && !alreadyPassed;
}

export async function recordQuiz(input: {
  userId: number;
  scope: "lesson" | "module" | "final";
  targetId: string;
  score: number;
  total: number;
  seconds: number;
  answers: unknown;
}): Promise<QuizAttempt> {
  return await (await getDb()).insert(quizAttempts)
    .values({
      userId: input.userId,
      scope: input.scope,
      targetId: input.targetId,
      score: input.score,
      total: input.total,
      seconds: input.seconds,
      answers: JSON.stringify(input.answers ?? []),
      createdAt: now(),
    })
    .returning()
    .get();
}

const xpForUserCached = cache(async (userId: number): Promise<number> => {
  const row = (await rawGet(
    `SELECT
         (SELECT COUNT(*) FROM lesson_progress WHERE user_id = ? AND completed = 1) AS lessons,
         (SELECT COUNT(DISTINCT lesson_id) FROM exercise_attempts WHERE user_id = ? AND passed = 1) AS exercises,
         (SELECT COALESCE(SUM(best), 0) FROM (
            SELECT MAX(score) AS best FROM quiz_attempts WHERE user_id = ?
            GROUP BY scope, target_id
          )) AS quizPoints,
         (SELECT COUNT(*) FROM (
            SELECT 1 FROM quiz_attempts WHERE user_id = ? AND score = total
            GROUP BY scope, target_id
          )) AS perfect`,
    userId,
    userId,
    userId,
    userId,
  )) as {
    lessons: number;
    exercises: number;
    quizPoints: number;
    perfect: number;
  };
  return (
    row.lessons * XP.lessonCompleted +
    row.exercises * XP.exercisePassed +
    row.quizPoints * XP.quizCorrect +
    row.perfect * XP.perfectQuizBonus
  );
});

/** XP for one user, computed from their own rows (cached per request). */
export async function xpForUser(userId: number): Promise<number> {
  return xpForUserCached(userId);
}

const progressSnapshotCached = cache(
  async (userId: number): Promise<ProgressSnapshot> => {
    const lessons: ProgressSnapshot["lessons"] = {};
    for (const row of await (await getDb())
      .select()
      .from(lessonProgress)
      .where(eq(lessonProgress.userId, userId))
      .all()) {
      lessons[row.lessonId] = {
        completed: row.completed === 1,
        viewedAt: row.viewedAt,
      };
    }

    const exercises: ProgressSnapshot["exercises"] = {};
    for (const row of (await rawAll(
      `SELECT lesson_id AS lessonId, MAX(passed) AS passed, COUNT(*) AS attempts
       FROM exercise_attempts WHERE user_id = ? GROUP BY lesson_id`,
      userId,
    )) as { lessonId: string; passed: number; attempts: number }[]) {
      exercises[row.lessonId] = {
        passed: row.passed === 1,
        attempts: row.attempts,
      };
    }

    const quizzes: ProgressSnapshot["quizzes"] = {};
    for (const row of (await rawAll(
      `SELECT scope, target_id AS targetId, MAX(score) AS best, MAX(total) AS total, COUNT(*) AS attempts
       FROM quiz_attempts WHERE user_id = ? GROUP BY scope, target_id`,
      userId,
    )) as {
      scope: string;
      targetId: string;
      best: number;
      total: number;
      attempts: number;
    }[]) {
      quizzes[`${row.scope}:${row.targetId}`] = {
        best: row.best,
        total: row.total,
        attempts: row.attempts,
      };
    }

    return {
      lessons,
      exercises,
      quizzes,
      xp: await xpForUser(userId),
      rank: null,
      streak: await streakForUser(userId),
    };
  },
);

export async function progressSnapshot(userId: number): Promise<ProgressSnapshot> {
  return progressSnapshotCached(userId);
}

export type RecentQuizAttempt = {
  id: number;
  scope: "lesson" | "module" | "final";
  targetId: string;
  score: number;
  total: number;
  createdAt: number;
};

export async function recentQuizAttempts(
  userId: number,
  limit = 10,
): Promise<RecentQuizAttempt[]> {
  return rawAll<RecentQuizAttempt>(
    `SELECT id, scope, target_id AS targetId, score, total,
            created_at AS createdAt
     FROM quiz_attempts WHERE user_id = ?
     ORDER BY created_at DESC LIMIT ?`,
    userId,
    Math.min(100, Math.max(1, Math.trunc(limit))),
  );
}

export async function latestLessonCompletionAt(
  userId: number,
): Promise<number | null> {
  const row = await rawGet<{ completedAt: number | null }>(
    `SELECT MAX(completed_at) AS completedAt
     FROM lesson_progress WHERE user_id = ? AND completed = 1`,
    userId,
  );
  return row?.completedAt ?? null;
}

export async function playgroundRunsCount(userId: number): Promise<number> {
  const row = await rawGet<{ n: number }>(
    `SELECT COUNT(*) AS n FROM activity
     WHERE user_id = ? AND kind = 'playground'`,
    userId,
  );
  return row?.n ?? 0;
}

const streakForUserCached = cache(async (userId: number): Promise<number> => {
  const rows = (await rawAll(
    `SELECT DISTINCT date(created_at / 1000, 'unixepoch') AS day FROM (
         SELECT created_at FROM exercise_attempts WHERE user_id = ?
         UNION ALL SELECT created_at FROM quiz_attempts WHERE user_id = ?
         UNION ALL SELECT viewed_at AS created_at FROM lesson_progress WHERE user_id = ?
       ) ORDER BY day DESC`,
    userId,
    userId,
    userId,
  )) as { day: string }[];
  if (rows.length === 0) return 0;

  const days = rows.map((row) => row.day);
  const today = new Date();
  const iso = (date: Date) => date.toISOString().slice(0, 10);
  const yesterday = new Date(today.getTime() - DAY);
  if (days[0] !== iso(today) && days[0] !== iso(yesterday)) return 0;

  let streak = 1;
  for (let i = 1; i < days.length; i += 1) {
    const previous = new Date(`${days[i - 1]}T00:00:00Z`).getTime();
    const current = new Date(`${days[i]}T00:00:00Z`).getTime();
    if (previous - current === DAY) streak += 1;
    else break;
  }
  return streak;
});

/** Consecutive days (ending today or yesterday) with any recorded activity (cached per request). */
export async function streakForUser(userId: number): Promise<number> {
  return streakForUserCached(userId);
}

const LEADERBOARD_SQL = `
  SELECT
    u.id AS userId,
    u.name AS name,
    COALESCE(l.lessons, 0) AS lessonsCompleted,
    COALESCE(e.exercises, 0) AS exercisesPassed,
    COALESCE(q.quizPoints, 0) AS quizPoints,
    COALESCE(q.quizzesTaken, 0) AS quizzesTaken,
    COALESCE(q.answered, 0) AS answered,
    COALESCE(q.correct, 0) AS correct,
    COALESCE(p.perfect, 0) AS perfect
  FROM users u
  LEFT JOIN leaderboard_overrides lo ON lo.user_id = u.id
  LEFT JOIN (
    SELECT user_id, COUNT(*) AS lessons FROM lesson_progress WHERE completed = 1 GROUP BY user_id
  ) l ON l.user_id = u.id
  LEFT JOIN (
    SELECT user_id, COUNT(DISTINCT lesson_id) AS exercises FROM exercise_attempts
    WHERE passed = 1 GROUP BY user_id
  ) e ON e.user_id = u.id
  LEFT JOIN (
    SELECT user_id,
           SUM(best) AS quizPoints,
           COUNT(*) AS quizzesTaken,
           SUM(bestTotal) AS answered,
           SUM(best) AS correct
    FROM (
      SELECT user_id, MAX(score) AS best, MAX(total) AS bestTotal
      FROM quiz_attempts GROUP BY user_id, scope, target_id
    ) GROUP BY user_id
  ) q ON q.user_id = u.id
  LEFT JOIN (
    SELECT user_id, COUNT(*) AS perfect FROM (
      SELECT user_id FROM quiz_attempts WHERE score = total GROUP BY user_id, scope, target_id
    ) GROUP BY user_id
  ) p ON p.user_id = u.id
  WHERE u.active = 1
    AND COALESCE(lo.included, CASE WHEN u.role = 'admin' THEN 0 ELSE 1 END) = 1
`;

let leaderboardCache: {
  timestamp: number;
  data: LeaderboardRow[];
} | null = null;

const LEADERBOARD_CACHE_TTL_MS = 300_000; // 5 minutes (reduced D1 full-table scans)

/** Clears the in-memory leaderboard cache (for tests or following role/visibility overrides). */
export function invalidateLeaderboardCache(): void {
  leaderboardCache = null;
}

export async function leaderboard(limit = 50): Promise<LeaderboardRow[]> {
  const now = Date.now();
  if (
    leaderboardCache &&
    now - leaderboardCache.timestamp < LEADERBOARD_CACHE_TTL_MS
  ) {
    return leaderboardCache.data.slice(0, limit);
  }

  const rows = await rawAll(LEADERBOARD_SQL) as {
    userId: number;
    name: string;
    lessonsCompleted: number;
    exercisesPassed: number;
    quizPoints: number;
    quizzesTaken: number;
    answered: number;
    correct: number;
    perfect: number;
  }[];

  const fullLeaderboard = rows
    .map((row) => ({
      userId: row.userId,
      name: row.name,
      lessonsCompleted: row.lessonsCompleted,
      exercisesPassed: row.exercisesPassed,
      quizPoints: row.quizPoints,
      quizzesTaken: row.quizzesTaken,
      accuracy: row.answered
        ? Math.round((row.correct / row.answered) * 100)
        : 0,
      xp:
        row.lessonsCompleted * XP.lessonCompleted +
        row.exercisesPassed * XP.exercisePassed +
        row.quizPoints * XP.quizCorrect +
        row.perfect * XP.perfectQuizBonus,
    }))
    .filter((row) => row.xp > 0)
    .sort(
      (a, b) =>
        b.xp - a.xp ||
        b.lessonsCompleted - a.lessonsCompleted ||
        a.name.localeCompare(b.name),
    )
    .map((row, index) => ({ ...row, position: index + 1 }));

  leaderboardCache = {
    timestamp: now,
    data: fullLeaderboard,
  };

  return fullLeaderboard.slice(0, limit);
}

/** Returns a user's course rank, or null if unranked (0 XP). */
export async function rankForUser(userId: number): Promise<number | null> {
  const board = await leaderboard(Number.MAX_SAFE_INTEGER);
  const entry = board.find((e) => e.userId === userId);
  return entry ? entry.position : null;
}

/**
 * Sets leaderboard visibility override for a user (1 = shown, 0 = hidden).
 */
export async function setLeaderboardOverride(
  userId: number,
  included: number,
): Promise<void> {
  invalidateLeaderboardCache();
  const now = Date.now();
  await rawRun(
    `INSERT INTO leaderboard_overrides (user_id, included, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET included = excluded.included, updated_at = excluded.updated_at`,
    userId,
    included,
    now,
  );
}

/**
 * Gets leaderboard visibility override for a user (1, 0, or null if default).
 */
export async function getLeaderboardOverride(
  userId: number,
): Promise<number | null> {
  const row = await rawGet<{ included: number }>(
    `SELECT included FROM leaderboard_overrides WHERE user_id = ?`,
    userId,
  );
  return row?.included ?? null;
}

/* ------------------------------------------------------------------ admin */

export async function adminOverview() {
  const totals = await rawGet(`SELECT
         (SELECT COUNT(*) FROM users) AS users,
         (SELECT COUNT(*) FROM users WHERE role = 'admin') AS admins,
         (SELECT COUNT(*) FROM users WHERE last_seen_at > ?) AS activeWeek,
         (SELECT COUNT(*) FROM lesson_progress WHERE completed = 1) AS lessonsCompleted,
         (SELECT COUNT(*) FROM exercise_attempts) AS exerciseAttempts,
         (SELECT COUNT(*) FROM exercise_attempts WHERE passed = 1) AS exercisesPassed,
         (SELECT COUNT(*) FROM quiz_attempts) AS quizAttempts,
         (SELECT COALESCE(ROUND(AVG(score * 100.0 / total), 1), 0) FROM quiz_attempts) AS quizAverage`, now() - 7 * DAY) as Record<string, number>;

  const signups = await rawAll(`SELECT date(created_at / 1000, 'unixepoch') AS day, COUNT(*) AS n
       FROM users WHERE created_at > ? GROUP BY day ORDER BY day`, now() - 30 * DAY) as { day: string; n: number }[];

  const activityByDay = await rawAll(`SELECT day, SUM(lessons) AS lessons, SUM(quizzes) AS quizzes, SUM(exercises) AS exercises FROM (
         SELECT date(viewed_at / 1000, 'unixepoch') AS day, COUNT(*) AS lessons, 0 AS quizzes, 0 AS exercises
           FROM lesson_progress WHERE viewed_at > ? GROUP BY day
         UNION ALL
         SELECT date(created_at / 1000, 'unixepoch') AS day, 0, COUNT(*), 0
           FROM quiz_attempts WHERE created_at > ? GROUP BY day
         UNION ALL
         SELECT date(created_at / 1000, 'unixepoch') AS day, 0, 0, COUNT(*)
           FROM exercise_attempts WHERE created_at > ? GROUP BY day
       ) GROUP BY day ORDER BY day`, now() - 14 * DAY, now() - 14 * DAY, now() - 14 * DAY) as {
    day: string;
    lessons: number;
    quizzes: number;
    exercises: number;
  }[];

  const hardestQuizzes = await rawAll(`SELECT target_id AS targetId, scope, COUNT(*) AS attempts,
              ROUND(AVG(score * 100.0 / total), 1) AS average
       FROM quiz_attempts GROUP BY scope, target_id
       HAVING attempts > 0 ORDER BY average ASC LIMIT 8`) as {
    targetId: string;
    scope: string;
    attempts: number;
    average: number;
  }[];

  const hardestExercises = await rawAll(`SELECT lesson_id AS lessonId, COUNT(*) AS attempts,
              SUM(passed) AS passes,
              ROUND(SUM(passed) * 100.0 / COUNT(*), 1) AS passRate
       FROM exercise_attempts GROUP BY lesson_id ORDER BY passRate ASC LIMIT 8`) as {
    lessonId: string;
    attempts: number;
    passes: number;
    passRate: number;
  }[];

  const popularLessons = await rawAll(`SELECT lesson_id AS lessonId, COUNT(*) AS learners,
              SUM(completed) AS completions
       FROM lesson_progress GROUP BY lesson_id ORDER BY learners DESC LIMIT 8`) as { lessonId: string; learners: number; completions: number }[];

  return {
    totals,
    signups,
    activityByDay,
    hardestQuizzes,
    hardestExercises,
    popularLessons,
  };
}

export type AdminUserListRow = {
  id: number;
  username: string | null;
  name: string;
  email: string;
  role: "learner" | "admin";
  active: boolean;
  showOnLeaderboard: boolean;
  createdAt: number;
  lastSeenAt: number | null;
  xp: number;
  lessonsCompleted: number;
  exercisesPassed: number;
  quizzesTaken: number;
  accuracy: number;
};

export type AdminUsersPage = {
  items: AdminUserListRow[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

/** Server-side admin pagination; search, aggregation, ordering, and slicing run in SQL. */
export async function adminUsers(
  search = "",
  requestedPage = 1,
  requestedPageSize = 25,
): Promise<AdminUsersPage> {
  const pageSize = Math.min(100, Math.max(10, Math.trunc(requestedPageSize)));
  const term = search.trim().toLowerCase();
  const pattern = `%${term}%`;
  const totalRow = await rawGet<{ n: number }>(
    `SELECT COUNT(*) AS n FROM users
     WHERE ? = '' OR lower(name) LIKE ? OR lower(email) LIKE ? OR lower(COALESCE(username, '')) LIKE ?`,
    term,
    pattern,
    pattern,
    pattern,
  );
  const total = totalRow?.n ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(totalPages, Math.max(1, Math.trunc(requestedPage)));
  const offset = (page - 1) * pageSize;

  const rows = await rawAll<{
    id: number;
    username: string | null;
    name: string;
    email: string;
    role: "learner" | "admin";
    active: number;
    showOnLeaderboard: number;
    createdAt: number;
    lastSeenAt: number | null;
    lessonsCompleted: number;
    exercisesPassed: number;
    quizzesTaken: number;
    quizPoints: number;
    answered: number;
    correct: number;
    perfect: number;
  }>(
    `SELECT u.id, u.username, u.name, u.email, u.role, u.active,
            COALESCE(lo.included, CASE WHEN u.role = 'admin' THEN 0 ELSE 1 END) AS showOnLeaderboard,
            u.created_at AS createdAt, u.last_seen_at AS lastSeenAt,
            COALESCE(l.lessons, 0) AS lessonsCompleted,
            COALESCE(e.exercises, 0) AS exercisesPassed,
            COALESCE(q.quizzesTaken, 0) AS quizzesTaken,
            COALESCE(q.quizPoints, 0) AS quizPoints,
            COALESCE(q.answered, 0) AS answered,
            COALESCE(q.correct, 0) AS correct,
            COALESCE(p.perfect, 0) AS perfect
     FROM users u
     LEFT JOIN leaderboard_overrides lo ON lo.user_id = u.id
     LEFT JOIN (
       SELECT user_id, COUNT(*) AS lessons FROM lesson_progress
       WHERE completed = 1 GROUP BY user_id
     ) l ON l.user_id = u.id
     LEFT JOIN (
       SELECT user_id, COUNT(DISTINCT lesson_id) AS exercises FROM exercise_attempts
       WHERE passed = 1 GROUP BY user_id
     ) e ON e.user_id = u.id
     LEFT JOIN (
       SELECT user_id, SUM(best) AS quizPoints, COUNT(*) AS quizzesTaken,
              SUM(bestTotal) AS answered, SUM(best) AS correct
       FROM (
         SELECT user_id, MAX(score) AS best, MAX(total) AS bestTotal
         FROM quiz_attempts GROUP BY user_id, scope, target_id
       ) GROUP BY user_id
     ) q ON q.user_id = u.id
     LEFT JOIN (
       SELECT user_id, COUNT(*) AS perfect FROM (
         SELECT user_id FROM quiz_attempts WHERE score = total
         GROUP BY user_id, scope, target_id
       ) GROUP BY user_id
     ) p ON p.user_id = u.id
     WHERE ? = '' OR lower(u.name) LIKE ? OR lower(u.email) LIKE ? OR lower(COALESCE(u.username, '')) LIKE ?
     ORDER BY u.last_seen_at DESC, u.id DESC LIMIT ? OFFSET ?`,
    term,
    pattern,
    pattern,
    pattern,
    pageSize,
    offset,
  );

  return {
    items: rows.map((row) => ({
      id: row.id,
      username: row.username ?? null,
      name: row.name,
      email: row.email,
      role: row.role,
      active: row.active === 1,
      showOnLeaderboard: Boolean(row.showOnLeaderboard),
      createdAt: row.createdAt,
      lastSeenAt: row.lastSeenAt,
      lessonsCompleted: row.lessonsCompleted,
      exercisesPassed: row.exercisesPassed,
      quizzesTaken: row.quizzesTaken,
      accuracy: row.answered ? Math.round((row.correct / row.answered) * 100) : 0,
      xp:
        row.lessonsCompleted * XP.lessonCompleted +
        row.exercisesPassed * XP.exercisePassed +
        row.quizPoints * XP.quizCorrect +
        row.perfect * XP.perfectQuizBonus,
    })),
    page,
    pageSize,
    total,
    totalPages,
  };
}

export async function adminUserDetail(id: number) {
  const user = await getUserById(id);
  if (!user) return undefined;
  const quizzes = await (await getDb()).select()
    .from(quizAttempts)
    .where(eq(quizAttempts.userId, id))
    .orderBy(desc(quizAttempts.createdAt))
    .limit(50)
    .all();
  const exercises = await rawAll(`SELECT lesson_id AS lessonId, passed, hints_used AS hintsUsed, created_at AS createdAt
       FROM exercise_attempts WHERE user_id = ? ORDER BY created_at DESC LIMIT 50`, id) as {
    lessonId: string;
    passed: number;
    hintsUsed: number;
    createdAt: number;
  }[];
  const lessons = await (await getDb()).select()
    .from(lessonProgress)
    .where(eq(lessonProgress.userId, id))
    .all();
  return {
    user: {
      ...toAuthUser(user),
      active: user.active === 1,
      lastSeenAt: user.lastSeenAt,
    },
    xp: await xpForUser(id),
    streak: await streakForUser(id),
    quizzes,
    exercises,
    lessons,
  };
}

export async function adminActivity(limit = 60) {
  return await rawAll(`SELECT a.id, a.kind, a.detail, a.created_at AS createdAt, u.name, u.email
       FROM activity a LEFT JOIN users u ON u.id = a.user_id
       ORDER BY a.created_at DESC LIMIT ?`, limit) as {
    id: number;
    kind: string;
    detail: string;
    createdAt: number;
    name: string | null;
    email: string | null;
  }[];
}

export async function pruneExpiredSessions(): Promise<void> {
  await (await getDb()).delete(sessions)
    .where(sql`expires_at < ${now()}`)
    .run();
}

/* --------------------------------------------------------------- oauth */

/**
 * Resolves a Google identity to a MahadiLabs account, creating one on first visit.
 *
 * Linking is by verified email: if someone already signed up with a password
 * using the same address, the Google identity attaches to that account instead
 * of creating a duplicate. Google is only trusted to assert the address when it
 * reports `email_verified`, and the caller enforces that before getting here.
 */
export async function upsertOauthUser(input: {
  provider: string;
  providerAccountId: string;
  email: string;
  name: string;
  image?: string | null;
}): Promise<User> {
  const stamp = now();

  const linked = await (await getDb()).select()
    .from(oauthAccounts)
    .where(
      and(
        eq(oauthAccounts.provider, input.provider),
        eq(oauthAccounts.providerAccountId, input.providerAccountId),
      ),
    )
    .get();

  if (linked) {
    const existing = await getUserById(linked.userId);
    if (existing) {
      // Keep the display name and avatar fresh on every sign-in.
      await (await getDb()).update(users)
        .set({
          name: input.name,
          image: input.image ?? existing.image,
          lastSeenAt: stamp,
        })
        .where(eq(users.id, existing.id))
        .run();
      // The operator is always admin, even if the account predates a role
      // mistake or was created before this rule existed.
      if (isAdminEmail(input.email) && existing.role !== "admin") {
        await setUserRole(existing.id, "admin");
      }
      return await getUserById(existing.id) as User;
    }
  }

  let user = await getUserByEmail(input.email);

  if (user && isPlaceholderEmail(user.email)) {
    // Placeholder email accounts can only ever be linked via the authenticated
    // "Link Google" flow on /account — never inferred from an incoming email.
    user = undefined;
  }

  if (!user) {
    // Not found means genuinely new: username-only accounts carry placeholder
    // addresses that can only ever be claimed through the authenticated
    // "Link Google" flow on /account — never inferred from an email here,
    // or anyone could sign into another member's account.
    user = await createUser({
      // The Google name/email suggests the handle; uniquified if taken.
      username: await uniqueUsername(usernameFromEmail(input.email) || "user"),
      name: input.name,
      passwordHash: "",
      image: input.image ?? null,
      email: input.email,
      // Only the operator address is ever admin — never "whoever showed up
      // first on an empty database".
      role: roleForNewAccount(input.email),
    });
  } else {
    let needsUpdate = false;
    const patch: Partial<User> = {};
    if (input.image && !user.image) {
      patch.image = input.image;
      needsUpdate = true;
    }
    if (isAdminEmail(input.email) && user.role !== "admin") {
      patch.role = "admin";
      needsUpdate = true;
    }
    if (needsUpdate) {
      await (await getDb()).update(users).set(patch).where(eq(users.id, user.id)).run();
    }
  }

  await (await getDb()).insert(oauthAccounts)
    .values({
      userId: user.id,
      provider: input.provider,
      providerAccountId: input.providerAccountId,
      email: input.email,
      createdAt: stamp,
    })
    .onConflictDoNothing()
    .run();

  await touchUser(user.id);
  return await getUserById(user.id) as User;
}

/**
 * Attaches a verified Google identity to an existing, signed-in account. This
 * is how a username-only account gains its recovery path.
 *
 * Two refusals, both deliberate:
 *  - `taken`: that Google identity already belongs to another account.
 *  - `email-conflict`: another account already uses this verified address;
 *    linking would silently merge two members, so it is refused instead.
 */
export async function linkOauthToUser(
  userId: number,
  input: {
    provider: string;
    providerAccountId: string;
    email: string;
    name: string;
    image?: string | null;
  },
): Promise<
  { ok: true } | { ok: false; reason: "taken" | "email-conflict" }
> {
  const linked = await (await getDb()).select()
    .from(oauthAccounts)
    .where(
      and(
        eq(oauthAccounts.provider, input.provider),
        eq(oauthAccounts.providerAccountId, input.providerAccountId),
      ),
    )
    .get();
  if (linked && linked.userId !== userId) return { ok: false, reason: "taken" };

  const emailOwner = await getUserByEmail(input.email);
  if (emailOwner && emailOwner.id !== userId) {
    return { ok: false, reason: "email-conflict" };
  }

  if (!linked) {
    await (await getDb()).insert(oauthAccounts)
      .values({
        userId,
        provider: input.provider,
        providerAccountId: input.providerAccountId,
        email: input.email,
        createdAt: now(),
      })
      .onConflictDoNothing()
      .run();
  }

  // The placeholder address exists only to satisfy the NOT NULL column; with a
  // verified address in hand it is replaced. A previously linked real address
  // is kept as-is.
  await promotePlaceholderEmail(userId, input.email);
  if (isAdminEmail(input.email)) await setUserRole(userId, "admin");
  return { ok: true };
}

/** True when the account can sign in with a password at all. */
export async function hasPassword(userId: number): Promise<boolean> {
  const user = await getUserById(userId);
  return Boolean(user?.passwordHash);
}

export async function linkedProviders(userId: number): Promise<string[]> {
  const rows = await (await getDb()).select({ provider: oauthAccounts.provider })
    .from(oauthAccounts)
    .where(eq(oauthAccounts.userId, userId))
    .all();
  return rows.map((row) => row.provider);
}

/* --------------------------------------------------------- notes & saves */

export async function getNote(userId: number, lessonId: string): Promise<string> {
  const row = await (await getDb()).select()
    .from(notes)
    .where(and(eq(notes.userId, userId), eq(notes.lessonId, lessonId)))
    .get();
  return row?.body ?? "";
}

/** Writing an empty note deletes it, so the notebook never fills with blanks. */
export async function saveNote(userId: number, lessonId: string, body: string): Promise<void> {
  const trimmed = body.trim();
  if (!trimmed) {
    await (await getDb()).delete(notes)
      .where(and(eq(notes.userId, userId), eq(notes.lessonId, lessonId)))
      .run();
    return;
  }
  await (await getDb()).insert(notes)
    .values({ userId, lessonId, body: trimmed, updatedAt: now() })
    .onConflictDoUpdate({
      target: [notes.userId, notes.lessonId],
      set: { body: trimmed, updatedAt: now() },
    })
    .run();
}

export async function listNotes(userId: number) {
  return await (await getDb()).select()
    .from(notes)
    .where(eq(notes.userId, userId))
    .orderBy(desc(notes.updatedAt))
    .all();
}

export type BookmarkKind = "lesson" | "reference" | "cheatsheet";

/** Returns the state after the toggle, so the caller can render immediately. */
export async function toggleBookmark(
  userId: number,
  kind: BookmarkKind,
  targetId: string,
): Promise<boolean> {
  const existing = await (await getDb()).select()
    .from(bookmarks)
    .where(
      and(
        eq(bookmarks.userId, userId),
        eq(bookmarks.kind, kind),
        eq(bookmarks.targetId, targetId),
      ),
    )
    .get();

  if (existing) {
    await (await getDb()).delete(bookmarks).where(eq(bookmarks.id, existing.id)).run();
    return false;
  }
  await (await getDb()).insert(bookmarks)
    .values({ userId, kind, targetId, createdAt: now() })
    .run();
  return true;
}

export async function isBookmarked(
  userId: number,
  kind: BookmarkKind,
  targetId: string,
): Promise<boolean> {
  return Boolean(
    await (await getDb()).select({ id: bookmarks.id })
      .from(bookmarks)
      .where(
        and(
          eq(bookmarks.userId, userId),
          eq(bookmarks.kind, kind),
          eq(bookmarks.targetId, targetId),
        ),
      )
      .get(),
  );
}

export async function listBookmarks(userId: number) {
  return await (await getDb()).select()
    .from(bookmarks)
    .where(eq(bookmarks.userId, userId))
    .orderBy(desc(bookmarks.createdAt))
    .all();
}

/* -------------------------------------------------------------- reviews */

/**
 * Files every wrong answer from a finished quiz into the review queue.
 *
 * Only lesson quizzes are queued: module and final exams draw their questions
 * from the lesson pools, so queuing those too would double-file the same card
 * under a different scope.
 */
export async function queueMissedQuestions(
  userId: number,
  lessonId: string,
  missedIndexes: number[],
): Promise<void> {
  if (!missedIndexes.length) return;
  const stamp = now();
  // Due immediately, not after box 0's ten-minute wait. A learner who has just
  // finished a quiz is the most likely person to want the corrections, and a
  // review page that reads "nothing due" straight after eight wrong answers
  // reads as broken. The ten-minute interval applies once a review is failed.
  const due = stamp;

  for (const index of missedIndexes) {
    await (await getDb()).insert(reviewItems)
      .values({
        userId,
        lessonId,
        questionIndex: index,
        box: 0,
        dueAt: due,
        lapses: 0,
        reviews: 0,
        lastResult: 0,
        createdAt: stamp,
        updatedAt: stamp,
      })
      .onConflictDoUpdate({
        target: [
          reviewItems.userId,
          reviewItems.lessonId,
          reviewItems.questionIndex,
        ],
        // Missing it again resets the ladder: this is the same lapse rule the
        // review page applies, kept consistent here.
        set: { box: 0, dueAt: due, updatedAt: stamp },
      })
      .run();
  }
}

export async function dueReviews(userId: number, limit = 20) {
  return await (await getDb()).select()
    .from(reviewItems)
    .where(and(eq(reviewItems.userId, userId), lte(reviewItems.dueAt, now())))
    .orderBy(reviewItems.dueAt)
    .limit(limit)
    .all();
}

export async function reviewStats(userId: number) {
  const all = await (await getDb()).select()
    .from(reviewItems)
    .where(eq(reviewItems.userId, userId))
    .all();
  const stamp = now();
  const next = all
    .filter((item) => item.dueAt > stamp)
    .sort((a, b) => a.dueAt - b.dueAt)[0];

  return {
    total: all.length,
    due: all.filter((item) => item.dueAt <= stamp).length,
    mastered: all.filter((item) => isMastered(item.box)).length,
    reviewsCleared: all.reduce((sum, item) => sum + item.reviews, 0),
    nextDueAt: next?.dueAt ?? null,
  };
}

/** Applies one graded review and returns the new schedule. */
export async function gradeReview(
  userId: number,
  lessonId: string,
  questionIndex: number,
  correct: boolean,
): Promise<void> {
  const stamp = now();
  const db = await getDb();
  const item = await db.select()
    .from(reviewItems)
    .where(
      and(
        eq(reviewItems.userId, userId),
        eq(reviewItems.lessonId, lessonId),
        eq(reviewItems.questionIndex, questionIndex),
      ),
    )
    .get();
  if (!item) return;

  // Ensure card is actually due (prevents replay and interval fast-forwarding)
  if (item.dueAt > stamp) return;

  const next = schedule(item, correct);
  await db.update(reviewItems)
    .set({ ...next, updatedAt: stamp })
    .where(and(eq(reviewItems.id, item.id), lte(reviewItems.dueAt, stamp)))
    .run();
}

/* --------------------------------------------------------- achievements */

export async function listAchievements(userId: number) {
  return await (await getDb()).select()
    .from(achievements)
    .where(eq(achievements.userId, userId))
    .all();
}

/**
 * Re-evaluates every badge and inserts the newly earned ones.
 *
 * Called after any progress write. Because each predicate reads a snapshot
 * rather than an event, running it twice is harmless and a badge can be added to
 * the list later and still be awarded retroactively.
 */
export async function syncAchievements(userId: number): Promise<string[]> {
  const snapshot = await progressSnapshot(userId);
  const quizzes = Object.values(snapshot.quizzes);
  const reviews = await reviewStats(userId);

  const modulesCompleted = MODULES.filter((courseModule) =>
    courseModule.lessons.every(
      (lesson) => snapshot.lessons[lesson.id]?.completed,
    ),
  ).length;

  const playgroundRuns =
    (
      await rawGet(`SELECT COUNT(*) AS n FROM activity WHERE user_id = ? AND kind = 'playground'`, userId) as { n: number } | undefined
    )?.n ?? 0;

  const stats: AchievementStats = {
    lessonsCompleted: Object.values(snapshot.lessons).filter((l) => l.completed)
      .length,
    exercisesPassed: Object.values(snapshot.exercises).filter((e) => e.passed)
      .length,
    quizzesTaken: quizzes.length,
    perfectQuizzes: quizzes.filter((q) => q.best > 0 && q.best === q.total)
      .length,
    modulesCompleted,
    finalExamPassed: Boolean(
      snapshot.quizzes["final:all"] &&
      snapshot.quizzes["final:all"].best /
        snapshot.quizzes["final:all"].total >=
        0.7,
    ),
    streak: snapshot.streak,
    xp: snapshot.xp,
    reviewsCleared: reviews.reviewsCleared,
    notesWritten: (await listNotes(userId)).length,
    playgroundRuns,
  };

  const already = new Set((await listAchievements(userId)).map((row) => row.code));
  const fresh: string[] = [];

  for (const achievement of ACHIEVEMENTS) {
    if (already.has(achievement.code)) continue;
    if (!achievement.earned(stats)) continue;
    await (await getDb()).insert(achievements)
      .values({ userId, code: achievement.code, earnedAt: now() })
      .onConflictDoNothing()
      .run();
    fresh.push(achievement.code);
  }

  return fresh;
}

export async function achievementStatsFor(userId: number) {
  return { earned: await listAchievements(userId), all: ACHIEVEMENTS };
}

/* ----------------------------------------------------------- daily goal */

export async function setDailyGoal(userId: number, goal: number): Promise<void> {
  const clamped = Math.max(1, Math.min(10, Math.round(goal)));
  await (await getDb()).update(users)
    .set({ dailyGoal: clamped })
    .where(eq(users.id, userId))
    .run();
}

/**
 * Today's activity against the daily goal. "Activity" means a completed lesson,
 * a passed exercise or a finished quiz — the three things that move XP.
 */
export async function dailyGoalProgress(userId: number) {
  const user = await getUserById(userId);
  const goal = user?.dailyGoal ?? 2;
  const row = await rawGet(`SELECT (
         (SELECT COUNT(*) FROM lesson_progress
            WHERE user_id = ? AND completed = 1
              AND date(completed_at / 1000, 'unixepoch') = date('now'))
       + (SELECT COUNT(*) FROM exercise_attempts
            WHERE user_id = ? AND passed = 1
              AND date(created_at / 1000, 'unixepoch') = date('now'))
       + (SELECT COUNT(*) FROM quiz_attempts
            WHERE user_id = ?
              AND date(created_at / 1000, 'unixepoch') = date('now'))
       ) AS n`, userId, userId, userId) as { n: number };

  const done = row?.n ?? 0;
  return {
    goal,
    done,
    met: done >= goal,
    pct: Math.min(100, (done / goal) * 100),
  };
}

/** Day-by-day activity counts for the last `days` days, for the heatmap. */
export async function activityHeatmap(userId: number, days = 119) {
  const rows = await rawAll(`SELECT day, COUNT(*) AS n FROM (
         SELECT date(created_at / 1000, 'unixepoch') AS day FROM exercise_attempts WHERE user_id = ?
         UNION ALL SELECT date(created_at / 1000, 'unixepoch') FROM quiz_attempts WHERE user_id = ?
         UNION ALL SELECT date(completed_at / 1000, 'unixepoch') FROM lesson_progress WHERE user_id = ? AND completed = 1
       ) WHERE day IS NOT NULL GROUP BY day`, userId, userId, userId) as Array<{ day: string; n: number }>;

  const counts = new Map(rows.map((row) => [row.day, row.n] as const));
  const out: Array<{ day: string; count: number }> = [];
  const today = new Date();

  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const date = new Date(today.getTime() - offset * DAY);
    const key = date.toISOString().slice(0, 10);
    out.push({ day: key, count: counts.get(key) ?? 0 });
  }
  return out;
}

/* ----------------------------------------------------------------- files */

export async function listFiles(userId: number) {
  return await (await getDb()).select()
    .from(files)
    .where(eq(files.userId, userId))
    .orderBy(desc(files.createdAt))
    .all();
}

export async function getFile(id: number) {
  return await (await getDb()).select().from(files).where(eq(files.id, id)).get();
}

/** Bytes stored by one account, for the quota check and the storage meter. */
export async function storageUsed(userId: number): Promise<number> {
  const row = await rawGet(`SELECT COALESCE(SUM(size), 0) AS total FROM files WHERE user_id = ?`, userId) as { total: number };
  return row?.total ?? 0;
}

export async function insertFile(input: {
  userId: number;
  name: string;
  mimeType: string;
  size: number;
  storageKey: string;
  kind: string;
}) {
  return await (await getDb()).insert(files)
    .values({ ...input, createdAt: now() })
    .returning()
    .get();
}

export async function deleteFileRow(id: number): Promise<void> {
  await (await getDb()).delete(files).where(eq(files.id, id)).run();
}

/** Renaming only touches metadata: the bytes on disk are keyed independently. */
export async function renameFile(id: number, name: string): Promise<void> {
  await (await getDb()).update(files).set({ name }).where(eq(files.id, id)).run();
}

/** Finds an existing file by user ID and exact filename. */
export async function findUserFileByName(userId: number, name: string) {
  return await (await getDb())
    .select()
    .from(files)
    .where(and(eq(files.userId, userId), eq(files.name, name)))
    .get();
}

/** Updates a file's storage key, size, and optionally its name. */
export async function updateFileContent(
  fileId: number,
  userId: number,
  newStorageKey: string,
  newSize: number,
  newName?: string,
): Promise<void> {
  const patch: { storageKey: string; size: number; name?: string } = {
    storageKey: newStorageKey,
    size: newSize,
  };
  if (newName) {
    patch.name = newName;
  }
  await (await getDb())
    .update(files)
    .set(patch)
    .where(and(eq(files.id, fileId), eq(files.userId, userId)))
    .run();
}

/** Lists code files (.py or kind = 'code') owned by a user for the playground file browser. */
export async function listUserCodeFiles(userId: number) {
  return await (await getDb())
    .select()
    .from(files)
    .where(
      and(
        eq(files.userId, userId),
        or(eq(files.kind, "code"), like(files.name, "%.py")),
      ),
    )
    .orderBy(desc(files.createdAt))
    .all();
}

export type FileShareView = {
  fileId: number;
  shareKey: string;
  recipientUserId: number | null;
  recipientUsername: string | null;
  recipientName: string | null;
};

/** Every explicit grant on files owned by one learner. */
export async function listFileSharesForOwner(userId: number): Promise<FileShareView[]> {
  return await rawAll(`SELECT fs.file_id AS fileId,
              fs.share_key AS shareKey,
              fs.recipient_user_id AS recipientUserId,
              u.username AS recipientUsername,
              u.name AS recipientName
         FROM file_shares fs
         INNER JOIN files f ON f.id = fs.file_id
         LEFT JOIN users u ON u.id = fs.recipient_user_id
        WHERE f.user_id = ?
        ORDER BY fs.created_at ASC`, userId) as FileShareView[];
}

export async function shareFileWithAdmin(fileId: number): Promise<void> {
  await (await getDb()).insert(fileShares)
    .values({
      fileId,
      recipientUserId: null,
      shareKey: "admin",
      createdAt: now(),
    })
    .onConflictDoNothing()
    .run();
}

export async function shareFileWithUser(
  fileId: number,
  recipientUserId: number,
): Promise<void> {
  await (await getDb()).insert(fileShares)
    .values({
      fileId,
      recipientUserId,
      shareKey: `user:${recipientUserId}`,
      createdAt: now(),
    })
    .onConflictDoNothing()
    .run();
}

/** Owners revoke by the opaque key supplied by their own share list. */
export async function revokeFileShare(fileId: number, shareKey: string): Promise<void> {
  await (await getDb()).delete(fileShares)
    .where(
      and(eq(fileShares.fileId, fileId), eq(fileShares.shareKey, shareKey)),
    )
    .run();
}

export async function fileIsSharedWithAdmin(fileId: number): Promise<boolean> {
  return Boolean(
    await (await getDb()).select({ id: fileShares.id })
      .from(fileShares)
      .where(
        and(
          eq(fileShares.fileId, fileId),
          eq(fileShares.shareKey, "admin"),
        ),
      )
      .get(),
  );
}

export async function fileIsSharedWithUser(
  fileId: number,
  recipientUserId: number,
): Promise<boolean> {
  return Boolean(
    await (await getDb()).select({ id: fileShares.id })
      .from(fileShares)
      .where(
        and(
          eq(fileShares.fileId, fileId),
          eq(fileShares.recipientUserId, recipientUserId),
        ),
      )
      .get(),
  );
}

/** The single authorisation rule used by the download endpoint and tests. */
export async function canDownloadFile(
  file: { id: number; userId: number },
  viewer: { id: number; role: "learner" | "admin" },
): Promise<boolean> {
  return (
    file.userId === viewer.id ||
    await fileIsSharedWithUser(file.id, viewer.id) ||
    (viewer.role === "admin" && await fileIsSharedWithAdmin(file.id))
  );
}

/** Files another learner deliberately shared with this signed-in account or with administrators. */
export async function listFilesSharedWithUser(
  userId: number,
  role: "learner" | "admin" = "learner",
) {
  if (role === "admin") {
    return await rawAll(`SELECT DISTINCT
                f.id,
                f.name,
                f.mime_type AS mimeType,
                f.size,
                f.kind,
                f.created_at AS createdAt,
                f.user_id AS ownerId,
                u.username AS ownerUsername,
                u.name AS ownerName
           FROM file_shares fs
           INNER JOIN files f ON f.id = fs.file_id
           INNER JOIN users u ON u.id = f.user_id
          WHERE (fs.recipient_user_id = ? OR fs.share_key = 'admin')
            AND f.user_id <> ?
          ORDER BY f.created_at DESC`, userId, userId) as Array<{
      id: number;
      name: string;
      mimeType: string;
      size: number;
      kind: string;
      createdAt: number;
      ownerId: number;
      ownerUsername: string | null;
      ownerName: string;
    }>;
  }

  return await rawAll(`SELECT DISTINCT
              f.id,
              f.name,
              f.mime_type AS mimeType,
              f.size,
              f.kind,
              f.created_at AS createdAt,
              f.user_id AS ownerId,
              u.username AS ownerUsername,
              u.name AS ownerName
         FROM file_shares fs
         INNER JOIN files f ON f.id = fs.file_id
         INNER JOIN users u ON u.id = f.user_id
        WHERE fs.recipient_user_id = ? AND f.user_id <> ?
        ORDER BY f.created_at DESC`, userId, userId) as Array<{
    id: number;
    name: string;
    mimeType: string;
    size: number;
    kind: string;
    createdAt: number;
    ownerId: number;
    ownerUsername: string | null;
    ownerName: string;
  }>;
}

export async function fileStorageSummary(userId: number) {
  const row = await rawGet(`SELECT COUNT(*) AS count, COALESCE(SUM(size), 0) AS bytes
         FROM files WHERE user_id = ?`, userId) as { count: number; bytes: number };
  return { count: row?.count ?? 0, bytes: row?.bytes ?? 0 };
}

/* ------------------------------------------------- admin: users & files */

/**
 * Only files their owners explicitly shared with the administrator group.
 * Aggregate storage totals are intentionally handled by a separate query so
 * unshared filenames never reach the admin presentation layer.
 */
export async function adminFiles(limit = 200) {
  return await (await getDb()).select({
      id: files.id,
      name: files.name,
      size: files.size,
      mimeType: files.mimeType,
      kind: files.kind,
      createdAt: files.createdAt,
      storageKey: files.storageKey,
      userId: files.userId,
      userName: users.name,
      userUsername: users.username,
    })
    .from(files)
    .innerJoin(fileShares, eq(fileShares.fileId, files.id))
    .innerJoin(users, eq(files.userId, users.id))
    .where(eq(fileShares.shareKey, "admin"))
    .orderBy(desc(files.createdAt))
    .limit(limit)
    .all();
}

export async function adminStorageTotals() {
  const row = await rawGet(`SELECT COUNT(*) AS count, COALESCE(SUM(size), 0) AS bytes FROM files`) as { count: number; bytes: number };
  const shared = await rawGet("SELECT COUNT(*) AS count FROM file_shares WHERE share_key = 'admin'") as { count: number };
  return {
    count: row?.count ?? 0,
    bytes: row?.bytes ?? 0,
    shared: shared?.count ?? 0,
  };
}

export async function recordStorageOperation(input: {
  userId?: number | null;
  operation: "upload" | "overwrite" | "delete";
  bytes?: number;
  fileId?: number | null;
  storageKey?: string | null;
}): Promise<void> {
  await (await getDb())
    .insert(storageOperationsLedger)
    .values({
      userId: input.userId ?? null,
      operation: input.operation,
      bytes: input.bytes ?? 0,
      fileId: input.fileId ?? null,
      storageKey: input.storageKey ?? null,
      createdAt: now(),
    })
    .run();
}

/**
 * Calculates total bytes uploaded across all users during the current monthly billing window.
 */
export async function monthlyUploadBytes(sinceMs?: number): Promise<number> {
  const resetInfo = getMonthlyResetInfo();
  const startMs = sinceMs ?? resetInfo.startMs;
  const row = await rawGet(`SELECT COALESCE(SUM(size), 0) AS total FROM files WHERE created_at >= ?`, startMs) as { total: number };
  return row?.total ?? 0;
}

/**
 * Counts total Class A upload mutation operations performed across all users in the current monthly window.
 * Reads from durable storage_operations_ledger so deleting a file does not erase consumed operations.
 */
export async function monthlyClassAOperationsCount(sinceMs?: number): Promise<number> {
  const resetInfo = getMonthlyResetInfo();
  const startMs = sinceMs ?? resetInfo.startMs;
  const row = await rawGet(
    `SELECT COUNT(*) AS count FROM storage_operations_ledger WHERE operation IN ('upload', 'overwrite') AND created_at >= ?`,
    startMs,
  ) as { count: number };
  if (row && row.count > 0) return row.count;
  const fileRow = await rawGet(`SELECT COUNT(*) AS count FROM files WHERE created_at >= ?`, startMs) as { count: number };
  return fileRow?.count ?? 0;
}

/**
 * Counts recent uploads by a specific user within a time window (for anti-spam rate limiting).
 * Reads from durable storage_operations_ledger so deleting files does not reset user limits.
 */
export async function recentUserUploadsCount(
  userId: number,
  windowMs = 60 * 60 * 1000,
): Promise<number> {
  const cutoff = Date.now() - windowMs;
  const row = await rawGet(
    `SELECT COUNT(*) AS count FROM storage_operations_ledger WHERE user_id = ? AND operation IN ('upload', 'overwrite') AND created_at >= ?`,
    userId,
    cutoff,
  ) as { count: number };
  if (row && row.count > 0) return row.count;
  const fileRow = await rawGet(`SELECT COUNT(*) AS count FROM files WHERE user_id = ? AND created_at >= ?`, userId, cutoff) as { count: number };
  return fileRow?.count ?? 0;
}

export type GlobalStorageStatus = {
  isExceeded: boolean;
  wouldExceed: boolean;
  isEmergencyPaused: boolean;
  isRateLimited?: boolean;
  pauseReason: string | null;
  monthlyBytes: number;
  monthlyLabel: string;
  activeBytes: number;
  activeLabel: string;
  activeCount: number;
  activePercent: number;
  classAOperationsCount: number;
  classAMaxOps: number;
  classAPercent: number;
  maxBytes: number;
  maxLabel: string;
  percentUsed: number;
  remainingBytes: number;
  remainingLabel: string;
  resetDateFormatted: string;
  resetMs: number;
  daysRemaining: number;
  backend: "cloudflare-r2" | "local-disk";
};

/**
 * Calculates real-time global storage usage vs the 9.8 GB lifetime and monthly safety threshold,
 * active storage volume, and Class A operations limit.
 */
export async function globalStorageStatus(incomingBytes = 0): Promise<GlobalStorageStatus> {
  const resetInfo = getMonthlyResetInfo();
  const monthlyBytes = await monthlyUploadBytes(resetInfo.startMs);
  const classAOps = await monthlyClassAOperationsCount(resetInfo.startMs);
  const totals = await adminStorageTotals();
  const emergencyPaused = isEmergencyStoragePaused();

  // Dual Storage Ceiling Check:
  // 1. Total currently stored active bytes reaches or exceeds 9.8 GB Lifetime Cap
  // 2. Cumulative monthly upload turnover exceeds 9.8 GB
  // 3. Class A write operations exceeds 900,000 / month
  const monthlyLimitExceeded = monthlyBytes >= MAX_GLOBAL_MONTHLY_BYTES;
  const activeLimitExceeded = totals.bytes >= MAX_GLOBAL_MONTHLY_BYTES;
  const classALimitExceeded = classAOps >= MAX_GLOBAL_MONTHLY_CLASS_A_OPS;

  const wouldExceedMonthly =
    monthlyBytes + incomingBytes >= MAX_GLOBAL_MONTHLY_BYTES;
  const wouldExceedActive =
    totals.bytes + incomingBytes >= MAX_GLOBAL_MONTHLY_BYTES;
  const wouldExceedClassA = classAOps + 1 >= MAX_GLOBAL_MONTHLY_CLASS_A_OPS;

  const isExceeded =
    emergencyPaused ||
    monthlyLimitExceeded ||
    activeLimitExceeded ||
    classALimitExceeded;
  const wouldExceed =
    emergencyPaused ||
    wouldExceedMonthly ||
    wouldExceedActive ||
    wouldExceedClassA;

  let pauseReason: string | null = null;
  if (emergencyPaused) {
    pauseReason = "Storage has been manually locked by an administrator.";
  } else if (activeLimitExceeded || wouldExceedActive) {
    pauseReason = `Data Volume Lifetime Limit (${formatBytes(MAX_GLOBAL_MONTHLY_BYTES)}) has been reached. All uploads from users and admins are blocked to protect storage capacity.`;
  } else if (monthlyLimitExceeded || wouldExceedMonthly) {
    pauseReason = `Monthly upload capacity limit (${formatBytes(MAX_GLOBAL_MONTHLY_BYTES)}) has been reached to protect free storage.`;
  } else if (classALimitExceeded || wouldExceedClassA) {
    pauseReason = `Monthly write operations limit (${MAX_GLOBAL_MONTHLY_CLASS_A_OPS.toLocaleString()} requests) reached to protect free tier.`;
  }

  // Active storage percentage vs 9.8 GB lifetime limit
  const activePercent = Math.min(100, (totals.bytes / MAX_GLOBAL_MONTHLY_BYTES) * 100);
  const volumePercent = (monthlyBytes / MAX_GLOBAL_MONTHLY_BYTES) * 100;
  const percentUsed = Math.min(100, Math.max(volumePercent, activePercent));
  const remainingBytes = Math.max(
    0,
    MAX_GLOBAL_MONTHLY_BYTES - totals.bytes,
  );

  const classAPercent = Math.min(
    100,
    (classAOps / MAX_GLOBAL_MONTHLY_CLASS_A_OPS) * 100,
  );

  return {
    isExceeded,
    wouldExceed,
    isEmergencyPaused: emergencyPaused,
    pauseReason,
    monthlyBytes,
    monthlyLabel: formatBytes(monthlyBytes),
    activeBytes: totals.bytes,
    activeLabel: formatBytes(totals.bytes),
    activeCount: totals.count,
    activePercent,
    classAOperationsCount: classAOps,
    classAMaxOps: MAX_GLOBAL_MONTHLY_CLASS_A_OPS,
    classAPercent,
    maxBytes: MAX_GLOBAL_MONTHLY_BYTES,
    maxLabel: formatBytes(MAX_GLOBAL_MONTHLY_BYTES),
    percentUsed,
    remainingBytes,
    remainingLabel: formatBytes(remainingBytes),
    resetDateFormatted: resetInfo.resetDateFormatted,
    resetMs: resetInfo.resetMs,
    daysRemaining: resetInfo.daysRemaining,
    backend: await getStorageBackendName(),
  };
}

export async function adminFilesForOwner(userId: number) {
  return await (await getDb()).select({
      id: files.id,
      name: files.name,
      size: files.size,
      mimeType: files.mimeType,
      kind: files.kind,
      createdAt: files.createdAt,
      storageKey: files.storageKey,
      userId: files.userId,
    })
    .from(files)
    .innerJoin(fileShares, eq(fileShares.fileId, files.id))
    .where(
      and(eq(files.userId, userId), eq(fileShares.shareKey, "admin")),
    )
    .orderBy(desc(files.createdAt))
    .all();
}

/**
 * The full picture for one learner, for the admin's per-user page: identity,
 * derived progress, module breakdown, review state, achievements, recent
 * attempts, aggregate storage and administrator-shared files. Assembled in one
 * place so the page stays a presentation layer without receiving private file
 * metadata.
 */
export async function adminLearnerProfile(userId: number) {
  const user = await getUserById(userId);
  if (!user) return null;

  const snapshot = await progressSnapshot(userId);
  const storage = await fileStorageSummary(userId);
  const modules = MODULES.map((courseModule) => {
    const done = courseModule.lessons.filter(
      (lesson) => snapshot.lessons[lesson.id]?.completed,
    ).length;
    return {
      id: courseModule.id,
      title: courseModule.title,
      done,
      total: courseModule.lessons.length,
      pct: Math.round((done / courseModule.lessons.length) * 100),
    };
  });

  const quizAttemptRows = await (await getDb()).select()
    .from(quizAttempts)
    .where(eq(quizAttempts.userId, userId))
    .orderBy(desc(quizAttempts.createdAt))
    .limit(20)
    .all();

  const exerciseRows = await (await getDb()).select()
    .from(exerciseAttempts)
    .where(eq(exerciseAttempts.userId, userId))
    .orderBy(desc(exerciseAttempts.createdAt))
    .limit(20)
    .all();

  const activityRows = await (await getDb()).select()
    .from(activity)
    .where(eq(activity.userId, userId))
    .orderBy(desc(activity.createdAt))
    .limit(30)
    .all();

  const sessionRows = await (await getDb()).select()
    .from(sessions)
    .where(eq(sessions.userId, userId))
    .orderBy(desc(sessions.createdAt))
    .all();

  const leaderboardOverride = await getLeaderboardOverride(userId);
  const showOnLeaderboard =
    leaderboardOverride !== null
      ? Boolean(leaderboardOverride)
      : user.role !== "admin";

  return {
    user,
    snapshot,
    modules,
    quizAttempts: quizAttemptRows,
    exerciseAttempts: exerciseRows,
    activity: activityRows,
    sessions: sessionRows,
    achievements: await listAchievements(userId),
    review: await reviewStats(userId),
    files: await adminFilesForOwner(userId),
    fileCount: storage.count,
    storageUsed: storage.bytes,
    notes: (await listNotes(userId)).length,
    bookmarks: (await listBookmarks(userId)).length,
    providers: await linkedProviders(userId),
    hasPassword: Boolean(user.passwordHash),
    dailyGoal: await dailyGoalProgress(userId),
    heatmap: await activityHeatmap(userId, 119),
    showOnLeaderboard,
  };
}

export type AdminFeedbackItem = {
  id: number;
  userId: number | null;
  userName: string | null;
  userEmail: string | null;
  userUsername: string | null;
  message: string;
  createdAt: number;
};

export async function adminFeedbackList(limit = 100): Promise<AdminFeedbackItem[]> {
  return await (await getDb()).select({
      id: feedback.id,
      userId: feedback.userId,
      userName: users.name,
      userEmail: users.email,
      userUsername: users.username,
      message: feedback.message,
      createdAt: feedback.createdAt,
    })
    .from(feedback)
    .leftJoin(users, eq(feedback.userId, users.id))
    .orderBy(desc(feedback.createdAt))
    .limit(limit)
    .all();
}

export async function adminFeedbackCount(): Promise<number> {
  const result = await (await getDb()).select({ count: count() }).from(feedback).all();
  return result[0]?.count ?? 0;
}

export async function deleteFeedbackItem(id: number): Promise<void> {
  await (await getDb()).delete(feedback).where(eq(feedback.id, id)).run();
}

/* ----------------------------------------------------------- notifications */

export type NotificationItem = {
  id: number;
  userId: number | null;
  title: string;
  message: string;
  link: string | null;
  type: string;
  version: string | null;
  createdAt: number;
  isRead: boolean;
};

const getUserNotificationsCached = cache(
  async (userId: number, limit: number): Promise<NotificationItem[]> => {
    const rows = await rawAll<{
      id: number;
      user_id: number | null;
      title: string;
      message: string;
      link: string | null;
      type: string;
      version: string | null;
      created_at: number;
      read_at: number | null;
    }>(
      `SELECT n.id, n.user_id, n.title, n.message, n.link, n.type, n.version, n.created_at, nr.read_at
       FROM notifications n
       LEFT JOIN notification_reads nr ON nr.notification_id = n.id AND nr.user_id = ?
       WHERE (n.user_id IS NULL OR n.user_id = ?)
         AND NOT EXISTS (
           SELECT 1 FROM notification_dismissals nd
           WHERE nd.notification_id = n.id AND nd.user_id = ?
         )
       ORDER BY n.created_at DESC
       LIMIT ?`,
      userId,
      userId,
      userId,
      limit,
    );

    return rows.map((r) => ({
      id: r.id,
      userId: r.user_id,
      title: r.title,
      message: r.message,
      link: r.link,
      type: r.type,
      version: r.version,
      createdAt: r.created_at,
      isRead: r.read_at !== null,
    }));
  },
);

/**
 * Returns notifications visible to the given user (global broadcast or targeted to user),
 * joined with their read state. (Cached per request).
 */
export async function getUserNotifications(
  userId: number,
  limit = 30,
): Promise<NotificationItem[]> {
  return getUserNotificationsCached(userId, limit);
}

export async function unreadNotificationCountForUser(userId: number): Promise<number> {
  const row = await rawGet(
    `SELECT COUNT(*) AS count
     FROM notifications n
     LEFT JOIN notification_reads nr ON nr.notification_id = n.id AND nr.user_id = ?
     WHERE (n.user_id IS NULL OR n.user_id = ?)
       AND NOT EXISTS (
         SELECT 1 FROM notification_dismissals nd
         WHERE nd.notification_id = n.id AND nd.user_id = ?
       )
       AND nr.read_at IS NULL`,
    userId,
    userId,
    userId,
  ) as { count: number };
  return row?.count ?? 0;
}

/**
 * Combined notification feed + unread count query.
 * Computes exact unread count across all eligible notifications independently of feed pagination.
 */
export async function getUserNotificationFeed(
  userId: number,
  limit = 20,
): Promise<{ notifications: NotificationItem[]; unreadCount: number }> {
  const notifications = await getUserNotifications(userId, limit);
  const unreadCount = await unreadNotificationCountForUser(userId);
  return { notifications, unreadCount };
}

/**
 * Fetches broadcast / public notifications for visitors who are not signed in.
 */
export async function getPublicNotifications(
  limit = 50,
): Promise<NotificationItem[]> {
  const rows = await rawAll<{
    id: number;
    user_id: number | null;
    title: string;
    message: string;
    link: string | null;
    type: string;
    version: string | null;
    created_at: number;
  }>(
    `SELECT id, user_id, title, message, link, type, version, created_at
     FROM notifications
     WHERE user_id IS NULL
     ORDER BY created_at DESC
     LIMIT ?`,
    limit,
  );

  return rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    title: r.title,
    message: r.message,
    link: r.link,
    type: r.type,
    version: r.version,
    createdAt: r.created_at,
    isRead: false,
  }));
}

/**
 * Counts unread notifications for the user (for the badge: 1, 2, 3...).
 */
export async function getUnreadNotificationCount(userId: number): Promise<number> {
  const row = await rawGet<{ count: number }>(
    `SELECT COUNT(*) AS count
     FROM notifications n
     WHERE (n.user_id IS NULL OR n.user_id = ?)
       AND NOT EXISTS (
         SELECT 1 FROM notification_dismissals nd
         WHERE nd.notification_id = n.id AND nd.user_id = ?
       )
       AND NOT EXISTS (
         SELECT 1 FROM notification_reads nr
         WHERE nr.notification_id = n.id AND nr.user_id = ?
       )`,
    userId,
    userId,
    userId,
  );
  return row?.count ?? 0;
}

/**
 * Dismisses/clears a single notification from a user's feed.
 */
export async function dismissNotification(
  userId: number,
  notificationId: number,
): Promise<void> {
  const now = Date.now();
  await Promise.all([
    rawRun(
      `INSERT INTO notification_dismissals (notification_id, user_id, dismissed_at)
       VALUES (?, ?, ?)
       ON CONFLICT(notification_id, user_id) DO NOTHING`,
      notificationId,
      userId,
      now,
    ),
    rawRun(
      `INSERT INTO notification_reads (notification_id, user_id, read_at)
       VALUES (?, ?, ?)
       ON CONFLICT(notification_id, user_id) DO NOTHING`,
      notificationId,
      userId,
      now,
    ),
  ]);
}

/**
 * Dismisses/clears all notifications currently visible to a user.
 */
export async function dismissAllNotifications(userId: number): Promise<void> {
  const now = Date.now();
  await Promise.all([
    rawRun(
      `INSERT INTO notification_dismissals (notification_id, user_id, dismissed_at)
       SELECT n.id, ?, ?
       FROM notifications n
       WHERE (n.user_id IS NULL OR n.user_id = ?)
       ON CONFLICT(notification_id, user_id) DO NOTHING`,
      userId,
      now,
      userId,
    ),
    rawRun(
      `INSERT INTO notification_reads (notification_id, user_id, read_at)
       SELECT n.id, ?, ?
       FROM notifications n
       WHERE (n.user_id IS NULL OR n.user_id = ?)
       ON CONFLICT(notification_id, user_id) DO NOTHING`,
      userId,
      now,
      userId,
    ),
  ]);
}

/**
 * Marks a single notification as read for a user.
 */
export async function markNotificationAsRead(
  userId: number,
  notificationId: number,
): Promise<void> {
  await rawRun(
    `INSERT INTO notification_reads (notification_id, user_id, read_at)
     VALUES (?, ?, ?)
     ON CONFLICT(notification_id, user_id) DO NOTHING`,
    notificationId,
    userId,
    Date.now(),
  );
}

/**
 * Marks all notifications currently visible to the user as read.
 */
export async function markAllNotificationsAsRead(userId: number): Promise<void> {
  await rawRun(
    `INSERT INTO notification_reads (notification_id, user_id, read_at)
     SELECT n.id, ?, ?
     FROM notifications n
     WHERE (n.user_id IS NULL OR n.user_id = ?)
       AND NOT EXISTS (
         SELECT 1 FROM notification_reads nr
         WHERE nr.notification_id = n.id AND nr.user_id = ?
       )`,
    userId,
    Date.now(),
    userId,
    userId,
  );
}

/**
 * Creates a notification (broadcast if userId is null, or targeted to a specific user).
 */
export async function createNotification(input: {
  userId?: number | null;
  title: string;
  message: string;
  link?: string | null;
  type?: string;
  version?: string | null;
}): Promise<number> {
  const now = Date.now();
  const db = await getDb();
  const result = await db.insert(notifications).values({
    userId: input.userId ?? null,
    title: input.title,
    message: input.message,
    link: input.link ?? null,
    type: input.type ?? "info",
    version: input.version ?? null,
    createdAt: now,
  });
  return rowsWritten(result);
}

/**
 * Admin: List all dispatched notifications with read counts.
 */
export async function adminListNotifications(limit = 100): Promise<
  Array<{
    id: number;
    userId: number | null;
    targetName: string | null;
    targetUsername: string | null;
    title: string;
    message: string;
    link: string | null;
    type: string;
    version: string | null;
    createdAt: number;
    readCount: number;
  }>
> {
  const rows = await rawAll<{
    id: number;
    user_id: number | null;
    target_name: string | null;
    target_username: string | null;
    title: string;
    message: string;
    link: string | null;
    type: string;
    version: string | null;
    created_at: number;
    read_count: number;
  }>(
    `SELECT n.id, n.user_id, u.name AS target_name, u.username AS target_username,
            n.title, n.message, n.link, n.type, n.version, n.created_at,
            (SELECT COUNT(*) FROM notification_reads nr WHERE nr.notification_id = n.id) AS read_count
     FROM notifications n
     LEFT JOIN users u ON u.id = n.user_id
     ORDER BY n.created_at DESC
     LIMIT ?`,
    limit,
  );

  return rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    targetName: r.target_name,
    targetUsername: r.target_username,
    title: r.title,
    message: r.message,
    link: r.link,
    type: r.type,
    version: r.version,
    createdAt: r.created_at,
    readCount: r.read_count,
  }));
}

/**
 * Admin: Delete a notification.
 */
export async function adminDeleteNotification(id: number): Promise<void> {
  await rawRun(`DELETE FROM notifications WHERE id = ?`, id);
}

const verifiedVersionNotifications = new Set<string>();

/**
 * Ensures a broadcast notification exists for a released version.
 * If not already dispatched, creates a broadcast notification for all learners.
 */
export async function ensureVersionNotification(entry: {
  version: string;
  title: string;
  summary: string;
  type?: string;
}): Promise<boolean> {
  if (verifiedVersionNotifications.has(entry.version)) {
    return false;
  }

  const existing = await rawGet<{ id: number }>(
    `SELECT id FROM notifications WHERE version = ?`,
    entry.version,
  );
  if (existing) {
    verifiedVersionNotifications.add(entry.version);
    return false;
  }

  await createNotification({
    title: `PyLabs ${entry.version}: ${entry.title}`,
    message: entry.summary,
    link: `/logs#${entry.version}`,
    type: "update",
    version: entry.version,
  });
  verifiedVersionNotifications.add(entry.version);
  return true;
}

/* --------------------------------------------------------- certificates */

export type CertificateIssuance = typeof certificateIssuances.$inferSelect;

export async function getCertificateIssuance(
  id: string,
): Promise<CertificateIssuance | undefined> {
  return await (await getDb())
    .select()
    .from(certificateIssuances)
    .where(eq(certificateIssuances.id, id))
    .get();
}

export async function getCertificateIssuanceForUser(
  userId: number,
): Promise<CertificateIssuance | undefined> {
  return await (await getDb())
    .select()
    .from(certificateIssuances)
    .where(eq(certificateIssuances.userId, userId))
    .get();
}

export async function issueCertificate(input: {
  userId: number;
  userName: string;
  courseId?: string;
  finalScore: number;
  passingScore?: number;
}): Promise<CertificateIssuance> {
  const db = await getDb();
  const existing = await db
    .select()
    .from(certificateIssuances)
    .where(eq(certificateIssuances.userId, input.userId))
    .get();

  if (existing) return existing;

  const id = `PQ-CERT-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const stamp = now();
  const values = {
    id,
    userId: input.userId,
    userName: input.userName,
    courseId: input.courseId ?? "pyquest-foundations",
    finalScore: input.finalScore,
    passingScore: input.passingScore ?? 80,
    issuedAt: stamp,
    revokedAt: null,
  };

  await db.insert(certificateIssuances).values(values).run();
  return values;
}



