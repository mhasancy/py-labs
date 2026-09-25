/** Server-only auth data access. See docs/ARCHITECTURE.md for consistency boundaries. */
import "server-only";
import { rawRun, getDb, rawGet, runAtomic, rawAll, rowsWritten } from "@/db/client";
import { recoveryCodes, phoneVerificationCodes, securityQuestions, securityRecoveryLimits, adminRecoveryRequests, oauthAccounts, users } from "@/db/schema";
import { usernameFromEmail } from "@/lib/scoring";
import { ADMIN_RECOVERY_REFERENCE_LENGTH, adminRecoveryCooldownMs, isPlaceholderEmail } from "@/lib/recovery";
import { isAdminEmail, roleForNewAccount } from "@/lib/roles";
import type { User } from "@/lib/scoring";
import { eq, desc, and } from "drizzle-orm";
import { now } from "./shared";
import { getUserById, setUserRole, getUserByEmail, createUser, uniqueUsername, touchUser, promotePlaceholderEmail } from "./users";

/* --------------------------------------------------------- recovery codes */

export async function createRecoveryCode(
  userId: number,
  codeHash: string,
  ttlMs: number,
): Promise<void> {
  const stamp = now();
  await rawRun(`INSERT INTO recovery_codes (user_id, code_hash, attempts, created_at, expires_at, used_at)
    VALUES (?, ?, 0, ?, ?, NULL) ON CONFLICT(user_id) DO UPDATE SET code_hash = excluded.code_hash,
    attempts = 0, created_at = excluded.created_at, expires_at = excluded.expires_at, used_at = NULL`, userId, codeHash, stamp, stamp + ttlMs);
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

export async function countRecoveryAttempt(id: number, legacyAttempts?: number): Promise<void> {
  void legacyAttempts; // Backward-compatible signature; callers never control the stored count.
  await rawRun("UPDATE recovery_codes SET attempts = attempts + 1 WHERE id = ? AND used_at IS NULL AND attempts < 5 AND expires_at > ?", id, now());
}

/* ---------------------------------------------- profile phone verification */

export async function createPhoneVerificationCode(
  userId: number,
  phone: string,
  codeHash: string,
  ttlMs: number,
): Promise<void> {
  const stamp = now();
  await rawRun(`INSERT INTO phone_verification_codes (user_id, phone, code_hash, attempts, created_at, expires_at, used_at)
    VALUES (?, ?, ?, 0, ?, ?, NULL) ON CONFLICT(user_id) DO UPDATE SET phone = excluded.phone, code_hash = excluded.code_hash,
    attempts = 0, created_at = excluded.created_at, expires_at = excluded.expires_at, used_at = NULL`, userId, phone, codeHash, stamp, stamp + ttlMs);
}

export async function findPhoneVerificationCode(userId: number) {
  return await (await getDb()).select()
    .from(phoneVerificationCodes)
    .where(eq(phoneVerificationCodes.userId, userId))
    .orderBy(desc(phoneVerificationCodes.createdAt))
    .get();
}

export async function countPhoneVerificationAttempt(id: number, legacyAttempts?: number): Promise<void> {
  void legacyAttempts;
  await rawRun("UPDATE phone_verification_codes SET attempts = attempts + 1 WHERE id = ? AND used_at IS NULL AND attempts < 5 AND expires_at > ?", id, now());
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

/** Wrong pairs allowed before the first lock. */
export const SECURITY_MAX_ATTEMPTS = 5;
const SECURITY_LOCK_BASE_MS = 15 * 60 * 1000;
const SECURITY_LOCK_MAX_MS = 30 * 86_400_000;

export async function securityRecoveryLockedUntil(userId: number): Promise<number | null> {
  const row = await (await getDb()).select()
    .from(securityRecoveryLimits)
    .where(eq(securityRecoveryLimits.userId, userId))
    .get();
  return row?.lockedUntil && row.lockedUntil > now() ? row.lockedUntil : null;
}

/**
 * Records a wrong pair and returns whether the account is now locked. Failures
 * add up until a successful recovery or re-enrollment clears them, and each
 * wrong pair from the fifth on doubles the lock (15 minutes, capped at 30
 * days). A lock that simply resets every window would allow a steady stream
 * of guesses against low-entropy answers forever.
 */
export async function countSecurityRecoveryFailure(userId: number): Promise<boolean> {
  const stamp = now();
  // SET expressions read the row as it was before this update.
  const row = await rawGet<{ attempts: number }>(`INSERT INTO security_recovery_limits (user_id, attempts, window_started_at, locked_until)
    VALUES (?, 1, ?, NULL) ON CONFLICT(user_id) DO UPDATE SET
    attempts = attempts + 1,
    locked_until = CASE WHEN attempts + 1 >= ? THEN ? + MIN(?, ? * (1 << MIN(attempts + 1 - ?, 20))) ELSE NULL END,
    window_started_at = excluded.window_started_at
    RETURNING attempts`, userId, stamp,
    SECURITY_MAX_ATTEMPTS, stamp, SECURITY_LOCK_MAX_MS, SECURITY_LOCK_BASE_MS, SECURITY_MAX_ATTEMPTS);
  return (row?.attempts ?? 0) >= SECURITY_MAX_ATTEMPTS;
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
  if (current.status === "pending") {
    // The newest requesting browser owns a pending request. Anyone can submit
    // one for a username, so an earlier look-alike must not lock the real owner
    // out; approval is bound to the reference the verified owner reads out.
    const superseded = await rawGet<{ id: number }>(`UPDATE admin_recovery_requests
      SET request_token_hash = ?, created_at = ?
      WHERE id = ? AND user_id = ? AND status = 'pending'
      RETURNING id`, requestTokenHash, now(), current.requestId, userId);
    if (superseded) return { id: superseded.id, created: true, status: "pending" };
    const active = await activeAdminRecoveryState(userId);
    return { id: active.requestId!, created: false, status: active.status };
  }
  if (current.status === "approved") {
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
  const row = await rawGet<{ id: number }>(`INSERT INTO admin_recovery_requests
    (user_id, status, attempts, request_token_hash, created_at) VALUES (?, 'pending', 0, ?, ?)
    ON CONFLICT DO NOTHING RETURNING id`, userId, requestTokenHash, now());
  if (row) return { id: row.id, created: true, status: "pending" };
  const active = await activeAdminRecoveryState(userId);
  return { id: active.requestId!, created: false, status: active.status };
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

/**
 * Approves a pending request only when `referencePrefix` (the normalized
 * reference the owner read out) still matches its requesting browser. A newer
 * request from another browser changes the reference and fails this check.
 */
export async function approveAdminRecoveryRequest(
  requestId: number,
  adminId: number,
  ttlMs: number,
  referencePrefix: string,
): Promise<boolean> {
  const stamp = now();
  const result = await rawRun(`UPDATE admin_recovery_requests
       SET status = 'approved', code_hash = NULL, attempts = 0,
           reviewed_at = ?, reviewed_by = ?, expires_at = ?, used_at = NULL
       WHERE id = ? AND status = 'pending'
         AND request_token_hash IS NOT NULL
         AND substr(request_token_hash, 1, ?) = ?
         AND EXISTS (
           SELECT 1 FROM users
           WHERE users.id = admin_recovery_requests.user_id AND users.active = 1
         )`, stamp, adminId, stamp + ttlMs, requestId, ADMIN_RECOVERY_REFERENCE_LENGTH, referencePrefix);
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

/** Whether this browser's grant is the one attached to the pending request. */
export async function adminRecoveryPendingGrantMatches(
  requestId: number,
  userId: number,
  requestTokenHash: string,
): Promise<boolean> {
  const row = await rawGet<{ id: number }>(`SELECT id FROM admin_recovery_requests
       WHERE id = ? AND user_id = ? AND status = 'pending' AND request_token_hash = ?`,
  requestId, userId, requestTokenHash);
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

/* --------------------------------------------------------------- oauth */

/**
 * Resolves a Google identity to a MahadiLabs account, creating one on first visit.
 *
 * The caller checks Google's verified-email assertion. An existing password
 * account is never implicitly linked by email: the learner must sign in and
 * explicitly attach that provider through linkOauthToUser. A returning provider
 * identity keeps its existing account ownership.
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
      if (isAdminEmail(existing.email) && !isAdminEmail(input.email)) throw new Error("Operator OAuth email no longer matches");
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

  if (isPlaceholderEmail(input.email)) throw new Error("Reserved email cannot be an OAuth identity");
  // Even a verified mailbox does not prove ownership of an existing password ID.
  // Existing accounts must explicitly use Link Google while authenticated.
  if (await getUserByEmail(input.email)) throw new Error("Sign in to your existing account before linking Google");
  const user = await createUser({
    username: await uniqueUsername(usernameFromEmail(input.email) || "user"),
    name: input.name, passwordHash: "", image: input.image ?? null,
    email: input.email, role: roleForNewAccount(input.email),
  });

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

  const attached = await rawGet<{ user_id: number }>("SELECT user_id FROM oauth_accounts WHERE provider = ? AND provider_account_id = ?", input.provider, input.providerAccountId);
  if (attached?.user_id !== user.id) throw new Error("OAuth identity was concurrently linked");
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

  const attached = await rawGet<{ user_id: number }>("SELECT user_id FROM oauth_accounts WHERE provider = ? AND provider_account_id = ?", input.provider, input.providerAccountId);
  if (attached?.user_id !== userId) return { ok: false, reason: "taken" };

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

export { createSession, getSessionUser, deleteSession, deleteSessionsForUser, pruneExpiredSessions } from "./sessions";
