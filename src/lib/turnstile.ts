/**
 * Cloudflare Turnstile gate for sign-in and sign-up. Opt-in: with no
 * TURNSTILE_SITE_KEY the gate is off. Once a site key is set, a missing secret,
 * a missing token, a network error or a timeout all REFUSE; it never fails open.
 */
const SITE_KEY = /^[0-9A-Za-z_-]{8,80}$/;
export const TURNSTILE_ORIGIN = "https://challenges.cloudflare.com";
const VERIFY_URL = `${TURNSTILE_ORIGIN}/turnstile/v0/siteverify`;

/** Public widget key, or undefined when unset or malformed. */
export function turnstileSiteKey(value = process.env.TURNSTILE_SITE_KEY): string | undefined {
  return value && SITE_KEY.test(value) ? value : undefined;
}

/** True when the request may continue. Never logs the token or the secret. */
export async function verifyTurnstile(token: unknown, remoteIp?: string): Promise<boolean> {
  if (!turnstileSiteKey()) return true;
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) {
    console.error(JSON.stringify({ event: "turnstile_secret_missing" }));
    return false;
  }
  if (typeof token !== "string" || token.length === 0 || token.length > 2048) return false;
  try {
    const body = new URLSearchParams({ secret, response: token });
    if (remoteIp && remoteIp !== "missing-edge-address") body.set("remoteip", remoteIp);
    const response = await fetch(VERIFY_URL, { method: "POST", body, signal: AbortSignal.timeout(4000), redirect: "error" });
    if (!response.ok) return false;
    const result = (await response.json()) as { success?: unknown };
    return result.success === true;
  } catch {
    console.error(JSON.stringify({ event: "turnstile_verify_failed" }));
    return false;
  }
}
