/**
 * Anonymous, browser-bound administrator recovery grant.
 *
 * Approval by itself must not let every visitor who knows a username reset the
 * account. The browser that asks for help receives a random httpOnly token;
 * only its hash is stored with the request. Once approved, that same browser
 * can spend the grant without copying a code from an administrator.
 */
import "server-only";
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { hashAdminRecoveryToken } from "@/lib/recovery";

export const ADMIN_RECOVERY_COOKIE = "MahadiLabs_admin_recovery";
const COOKIE_DAYS = 30;

export type AdminRecoveryGrant = {
  requestId: number;
  tokenHash: string;
};

export function newAdminRecoveryGrant(): {
  token: string;
  tokenHash: string;
} {
  const token = randomBytes(32).toString("base64url");
  return { token, tokenHash: hashAdminRecoveryToken(token) };
}

export async function rememberAdminRecoveryGrant(
  requestId: number,
  token: string,
): Promise<void> {
  const store = await cookies();
  store.set(ADMIN_RECOVERY_COOKIE, `${requestId}.${token}`, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/forgot",
    maxAge: COOKIE_DAYS * 86_400,
  });
}

export async function currentAdminRecoveryGrant(): Promise<
  AdminRecoveryGrant | undefined
> {
  const store = await cookies();
  const value = store.get(ADMIN_RECOVERY_COOKIE)?.value ?? "";
  const match = /^(\d+)\.([A-Za-z0-9_-]{40,})$/.exec(value);
  if (!match) return undefined;

  const requestId = Number(match[1]);
  if (!Number.isSafeInteger(requestId) || requestId < 1) return undefined;
  return { requestId, tokenHash: hashAdminRecoveryToken(match[2]) };
}

export async function clearAdminRecoveryGrant(): Promise<void> {
  const store = await cookies();
  // Match the original path. Deleting at `/` would leave the `/forgot`
  // cookie intact in standards-compliant browsers.
  store.set(ADMIN_RECOVERY_COOKIE, "", {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/forgot",
    maxAge: 0,
  });
}
