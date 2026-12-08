/** Server-only sessions data access. See docs/ARCHITECTURE.md for consistency boundaries. */
import "server-only";
import { sessionTokenHash } from "@/lib/auth-security";
import { rawRun, rawAll, rawBatch, getDb, type RawStatement } from "@/db/client";
import { sessions, users } from "@/db/schema";
import type { User } from "@/lib/scoring";
import { and, eq, gt, sql } from "drizzle-orm";
import { now, DAY } from "./shared";
import { getUserById } from "./user-record";
import { isAdminEmail } from "@/lib/roles";
import type { DeviceInfo } from "@/lib/device";
import { SESSION_DAYS } from "@/lib/session-cookie";

/* --------------------------------------------------------------- sessions */

/**
 * A session unused for this long stops working, whatever its expires_at.
 * A learner session's expires_at already slides to 30 days after its last use
 * (getSessionUser), so this check matches it and only matters for a row whose
 * expires_at is wrong. last_seen_at is refreshed at most every five minutes
 * while the session is in use, so an active learner never notices; a stolen
 * cookie that sits unused dies.
 */
export const SESSION_IDLE_DAYS = SESSION_DAYS;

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
  ttlDays = SESSION_DAYS,
  verifiedPasswordHash?: string,
  device?: DeviceInfo,
): Promise<void> {
  const stamp = now();
  const user = await getUserById(userId);
  if (!user || user.active !== 1) throw new Error("Account is unavailable");
  const duration = isAdminEmail(user.email) ? Math.min(ttlDays * DAY, ADMIN_SESSION_MS) : ttlDays * DAY;
  // Device labels are display only (see lib/device.ts); the raw User-Agent is never stored.
  const created = await rawRun(`INSERT INTO sessions (token, user_id, created_at, expires_at, last_seen_at, device_name, device_type, device_os, device_browser)
    SELECT ?, id, ?, ?, ?, ?, ?, ?, ? FROM users WHERE id = ? AND active = 1
    AND (? IS NULL OR password_hash = ?)`, sessionTokenHash(token), stamp, stamp + duration, stamp,
    device?.name ?? null, device?.type ?? null, device?.os ?? null, device?.browser ?? null,
    userId, verifiedPasswordHash ?? null, verifiedPasswordHash ?? null);
  if (created !== 1) throw new Error("Credentials changed during sign-in");
}

/** Activity stamps (session and account) are written at most this often. */
const ACTIVITY_THROTTLE_MS = 300_000;

/**
 * The signed-in user for a session token, on primary. One JOIN reads the
 * session and its user (every signed-in request waits on this lookup, so two
 * sequential round trips were on its critical path). The session and account
 * activity stamps are throttled to five minutes and written in one batch. The
 * same session write slides a learner's expiry to 30 days from now, so use
 * keeps a learner signed in at no extra D1 write; an operator session keeps
 * its fixed 8-hour expiry.
 */
export async function getSessionUser(token: string): Promise<User | undefined> {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return undefined;
  const hash = sessionTokenHash(token);
  const stamp = now();
  const row = await (await getDb()).select({
    user: users,
    sessionCreatedAt: sessions.createdAt,
    // last_seen_at exists in the database (migrations own the schema) but not in the Drizzle table definition.
    sessionLastSeenAt: sql<number>`"sessions"."last_seen_at"`,
  })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(
      eq(sessions.token, hash),
      gt(sessions.expiresAt, stamp),
      sql`"sessions"."last_seen_at" > ${stamp - SESSION_IDLE_DAYS * DAY}`,
    ))
    .get();
  if (!row) return undefined;
  const { user, sessionCreatedAt, sessionLastSeenAt } = row;
  if (user.active !== 1) return undefined;
  const admin = isAdminEmail(user.email);
  if (admin && (sessionLastSeenAt <= stamp - ADMIN_IDLE_MS || sessionCreatedAt <= stamp - ADMIN_SESSION_MS)) return undefined;
  const cutoff = stamp - ACTIVITY_THROTTLE_MS;
  const touches: RawStatement[] = [];
  if (sessionLastSeenAt < cutoff) {
    touches.push(admin
      ? { sql: "UPDATE sessions SET last_seen_at = ? WHERE token = ? AND last_seen_at < ?", params: [stamp, hash, cutoff] }
      : { sql: "UPDATE sessions SET last_seen_at = ?, expires_at = ? WHERE token = ? AND last_seen_at < ?", params: [stamp, stamp + SESSION_DAYS * DAY, hash, cutoff] });
  }
  if (!user.lastSeenAt || user.lastSeenAt < cutoff) {
    touches.push({ sql: "UPDATE users SET last_seen_at = ? WHERE id = ? AND (last_seen_at IS NULL OR last_seen_at < ?)", params: [stamp, user.id, cutoff] });
  }
  if (touches.length) await rawBatch(touches);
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
  /** Null for a session created before migration 0035. */
  deviceName: string | null;
  deviceType: string | null;
  deviceOs: string | null;
  deviceBrowser: string | null;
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
    device_name: string | null;
    device_type: string | null;
    device_os: string | null;
    device_browser: string | null;
  }>(
    "SELECT token, created_at, last_seen_at, expires_at, device_name, device_type, device_os, device_browser FROM sessions WHERE user_id = ? AND expires_at > ? ORDER BY last_seen_at DESC",
    userId,
    now(),
  );

  return rows.map((r) => ({
    id: r.token.slice(0, 10),
    isCurrent: r.token === currentHash,
    createdAt: r.created_at,
    lastSeenAt: r.last_seen_at,
    expiresAt: r.expires_at,
    deviceName: r.device_name,
    deviceType: r.device_type,
    deviceOs: r.device_os,
    deviceBrowser: r.device_browser,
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
