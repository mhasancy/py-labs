/**
 * Pure rules for the recovery flows: phone numbers, one-time codes and
 * placeholder emails. Username and password rules live in `lib/scoring.ts`
 * alongside the Zod schemas they back.
 *
 * Node built-ins are the only imports, so both the server bundle and Vitest
 * (`tests/recovery.test.ts`) can use it directly.
 */
import { createHash, randomInt } from "node:crypto";

/** Placeholder domain for accounts that have not linked an email yet. */
export const PLACEHOLDER_EMAIL_SUFFIX = "@mahadi.net";
export const LEGACY_PLACEHOLDER_EMAIL_SUFFIX = "@pyquest.local";

/**
 * Normalises a phone number to digits with an optional leading +, tolerant of
 * spaces, dashes, parentheses and dots. Anything else is invalid; the caller
 * decides what message to show.
 */
export function normalizePhone(raw: string): string | null {
  const trimmed = raw.trim().replace(/^00/, "+");
  if (!/^\+?[0-9 ()\-.]+$/.test(trimmed)) return null;
  const digits = trimmed.replace(/[^0-9]/g, "");
  // E.164 caps at 15 digits; 8 is a generous floor for the shortest national
  // numbering plans.
  if (digits.length < 8 || digits.length > 15) return null;
  return `+${digits}`;
}

/** Last two digits only — enough to recognise the number, useless to an attacker. */
export function maskPhone(phone: string): string {
  const digits = phone.replace(/[^0-9]/g, "");
  return `•••••${digits.slice(-2)}`;
}

export const OTP_LENGTH = 6;
/** Ten minutes to receive and type six digits. */
export const OTP_TTL_MS = 10 * 60 * 1000;
/** Five wrong entries burn the code. */
export const OTP_MAX_ATTEMPTS = 5;

/** An administrator approval can be used by the requesting browser for 24 hours. */
export const ADMIN_APPROVAL_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * A completed/rejected admin request may be repeated after 1, 2, 4, 8…
 * minutes. The 24-hour ceiling prevents a long-lived learner from eventually
 * locking themselves out for weeks while still making repeated abuse costly.
 */
export const ADMIN_RECOVERY_COOLDOWN_BASE_MS = 60 * 1000;
export const ADMIN_RECOVERY_COOLDOWN_MAX_MS = 24 * 60 * 60 * 1000;

export function adminRecoveryCooldownMs(completedRequests: number): number {
  const exponent = Math.max(0, completedRequests - 1);
  return Math.min(
    ADMIN_RECOVERY_COOLDOWN_BASE_MS * 2 ** exponent,
    ADMIN_RECOVERY_COOLDOWN_MAX_MS,
  );
}

/** Cryptographically random six-digit code, never starting with 0 for clarity. */
export function generateOtp(): string {
  const first = String(1 + randomInt(9));
  let rest = "";
  for (let i = 1; i < OTP_LENGTH; i++) rest += String(randomInt(10));
  return first + rest;
}

/** Codes are stored hashed, like passwords — a leaked table must not leak codes. */
export function hashCode(code: string): string {
  return createHash("sha256").update(`MahadiLabs-otp:${code}`).digest("hex");
}

/** Browser grant tokens use their own domain separator, independent of SMS codes. */
export function hashAdminRecoveryToken(token: string): string {
  return createHash("sha256")
    .update(`MahadiLabs-admin-recovery:${token}`)
    .digest("hex");
}

/** The reserved address standing in for "no email linked yet". */
export function placeholderEmail(username: string): string {
  return `${username.trim().toLowerCase()}${PLACEHOLDER_EMAIL_SUFFIX}`;
}

export function isPlaceholderEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const lower = email.toLowerCase();
  return (
    lower.endsWith(PLACEHOLDER_EMAIL_SUFFIX) ||
    lower.endsWith(LEGACY_PLACEHOLDER_EMAIL_SUFFIX)
  );
}
