> Historical discovery/audit snapshot, preserved as evidence of earlier code. This file does not describe v1.7 configuration, current dependencies or current test results. Use the [current architecture](../ARCHITECTURE.md), [security implementation summary](../SECURITY_AUDIT_SUMMARY.md) and [testing evidence](../TESTING_EVIDENCE.md) for present decisions.

# Security Audit — PyLabs

Findings from reading every server action, route handler, session/auth module and the storage
layer, plus executed checks. Where the existing implementation is *correct*, I say so explicitly —
knowing what not to touch matters as much as knowing what to fix.

---

## Critical

### SEC-01 · Secrets exposure · Critical
**Evidence** — The uploaded archive contains `.env.local` with **live credentials**:
a Google OAuth client secret (`GOCSPX-…`), an R2 access key ID and secret access key, a Cloudflare
D1 API token (`cfut…`), plus `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_D1_DATABASE_ID` and a real admin
password. A real D1 database ID is additionally hard-coded in tracked source at
`wrangler.jsonc:10`, and a real account ID appears **uncommented** in `.env.example:45`.

**Why it matters** — These are not placeholders. Anyone with the archive can read and write the R2
bucket, read and write the D1 database (including every learner's account rows), and impersonate
the application to Google. `.gitignore` lists `.env.local`, which means it was never committed —
but it *was* shipped inside the ZIP, which bypasses that protection entirely. The admin password
in the same file is the seeded administrator's credential.

**Fix** — Two separate actions, and only the first is mine to perform:
1. **(Done in this deliverable)** `.env.local` is excluded from the working tree and from the
   release package; the D1 database ID is removed from `wrangler.jsonc`; `.env.example` carries
   placeholders only. Secrets move to `wrangler secret put` / `.dev.vars` (gitignored).
2. **(Yours — I cannot and will not do this)** Rotate all four credentials in the Cloudflare and
   Google consoles, and change the admin password. Exclusion is not rotation. Until rotated,
   treat these as public.

**Effort** Small (code) / Small (rotation) · **Breaking risk** None · **Validation** Secret-scan the
release ZIP; confirm zero matches for `GOCSPX`, `cfut`, and 32-hex account IDs.

---

### SEC-02 · Rate limiting · Critical
**Evidence** — `signIn()` (`src/app/actions/auth.ts:144`) validates with Zod, looks the user up and
calls `verifyPassword()`. There is **no attempt counter, no lockout, no delay, no IP throttle**.
The same is true of `startRecovery()` (:447) and `confirmRecovery()` (:605).
Contrast: uploads *are* limited (30/user/hour), security-question recovery *is* locked out
(`securityRecoveryLockedUntil`), and admin-assisted recovery *has* exponential cooldown. So the
codebase understands rate limiting — it simply was not applied to the front door.

**Why it matters** — Unlimited password guessing against a known username list. bcrypt cost 10 slows
an attacker to roughly 10–20 guesses/second/connection, which is not protection: a weak password
falls in hours, and concurrency multiplies that. Worse, the password policy is **6–12 characters**
(see SEC-05), so the search space is small enough that this is a realistic path to account
takeover, including the administrator's.

**Fix** — Per-identity and per-IP sliding-window limiter on `signIn`, `startRecovery`,
`confirmRecovery` and `sendRecoveryPhoneCode`. Progressive delay then temporary lock. Store counters
in D1 (a small table) or KV. Log lockouts. Never reveal whether the identifier exists.

**Effort** Medium · **Breaking risk** Low · **Validation** Automated test: N+1 failed sign-ins are
refused; a successful sign-in resets the counter.

---

### SEC-03 · SQL injection pattern · Critical
**Evidence** — `src/app/api/online/route.ts:24-27`:
```ts
sqlite.exec(
  `INSERT INTO online_heartbeats (token, last_seen_at) VALUES ('${token.replace(/'/g, "''")}', ${now})
   ON CONFLICT(token) DO UPDATE SET last_seen_at = ${now}`,
);
```
`token` is attacker-controlled (`request.json()`, unauthenticated), truncated to 64 chars and
single-quote-doubled. Every other query in the codebase is correctly parameterised — this is the
sole exception (`grep` for interpolation into `prepare`/`exec` returns only this site).

**Why it matters** — Manual quote-escaping is the classic wrong answer. It happens to hold for
ASCII single quotes here, but `exec()` executes **multiple statements**, the escaping is hand-rolled
rather than driver-provided, and the endpoint is unauthenticated. This is one refactor away from a
full injection, and it is not defensible in review. It is Critical on pattern, not because I have a
working exploit for this exact string.

