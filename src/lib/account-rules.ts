/**
 * The username, e-mail placeholder and password rules the forms show and the
 * server enforces. No schema library here: every form loads this file, and the
 * schemas built from it (scoring.ts) stay on the server.
 */

/**
 * Username rules.
 *
 * The username IS the login ID, so it stays conservative and typed easily:
 * lowercase letters, digits, dots, hyphens and underscores, starting with a
 * letter, 4–15 long.
 */
export const USERNAME_MIN = 4;
export const USERNAME_MAX = 15;
export const USERNAME_PATTERN = /^[a-z][a-z0-9._-]{3,14}$/;

export const normalizeUsername = (raw: string): string =>
  raw.trim().toLowerCase();

/** Handle suggestion from a Google address; empty when nothing usable remains. */
export const usernameFromEmail = (email: string): string => {
  const base = normalizeUsername(email)
    .split("@")[0]
    .replace(/[^a-z0-9._-]/g, "");
  return base.length >= USERNAME_MIN ? base.slice(0, USERNAME_MAX) : "";
};

/** Placeholder domain for accounts that have not linked an email yet. */
export const PLACEHOLDER_EMAIL_SUFFIX = "@accounts.invalid";
export const LEGACY_PLACEHOLDER_EMAIL_SUFFIX = "@pylabs.local";

export function isPlaceholderEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const lower = email.toLowerCase();
  return (
    lower.endsWith(PLACEHOLDER_EMAIL_SUFFIX) ||
    lower.endsWith(LEGACY_PLACEHOLDER_EMAIL_SUFFIX)
  );
}

/**
 * Password policy: 8–64 characters with at least one lowercase letter, one
 * uppercase letter, one digit and one symbol. The rules live here as data so
 * the same list drives server validation AND the colour-coded checklist in the
 * sign-up form, they cannot drift apart.
 */
export type PasswordRule = { label: string; test: (pw: string) => boolean };

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 64;

export const PASSWORD_RULES: PasswordRule[] = [
  {
    label: "Between 8 and 64 characters",
    test: (pw) => pw.length >= PASSWORD_MIN && pw.length <= PASSWORD_MAX,
  },
  { label: "At least 1 lowercase letter", test: (pw) => /[a-z]/.test(pw) },
  { label: "At least 1 uppercase letter", test: (pw) => /[A-Z]/.test(pw) },
  { label: "At least 1 digit", test: (pw) => /[0-9]/.test(pw) },
  {
    label: "At least 1 symbol",
    test: (pw) => /[^A-Za-z0-9]/.test(pw),
  },
];

/** Every rule the password currently fails, in display order. */
export function passwordFailedRules(pw: string): PasswordRule[] {
  return PASSWORD_RULES.filter((rule) => !rule.test(pw));
}
