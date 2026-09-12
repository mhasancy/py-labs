/**
 * Who may hold the "admin" role.
 *
 * Exactly one account is the operator: the address in `ADMIN_EMAIL`. Every other account — password or
 * Google OAuth — gets `learner`. Manual promotions outside the configured
 * operator address are rejected and stale admin roles are demoted on use.
 *
 * Kept dependency-free and pure so the rule is trivial to unit test.
 */

export type Role = "admin" | "learner";

/** The one address allowed to be an administrator. */
export function operatorEmail(configured?: string): string {
  if (configured) return configured.trim().toLowerCase();

  const envVal = process.env.ADMIN_EMAIL;
  if (envVal) return envVal.trim().toLowerCase();

  try {
    const g = globalThis as unknown as {
      [key: symbol]: { env?: { ADMIN_EMAIL?: string } } | undefined;
    };
    const cfEnv = g[Symbol.for("__cloudflare-context__")]?.env?.ADMIN_EMAIL;
    if (cfEnv) return cfEnv.trim().toLowerCase();
  } catch {
    // Ignore runtime lookup failures outside Cloudflare
  }

  return "";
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