**Fix** — Parameterise (`prepare(...).run(token, now, now)`), and validate the token shape
(e.g. UUID/base64url, fixed length) before use. On D1, use bound parameters. Then reconsider the
endpoint entirely per ARC-13.

**Effort** Small · **Breaking risk** None · **Validation** Test posting `'); DROP TABLE …` and
adversarial Unicode; assert it is stored as literal data or rejected.

---

## High

### SEC-04 · Unauthenticated SMS trigger · High
**Evidence** — `sendRecoveryPhoneCode()` (`src/app/actions/auth.ts:509`) takes an `identity` from an
unauthenticated form, looks up the user, generates an OTP and calls `sendSms()`. There is **no
throttle and no cooldown** on this action.

**Why it matters** — Anyone who knows a username can send that learner unlimited SMS messages. Two
concrete harms: (a) if a paid gateway is configured via `SMS_API_URL`, this is direct financial
damage; (b) it is an effective harassment vector against a specific learner. It also lets an
attacker burn the victim's legitimate codes by repeatedly issuing new ones.

**Fix** — Cooldown per user (e.g. one code per 60 s, max 5/hour) and per IP, enforced before
`generateOtp()`. Return the same neutral message regardless.

**Effort** Small · **Breaking risk** Low · **Validation** Test: second request inside the cooldown is
refused and no SMS is dispatched.

### SEC-05 · Password policy · High
**Evidence** — `tests/e2e/helpers.ts` documents the policy as "6-12 characters with a lowercase
letter, an uppercase letter, a digit and a symbol"; enforced by `passwordSchema` in `src/lib/scoring.ts`.

**Why it matters** — A **12-character maximum** is a real weakness and actively user-hostile: it
blocks password managers and passphrases, which are the two things that most improve real-world
password quality. Combined with no sign-in rate limiting (SEC-02), the effective security of an
account is low. Complexity requirements with a short cap are worse than length with no cap — this
is settled guidance (NIST SP 800-63B).

