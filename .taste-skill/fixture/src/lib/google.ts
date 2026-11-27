/**
 * Google sign-in, implemented directly against Google's OAuth 2.0 endpoints.
 *
 * Why not an auth library: the app already owns a session model — an opaque
 * token in an httpOnly cookie backed by a `sessions` row. Dropping in Auth.js
 * would introduce a second, parallel notion of "who is signed in", plus its own
 * cookie, adapter and callback surface. Google's authorization-code flow is
 * about eighty lines, so this file does the exchange and then hands off to the
 * same `startSession()` every password sign-in uses. One session model, one
 * place to revoke.
 *
 * Security properties worth stating plainly:
 *  - PKCE (S256) so an intercepted code cannot be redeemed.
 *  - A `state` value, checked on return, to block CSRF on the callback.
 *  - A `nonce` echoed inside the ID token, tying the token to this request.
 *  - The ID token is verified against Google's JWKS with a real signature check,
 *    not decoded and trusted.
 */
import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { createRemoteJWKSet, jwtVerify } from "jose";

const AUTH_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
const ISSUERS = ["https://accounts.google.com", "accounts.google.com"];
const JWKS = createRemoteJWKSet(
  new URL("https://www.googleapis.com/oauth2/v3/certs"),
);

// `__Host-` in production, like the session cookie: no sibling subdomain can
// plant a forged state cookie for the callback to trust.
export const GOOGLE_STATE_COOKIE = process.env.NODE_ENV === "production" ? "__Host-MahadiLabs_oauth" : "MahadiLabs_oauth";

/**
 * Binds a link-mode round trip to the session that started it. The state
 * cookie is unsigned, so matching only the user id would trust whatever a
 * planted cookie claims; the session token is known only to this browser.
 */
export function oauthLinkBinding(sessionToken: string): string {
  return createHash("sha256").update(`pylabs-oauth-link:${sessionToken}`).digest("hex");
}

export type GoogleProfile = {
  sub: string;
  email: string;
  name: string;
  picture?: string;
  emailVerified: boolean;
};

/**
 * Google sign-in is optional. Without credentials the button is simply not
 * rendered, so a fresh clone runs with password auth and no configuration.
 */
export function googleEnabled(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET,
  );
}

function credentials() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error("Google sign-in is not configured.");
  }
  return { clientId, clientSecret };
}

/** Absolute callback URL. Must match the Google console entry exactly. */
export function redirectUri(origin: string): string {
  return (
    process.env.GOOGLE_REDIRECT_URI ?? `${origin}/api/auth/google/callback`
  );
}

const base64url = (input: Buffer) => input.toString("base64url");

export function createAuthRequest(origin: string, next: string) {
  const { clientId } = credentials();
  const verifier = base64url(randomBytes(32));
  const state = base64url(randomBytes(16));
  const nonce = base64url(randomBytes(16));
  const challenge = base64url(createHash("sha256").update(verifier).digest());

  const url = new URL(AUTH_ENDPOINT);
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", redirectUri(origin));
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", state);
  url.searchParams.set("nonce", nonce);
  url.searchParams.set("code_challenge", challenge);
  url.searchParams.set("code_challenge_method", "S256");
  // Always show the account chooser: shared machines are common for learners.
  url.searchParams.set("prompt", "select_account");

  return { url: url.toString(), state, nonce, verifier, next };
}

/** Exchanges the authorization code and returns the verified Google profile. */
export async function exchangeCode(options: {
  code: string;
  verifier: string;
  nonce: string;
  origin: string;
}): Promise<GoogleProfile> {
  const { clientId, clientSecret } = credentials();

  const response = await fetch(TOKEN_ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code: options.code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri(options.origin),
      grant_type: "authorization_code",
      code_verifier: options.verifier,
    }),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Google token exchange failed (${response.status}).`);
  }

  const payload = (await response.json()) as { id_token?: string };
  if (!payload.id_token) throw new Error("Google response had no ID token.");

  const { payload: claims } = await jwtVerify(payload.id_token, JWKS, {
    audience: clientId,
    issuer: ISSUERS,
  });

  if (claims.nonce !== options.nonce) {
    throw new Error("Google ID token nonce did not match.");
  }

  const email = typeof claims.email === "string" ? claims.email : "";
  if (!email)
    throw new Error("Google account did not expose an email address.");

  return {
    sub: String(claims.sub),
    email: email.toLowerCase(),
    name:
      typeof claims.name === "string" && claims.name.trim()
        ? claims.name.trim()
        : email.split("@")[0],
    picture: typeof claims.picture === "string" ? claims.picture : undefined,
    emailVerified: claims.email_verified === true,
  };
}
