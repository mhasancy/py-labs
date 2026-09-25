/** Server-only sessions data access. See docs/ARCHITECTURE.md for consistency boundaries. */
import "server-only";
import { sessionTokenHash } from "@/lib/auth-security";
import { rawRun, rawGet, rawAll, getDb } from "@/db/client";
import { sessions } from "@/db/schema";
import type { User } from "@/lib/scoring";
import { eq, sql } from "drizzle-orm";
import { now, DAY } from "./shared";
import { getUserById } from "./user-record";
import { isAdminEmail } from "@/lib/roles";

/* --------------------------------------------------------------- sessions */

/**
 * A session unused for this long stops working, whatever its expires_at.
 * last_seen_at is refreshed at most every five minutes while it is in use, so
 * an active learner never notices; a stolen cookie that sits unused dies.
 * Learners must stay signed in through a month away (a 7-day idle limit was
 * removed for that reason), so the limit is well beyond it.
 */
export const SESSION_IDLE_DAYS = 90;

/**
 * The operator can read every learner's data, so a stolen operator cookie must
 * die fast: eight hours at most and thirty minutes idle. Admin mutations also
 * require a sign-in within the last 15 minutes (requireRecentAuthentication).
 */
export const ADMIN_SESSION_MS = 8 * 3_600_000;
export const ADMIN_IDLE_MS = 30 * 60_000;

export async function createSession(
  userId: number,
  token: string,
  ttlDays = 3650,
  verifiedPasswordHash?: string,
): Promise<void> {
  const stamp = now();
  const user = await getUserById(userId);
  if (!user || user.active !== 1) throw new Error("Account is unavailable");
  const duration = isAdminEmail(user.email) ? Math.min(ttlDays * DAY, ADMIN_SESSION_MS) : ttlDays * DAY;
  const created = await rawRun(`INSERT INTO sessions (token, user_id, created_at, expires_at, last_seen_at)
    SELECT ?, id, ?, ?, ? FROM users WHERE id = ? AND active = 1
    AND (? IS NULL OR password_hash = ?)`, sessionTokenHash(token), stamp, stamp + duration, stamp, userId, verifiedPasswordHash ?? null, verifiedPasswordHash ?? null);
  if (created !== 1) throw new Error("Credentials changed during sign-in");
}

export async function getSessionUser(token: string): Promise<User | undefined> {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return undefined;
  const hash = sessionTokenHash(token);
  const row = await rawGet<{ user_id: number; created_at: number; last_seen_at: number }>(
    "SELECT user_id, created_at, last_seen_at FROM sessions WHERE token = ? AND expires_at > ? AND last_seen_at > ?",
    hash, now(), now() - SESSION_IDLE_DAYS * DAY);
  if (!row) return undefined;
  const user = await getUserById(row.user_id);
  if (!user || user.active !== 1) return undefined;
  if (isAdminEmail(user.email) && (row.last_seen_at <= now() - ADMIN_IDLE_MS || row.created_at <= now() - ADMIN_SESSION_MS)) return undefined;
  if (row.last_seen_at < now() - 300_000) await rawRun("UPDATE sessions SET last_seen_at = ? WHERE token = ? AND last_seen_at < ?", now(), hash, now() - 300_000);
  return user;
}

export async function deleteSession(token: string): Promise<void> {
  await (await getDb()).delete(sessions).where(eq(sessions.token, sessionTokenHash(token))).run();
}

export async function deleteSessionsForUser(userId: number): Promise<void> {
  await (await getDb()).delete(sessions).where(eq(sessions.userId, userId)).run();
}

export type UserSessionInfo = {
  id: string;
  isCurrent: boolean;
  createdAt: number;
  lastSeenAt: number;
  expiresAt: number;
};

export async function getActiveSessionsForUser(
  userId: number,
  currentToken?: string,
): Promise<UserSessionInfo[]> {
  const currentHash =
    currentToken && /^[A-Za-z0-9_-]{43}$/.test(currentToken)
      ? sessionTokenHash(currentToken)
      : null;

  const rows = await rawAll<{
    token: string;
    created_at: number;
    last_seen_at: number;
    expires_at: number;
  }>(
    "SELECT token, created_at, last_seen_at, expires_at FROM sessions WHERE user_id = ? AND expires_at > ? ORDER BY last_seen_at DESC",
    userId,
    now(),
  );

  return rows.map((r) => ({
    id: r.token.slice(0, 10),
    isCurrent: r.token === currentHash,
    createdAt: r.created_at,
    lastSeenAt: r.last_seen_at,
    expiresAt: r.expires_at,
  }));
}

export async function deleteOtherSessionsForUser(
  userId: number,
  currentToken: string,
): Promise<number> {
  if (!/^[A-Za-z0-9_-]{43}$/.test(currentToken)) return 0;
  const currentHash = sessionTokenHash(currentToken);
  return await rawRun(
    "DELETE FROM sessions WHERE user_id = ? AND token != ?",
    userId,
    currentHash,
  );
}

export async function pruneExpiredSessions(): Promise<void> {
  await (await getDb()).delete(sessions)
    .where(sql`expires_at < ${now()} OR last_seen_at < ${now() - SESSION_IDLE_DAYS * DAY}`)
    .run();
}
