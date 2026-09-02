/**
 * Who may hold the "admin" role.
 *
 * Exactly one account is the operator: the address in `ADMIN_EMAIL`. Every other account — password or
 * Google OAuth — gets `learner` unless an admin manually promotes them
 * via `/admin/users/[id]`.
 *
 * Kept dependency-free and pure so the rule is trivial to unit test.
 */

export type Role = "admin" | "learner";

/** The one address allowed to be an administrator. */
export function operatorEmail(configured?: string): string {
  return (configured ?? process.env.ADMIN_EMAIL ?? "")
    .trim()
    .toLowerCase();
}

export function isAdminEmail(email: string, configured?: string): boolean {
  const operator = operatorEmail(configured);
  return Boolean(operator) && email.trim().toLowerCase() === operator;
}

/**
 * The role a freshly created account gets. Only the operator address ever
 * starts as admin; everyone else is a learner, no matter how empty the
 * database is.
 */
export function roleForNewAccount(email: string, configured?: string): Role {
  return isAdminEmail(email, configured) ? "admin" : "learner";
}
