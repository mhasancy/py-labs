/**
 * Pure rules for the recovery flows: phone numbers, one-time codes and
 * placeholder emails. Username and password rules live in `lib/scoring.ts`
 * alongside the Zod schemas they back.
 *
 * Node built-ins are the only imports, so both the server bundle and Vitest
 * (`tests/recovery.test.ts`) can use it directly.
 */
import { createHash, createHmac, randomInt } from "node:crypto";
import {
  PLACEHOLDER_EMAIL_SUFFIX,
  LEGACY_PLACEHOLDER_EMAIL_SUFFIX,
  isPlaceholderEmail,
} from "@/lib/scoring";

export {
  PLACEHOLDER_EMAIL_SUFFIX,
  LEGACY_PLACEHOLDER_EMAIL_SUFFIX,
  isPlaceholderEmail,
};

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
  const pepper = process.env.RECOVERY_PEPPER;
  if (process.env.NODE_ENV === "production" && (!pepper || pepper.length < 32)) throw new Error("RECOVERY_PEPPER is not configured");
  return createHmac("sha256", pepper || "development-only-recovery-pepper").update(`pylabs-otp-v2:${code}`).digest("hex");
}

/** Browser grant tokens use their own domain separator, independent of SMS codes. */
export function hashAdminRecoveryToken(token: string): string {
  return createHash("sha256")
    .update(`MahadiLabs-admin-recovery:${token}`)
    .digest("hex");
}

/**
 * Short reference the requesting browser shows its owner. An administrator
 * approves only the request whose reference the verified owner reads out, so a
 * look-alike request from another browser cannot collect the approval.
 */
export const ADMIN_RECOVERY_REFERENCE_LENGTH = 8;

export function adminRecoveryReference(tokenHash: string): string {
  const prefix = tokenHash.slice(0, ADMIN_RECOVERY_REFERENCE_LENGTH).toUpperCase();
  return `${prefix.slice(0, 4)}-${prefix.slice(4)}`;
}

/** Normalizes typed input to the stored lowercase hex prefix, or null. */
export function normalizeAdminRecoveryReference(input: string): string | null {
  const hex = input.replace(/[\s-]/g, "").toLowerCase();
  return new RegExp(`^[0-9a-f]{${ADMIN_RECOVERY_REFERENCE_LENGTH}}$`).test(hex) ? hex : null;
}

/** The reserved address standing in for "no email linked yet". */
export function placeholderEmail(username: string): string {
  return `${username.trim().toLowerCase()}${PLACEHOLDER_EMAIL_SUFFIX}`;
}

