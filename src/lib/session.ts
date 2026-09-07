/**
 * Session handling.
 *
 * The Express build sent a Bearer token because the preview iframe blocks all
 * browser storage. Running as a normal Next.js app removes that constraint, so
 * this port uses the better option: an httpOnly, SameSite=Lax cookie holding an
 * opaque token that maps to a row in `sessions`. Nothing about the session is
 * readable by JavaScript, and signing out deletes the row, so a leaked cookie
 * stops working immediately — something a self-contained JWT cannot offer.
 */
import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import {
  getSessionUser,
  createSession,
  deleteSession,
  pruneExpiredSessions,
  setUserRole,
  toAuthUser,
  touchUserConditional,
} from "./queries";
import { isAdminEmail } from "./roles";
import {
  hashPassword,
  passwordHashNeedsUpgrade,
  verifyPassword,
} from "./password";
import type { AuthUser } from "./scoring";

export { hashPassword, passwordHashNeedsUpgrade, verifyPassword };

export const SESSION_COOKIE = "MahadiLabs_session";
const SESSION_DAYS = 30;

export function newToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

/**
 * Reads the current user once per request. `cache()` memoises within a single
 * render pass, so a layout, a page and three server components can each call
 * `currentUser()` and the database is still hit only once.
 */
export const currentUser = cache(async (): Promise<AuthUser | null> => {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    const user = await getSessionUser(token);
    if (user) {
      if (user.email && isAdminEmail(user.email) && user.role !== "admin") {
        await setUserRole(user.id, "admin");
        user.role = "admin";
      }
      // Throttle activity writes to at most once every 5 minutes (300,000 ms)
      // to avoid synchronous DB writes on every single page transition.
      const nowMs = Date.now();
      const fiveMinutesAgo = nowMs - 300_000;
      if (!user.lastSeenAt || user.lastSeenAt < fiveMinutesAgo) {
        await touchUserConditional(user.id, nowMs, fiveMinutesAgo);
      }
      return toAuthUser(user);
    }
  }

  return null;
});

export async function requireUser(): Promise<AuthUser> {
  const user = await currentUser();
  if (!user) throw new Error("UNAUTHENTICATED");
  return user;
}

export async function requireAdmin(): Promise<AuthUser> {
  const user = await requireUser();
  if (user.role !== "admin") throw new Error("FORBIDDEN");
  return user;
}

/** Preserves the destination and distinguishes a first visit from a stale cookie. */
export async function signInPath(next: string): Promise<string> {
  const hadSessionCookie = (await cookies()).has(SESSION_COOKIE);
  const params = new URLSearchParams({ next });
  if (hadSessionCookie) params.set("reason", "session-expired");
  return `/signin?${params.toString()}`;
}

export async function startSession(userId: number): Promise<void> {
  await pruneExpiredSessions();
  const token = newToken();
  await createSession(userId, token, SESSION_DAYS);
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 86_400,
  });
}

export async function endSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await deleteSession(token);
  store.delete(SESSION_COOKIE);
}
