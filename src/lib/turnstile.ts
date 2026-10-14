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
    const response = await fetch(VERIFY_URL, { method: "POST", body, signal: AbortSignal.timeout(4000), redirect: "manual" });
    if (!response.ok) return false;
    const result = (await response.json()) as { success?: unknown; "error-codes"?: unknown };
    if (result.success === true) return true;
    // Cloudflare's fixed error vocabulary (e.g. invalid-input-secret, timeout-or-duplicate); never the token or secret.
    const codes = Array.isArray(result["error-codes"]) ? result["error-codes"].filter((c): c is string => typeof c === "string" && /^[a-z-]{1,40}$/.test(c)).slice(0, 5) : [];
    console.error(JSON.stringify({ event: "turnstile_rejected", codes }));
    return false;
  } catch {
    console.error(JSON.stringify({ event: "turnstile_verify_failed" }));
    return false;
  }
}
