/** Server-only sessions data access. See docs/ARCHITECTURE.md for consistency boundaries. */
import "server-only";
import { sessionTokenHash } from "@/lib/auth-security";
import { rawRun, rawGet, getDb } from "@/db/client";
import { sessions } from "@/db/schema";
import { isAdminEmail } from "@/lib/roles";
import type { User } from "@/lib/scoring";
import { eq, sql } from "drizzle-orm";
import { now, DAY } from "./shared";
import { getUserById } from "./user-record";

/* --------------------------------------------------------------- sessions */

export async function createSession(
  userId: number,
  token: string,
  ttlDays = 30,
  verifiedPasswordHash?: string,
): Promise<void> {
  const stamp = now();
  const user = await getUserById(userId);
  if (!user || user.active !== 1) throw new Error("Account is unavailable");
  const duration = isAdminEmail(user.email) ? Math.min(ttlDays * DAY, 8 * 3_600_000) : ttlDays * DAY;
  const created = await rawRun(`INSERT INTO sessions (token, user_id, created_at, expires_at, last_seen_at)
    SELECT ?, id, ?, ?, ? FROM users WHERE id = ? AND active = 1
    AND (? IS NULL OR password_hash = ?)`, sessionTokenHash(token), stamp, stamp + duration, stamp, userId, verifiedPasswordHash ?? null, verifiedPasswordHash ?? null);
  if (created !== 1) throw new Error("Credentials changed during sign-in");
}

export async function getSessionUser(token: string): Promise<User | undefined> {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return undefined;
  const hash = sessionTokenHash(token);
  const row = await rawGet<{ user_id: number; created_at: number; last_seen_at: number }>(
    "SELECT user_id, created_at, last_seen_at FROM sessions WHERE token = ? AND expires_at > ? AND last_seen_at > ?", hash, now(), now() - 7 * DAY);
  if (!row) return undefined;
  const user = await getUserById(row.user_id);
  if (!user || user.active !== 1) return undefined;
  if (isAdminEmail(user.email) && (row.last_seen_at <= now() - 30 * 60_000 || row.created_at <= now() - 8 * 3_600_000)) return undefined;
  if (row.last_seen_at < now() - 300_000) await rawRun("UPDATE sessions SET last_seen_at = ? WHERE token = ? AND last_seen_at < ?", now(), hash, now() - 300_000);
  return user;
}

export async function deleteSession(token: string): Promise<void> {
  await (await getDb()).delete(sessions).where(eq(sessions.token, sessionTokenHash(token))).run();
}

export async function deleteSessionsForUser(userId: number): Promise<void> {
  await (await getDb()).delete(sessions).where(eq(sessions.userId, userId)).run();
}

export async function pruneExpiredSessions(): Promise<void> {
  await (await getDb()).delete(sessions)
    .where(sql`expires_at < ${now()}`)
    .run();
}
