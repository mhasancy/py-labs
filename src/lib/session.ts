/**
 * Session handling.
 *
 * The Express build sent a Bearer token because the preview iframe blocks all
 * browser storage. Running as a normal Next.js app removes that constraint, so
 * this port uses the better option: an httpOnly, SameSite=Lax cookie holding an
 * opaque token that maps to a row in `sessions`. Nothing about the session is
 * readable by JavaScript, and signing out deletes the row, so a leaked cookie
 * stops working immediately, something a self-contained JWT cannot offer.
 */
import "server-only";
import { redirect } from "next/navigation";
import { rawGet } from "@/db/client";
import { sessionTokenHash } from "./auth-security";
import { cookies, headers } from "next/headers";
import { describeDevice } from "./device";
import { cache } from "react";
import { getSessionUser, createSession, deleteSession } from "@/db/queries/auth";
import { setUserRole, toAuthUser, touchUser } from "@/db/queries/users";
import { isAdminEmail } from "./roles";
import {
  hashPassword,
  passwordHashNeedsUpgrade,
  verifyPassword,
} from "./password";
import type { AuthUser } from "./scoring";

export { hashPassword, passwordHashNeedsUpgrade, verifyPassword };

export const SESSION_COOKIE = process.env.NODE_ENV === "production" ? "__Host-MahadiLabs_session" : "MahadiLabs_session";
const SESSION_DAYS = 3650;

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
      const desiredRole = isAdminEmail(user.email) ? "admin" : "learner";
      if (user.role !== desiredRole) {
        await setUserRole(user.id, desiredRole);
        user.role = desiredRole;
      }
      // Throttle activity writes to at most once every 5 minutes (300s)
      // to avoid synchronous DB writes on every single page transition.
      const fiveMinutesAgo = Date.now() - 300_000;
      if (!user.lastSeenAt || user.lastSeenAt < fiveMinutesAgo) {
        await touchUser(user.id);
      }
      return toAuthUser(user);
    }
  }

  return null;
});

export const currentSessionToken = cache(async (): Promise<string | null> => {
  const store = await cookies();
  return store.get(SESSION_COOKIE)?.value ?? null;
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

export async function startSession(userId: number, verifiedPasswordHash?: string): Promise<void> {
  const token = newToken();
  const request = await headers();
  const device = describeDevice(request.get("user-agent"), {
    platform: request.get("sec-ch-ua-platform"),
    mobile: request.get("sec-ch-ua-mobile"),
    model: request.get("sec-ch-ua-model"),
  });
  await createSession(userId, token, SESSION_DAYS, verifiedPasswordHash, device);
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

/** Recovery-channel enrollment and administrative access require a fresh login within 15 minutes. */
export async function requireRecentAuthentication(next = "/account"): Promise<void> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const session = token ? await rawGet<{ created_at: number }>("SELECT created_at FROM sessions WHERE token = ? AND expires_at > ?", sessionTokenHash(token), Date.now()) : undefined;
  if (!session || session.created_at < Date.now() - 15 * 60_000) {
    redirect(`/signin?${new URLSearchParams({ next, reason: "reauthenticate" })}`);
  }
}