**Fix** — Minimum 10, **maximum ≥ 64** (bcrypt's own 72-byte input limit is the ceiling to respect),
drop the mandatory-symbol rule, and screen against a small common-password list. Existing passwords
keep working; only new/changed ones meet the new rule.

**Effort** Small · **Breaking risk** Low (relaxing a max never invalidates a stored hash) ·
**Validation** Unit tests on the schema; E2E signup with a 40-char passphrase.

### SEC-06 · Missing Content-Security-Policy · High
**Evidence** — `next.config.ts` sets `X-Content-Type-Options`, `Referrer-Policy` and
`Permissions-Policy`. There is **no** `Content-Security-Policy`, no `Strict-Transport-Security`,
no `X-Frame-Options`/`frame-ancestors`. Meanwhile there are **19 `dangerouslySetInnerHTML` sites**
across 10 files.

**Why it matters** — I verified those 19 sites render **first-party course content** compiled from
`content/*.json` at build time — not learner input — so there is no *known* injection path today.
But the app also loads Pyodide from a third-party CDN and executes WebAssembly, and it has a file
drive. A CSP is the control that limits the damage if any one of those assumptions is ever broken by
a future change. Absent HSTS, a first visit over HTTP is also downgrade-able.

**Fix** — CSP with `default-src 'self'`, an explicit allowance for the Pyodide CDN plus
`wasm-unsafe-eval` (Pyodide requires it), `frame-ancestors` set deliberately (note: the app is
*intentionally* embeddable in a sandboxed iframe — see the `/_next/static` CORS comment in
`next.config.ts` — so this must not be `'none'` without checking that use case), `object-src 'none'`,
`base-uri 'self'`. Add HSTS. Roll out `Content-Security-Policy-Report-Only` first.

**Effort** Medium · **Breaking risk** Medium — a wrong CSP breaks Pyodide and the playground, which
is the product's core feature · **Validation** Report-Only in staging, then enforce; E2E must prove
the playground still executes Python.

### SEC-07 · bcrypt cost on Workers · High
**Evidence** — `src/lib/password.ts` uses `bcrypt.hashSync(password, 10)` / `compareSync`, pure-JS
`bcryptjs`.

**Why it matters** — Two distinct problems. (a) **Runtime**: pure-JS bcrypt at cost 10 is roughly
50–100 ms of blocking CPU. Cloudflare Workers meter CPU time strictly; sign-in and sign-up are the
most likely requests to be killed by the limit, and the failure presents as an intermittent inability
to log in. (b) **Blocking**: `hashSync` blocks the single-threaded isolate, so one sign-in delays
every concurrent request on that isolate.

**Fix** — This is an **auth change and needs your explicit approval.** Recommended: PBKDF2-HMAC-SHA-256
via Web Crypto (`crypto.subtle`), which is natively implemented in workerd, non-blocking, and not
subject to the JS CPU penalty. Migrate lazily and non-destructively: keep verifying existing bcrypt
hashes, and transparently re-hash to PBKDF2 on the next successful sign-in. No password is
invalidated and no user action is required. If you prefer zero auth change, the fallback is to keep
bcryptjs and accept the CPU risk — I would then want a load test before go-live.

**Effort** Medium · **Breaking risk** Medium (mitigated to Low by dual-verify) · **Validation** Unit
tests proving old bcrypt hashes still verify and are upgraded in place; CPU measurement under load.

### SEC-08 · Session lifetime and rotation · High
**Evidence** — `src/lib/session.ts`: `SESSION_DAYS = 30`, cookie `maxAge` 30 days. `startSession()`
creates a new token; there is no rotation on privilege change, no idle timeout, and no per-session
metadata (IP, user agent, created-from). `changePassword()` *does* correctly delete all other
sessions — good. Sign-in does **not** rotate any pre-existing session.

**Why it matters** — A 30-day non-expiring, non-rotating session on a shared/school computer — the
stated audience — is a long window for a stolen cookie. Without session metadata, neither the
learner nor the admin can see or selectively revoke devices.

**Fix** — Keep 30 days as absolute lifetime but add a ~7-day idle timeout with sliding refresh.
Rotate the token on sign-in and on password change. Record `createdAt`, truncated IP and a coarse
user-agent per session; surface an "active devices" list with per-device revoke.

**Effort** Medium · **Breaking risk** Low · **Validation** Tests for rotation and idle expiry.

---

## Medium

### SEC-09 · CSRF posture · Medium
**Evidence** — Sessions use `SameSite=Lax`. Next.js Server Actions carry framework-level origin
checks. But `POST /api/online` is a plain route handler with no origin verification, and there is no
explicit CSRF token anywhere.

**Why it matters** — `SameSite=Lax` blocks cross-site POSTs, which covers the realistic cases, and
Server Actions add their own check — so the *practical* risk is low. It is Medium rather than Low
because the protection is entirely implicit: nothing in the codebase states or tests this
assumption, so a future route handler that mutates state will silently have no protection.

**Fix** — Add explicit `Origin`/`Sec-Fetch-Site` verification to state-changing route handlers, and
a test that documents the expectation.

**Effort** Small · **Breaking risk** Low · **Validation** Test a cross-origin POST is refused.

### SEC-10 · Upload content validation · Medium
**Evidence** — `src/lib/storage.ts` validates by **file extension** against a 60-entry allow-list and
assigns the MIME type from that extension, explicitly ignoring the browser's `Content-Type`
("The browser's Content-Type is a hint, not evidence"). Downloads are always
`Content-Disposition: attachment` with `X-Content-Type-Options: nosniff`. Object keys are random
(`Date.now().toString(36)` + 12 random bytes) and the original filename is metadata only, never a
path. Per-file 10 MB, per-user 100 MB, 30 uploads/hour, plus global monthly ceilings.

**Why it matters** — This is **mostly right, and better than typical** — I want to be clear that the
dangerous parts (path traversal, inline rendering of uploaded HTML/SVG, sniffing) are already
handled correctly. The residual gaps: (a) no magic-byte check, so a `.png` may contain anything;
(b) `.zip`/`.rar`/Office macro types (`.docm`, `.xlsm`, `.pptm`) are accepted with no scanning, and
sharing means one learner can hand another a malicious document; (c) no integration point for AV.

**Fix** — Add a magic-byte sniff for declared image types, reject on mismatch. Document the
macro/archive risk explicitly and provide a clear AV-scan integration hook (e.g. scan-on-upload via
a queue) even if no scanner is enabled by default. Consider dropping macro-enabled formats.

**Effort** Medium · **Breaking risk** Low · **Validation** Test that a renamed executable is refused.

### SEC-11 · Logging and observability · Medium
**Evidence** — `src/lib/sms.ts` logs `[sms] … to=${to} body=${body}` — a **phone number and a live
OTP in plaintext** — whenever `SMS_API_URL` is unset. This is the default configuration, and
`playwright.config.ts` deliberately relies on it. `src/lib/cloudflare-d1.ts` logs full SQL on error.
There is no structured logging, no redaction, and `wrangler.jsonc` enables no observability.

**Why it matters** — In production those console lines land in Worker logs, so anyone with log access
can read OTPs and phone numbers and take over accounts. The dev-time convenience is legitimate; the
production behaviour is not.

**Fix** — Structured logger with redaction. Gate the console SMS transport behind an explicit
non-production check and fail closed in production if no gateway is configured. Enable Workers
observability. Never log SQL parameters.

**Effort** Small · **Breaking risk** Low (E2E recovery tests read codes from stdout and must be
adapted) · **Validation** Log-scrape test asserting no OTP/phone/token appears.

### SEC-12 · Error detail leakage · Medium
**Evidence** — `requireUser()`/`requireAdmin()` throw raw `Error`. `src/lib/storage.ts` and
`cloudflare-d1.ts` surface backend messages. No `error.tsx` exists.

**Why it matters** — Unhandled errors can surface stack traces or internal identifiers; at minimum
users get a dead-end screen. Related to ARC-09.

**Fix** — Typed domain errors, central mapping, generic user-facing copy, full detail only to logs.

**Effort** Small · **Breaking risk** Low · **Validation** Assert no stack trace in production HTML.

---

## Low / Informational — and things that are already correct

### SEC-13 · Dependency posture · Low
`pnpm install --frozen-lockfile` completed with no advisories surfaced. `pnpm-workspace.yaml`
pins `esbuild: ">=0.25.0"`, which is a deliberate fix for a known esbuild advisory — good. A
scheduled `pnpm audit` in CI is the missing piece. Note `@aws-sdk/client-s3` is a large dependency
that becomes **removable** once native R2 bindings are used (SEC-14) — a dependency-surface win.

### SEC-14 · R2 access keys vs bindings · Low→High-value
`src/lib/storage.ts` authenticates to R2 with long-lived access keys over the S3 API. With a native
`BUCKET` binding, **no credential exists at all** — the binding is granted by the platform. This
deletes an entire class of secret-management risk (SEC-01) rather than mitigating it.

### Correct as implemented — do not "fix" these
- **Google OAuth** (`src/lib/google.ts`): PKCE S256, `state`, `nonce` echoed in the ID token, and
  real JWKS signature verification via `jose`. This is a textbook-correct implementation.
- **Object-level authorization** (`src/lib/queries.ts canDownloadFile`, `src/app/api/files/[id]`):
  ownership OR explicit user grant OR (admin AND explicit admin grant). **Admin role alone grants
  nothing.** Every refusal returns 404, so ids cannot be enumerated. This is stronger than most
  production code I review.
- **Admin actions** (`src/app/actions/admin.ts`): every mutation calls `requireAdmin()` first;
  self-targeting is blocked so an admin cannot lock themselves out; disabling a user immediately
  deletes their sessions rather than waiting for cookie expiry.
- **Admin-assisted recovery**: browser-bound via a hashed token, so the administrator never handles
  a secret; exponential cooldown on repeats. Genuinely well designed.
- **OTP handling**: codes stored SHA-256-hashed with a domain separator, 10-minute TTL, 5-attempt
  burn, cryptographically random generation.
- **Open-redirect guard** (`src/lib/auth-navigation.ts`): parses against a fixed origin and rejects
  `//host` and backslash forms — the right way to do it, and unit-tested.
- **Username enumeration**: sign-in returns one message for both "no such user" and "wrong
  password".
- **SQL parameterisation**: correct everywhere except SEC-03.
- **Download hardening**: forced `attachment` + `nosniff` neutralises stored-XSS from uploaded
  `.svg`/`.html`.

---

## Summary

| Severity | Count | IDs |
|---|---|---|
| Critical | 3 | SEC-01, SEC-02, SEC-03 |
| High | 5 | SEC-04 … SEC-08 |
| Medium | 4 | SEC-09 … SEC-12 |
| Low | 2 | SEC-13, SEC-14 |

The authorization model is the strongest part of this codebase and needs almost no work. The gaps
are concentrated in **secrets handling, abuse resistance (rate limiting), and production hardening
(CSP, logging)** — which is a much better position to be in than the reverse.
