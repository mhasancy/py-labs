# Authentication & Security Specification

## 1. Authentication Model & Sessions

PyLabs implements a server-authoritative, opaque session token architecture rather than stateless JWTs.

### Why Opaque Sessions Over JWTs:
1. **Instant Revocation**: When a session is revoked (upon logout, password change, account deactivation, or admin action), deleting the corresponding row in the `sessions` table revokes access immediately across all edge locations. A signed JWT cannot be reliably revoked without maintaining an edge-wide blocklist.
2. **Zero Client Storage Leakage**: The session token is stored in an `httpOnly`, `SameSite=Lax`, `Secure` cookie named `MahadiLabs_session`. Client-side JavaScript cannot read or exfiltrate the token.
3. **Memoized Request Resolution**: `currentUser()` wraps user lookup with React's `cache()`. Even if multiple server components, layouts, and page headers invoke `currentUser()`, the database query is executed only once per HTTP request.
4. **Throttled Activity Touches**: `currentUser()` updates the user's `lastSeenAt` timestamp at most once every 5 minutes (300 seconds). This eliminates synchronous `UPDATE users SET lastSeenAt` writes on every intra-site link click, keeping page navigations completely read-only on the database layer.

```mermaid
sequenceDiagram
    autonumber
    actor User as Learner / Admin
    participant Next as Next.js Server (Edge Worker)
    participant D1 as Cloudflare D1 (Database)

    User->>Next: POST /actions/auth (signin with credentials)
    Next->>D1: Fetch user & password hash
    Next->>Next: Verify PBKDF2 (or legacy bcrypt)
    Note over Next: If legacy bcrypt: auto-upgrade hash in D1
    Next->>D1: Insert new row into 'sessions' table
    Next-->>User: Set-Cookie: MahadiLabs_session=<token>; HttpOnly; Secure; SameSite=Lax
    
    User->>Next: GET /dashboard (Cookie: MahadiLabs_session=<token>)
    Next->>D1: Query 'sessions' JOIN 'users'
    Next->>Next: Memoize via React cache()
    Next-->>User: 200 OK (Rendered Dashboard)
```

---

## 2. Password Hashing & Dual-Verification Migration (`src/lib/password.ts`)

To ensure optimal execution performance and prevent edge worker CPU timeout failures, password hashing was migrated from pure-JavaScript bcrypt to native **Web Crypto PBKDF2-SHA256**.

### 2.1 The Worker CPU Constraint
* Pure-JavaScript `bcryptjs` requires 50-100 ms of continuous CPU execution per password check. Cloudflare Workers enforce a strict CPU time ceiling on standard tiers.
* Web Crypto PBKDF2-SHA256 executes in native C++ bindings within the `workerd` runtime, completing in under ~2 ms of metered CPU time while providing strong cryptographic security.

### 2.2 Hash Format Specification
```
pbkdf2_sha256$<iterations>$<salt_b64>$<hash_b64>
```
* **Algorithm**: PBKDF2 with HMAC-SHA256
* **Iterations**: 25,000 (tuned for security and sub-millisecond edge execution)
* **Salt**: 16 cryptographically random bytes via `crypto.getRandomValues`
* **Derived Key Length**: 32 bytes (256 bits)

### 2.3 Transparent Dual Verification & Upgrade Path
When a user logs in:
1. `verifyPassword(plain, storedHash)` checks whether the hash starts with `pbkdf2_sha256$`.
2. If yes, it verifies the credentials using Web Crypto PBKDF2.
3. If no (it is a legacy `$2a$` or `$2b$` bcrypt hash), it verifies using `bcryptjs`.
4. If the bcrypt verification succeeds, `passwordHashNeedsUpgrade(storedHash)` returns `true`.
5. The login action immediately hashes the plaintext password using PBKDF2 and updates the database row in the background.

```ts
// Transparent upgrade on sign-in
if (passwordHashNeedsUpgrade(user.passwordHash)) {
  const newHash = await hashPassword(password);
  await updatePasswordHash(user.id, newHash);
}
```

---

## 3. Role-Based Access Control (RBAC) & Single Admin

PyLabs enforces a two-tier role model: `'learner'` and `'admin'`.

### 3.1 Strict `ADMIN_EMAIL` Enforcement (`src/lib/roles.ts`)
* In previous legacy releases, an empty database granted the `'admin'` role to whichever user signed in first. This was a critical vulnerability.
* **Current Invariant**: Order of arrival is completely irrelevant. An account is granted `'admin'` status **only if** its normalized email address exactly matches the configured `ADMIN_EMAIL` environment variable:
  ```ts
  export function roleForNewAccount(email: string, adminEmailConfig?: string): "learner" | "admin" {
    return isAdminEmail(email, adminEmailConfig) ? "admin" : "learner";
  }
  ```
* In production, `ADMIN_EMAIL` must be set explicitly via Wrangler secrets (`wrangler secret put ADMIN_EMAIL`).

### 3.2 Authorization Guards
* `requireUser()`: Asserts that a valid session exists. Throws `UNAUTHENTICATED`.
* `requireAdmin()`: Asserts that a valid session exists AND `user.role === 'admin'`. Throws `FORBIDDEN`.

---

## 4. Multi-Tier Account Recovery Framework

Because learners may forget passwords without an active email service configured, PyLabs provides a robust 3-tier recovery architecture:

```mermaid
flowchart TD
    Start["Learner clicks 'Forgot Password'"] --> Choice{"Select Recovery Method"}
    
    Choice -->|"Method 1: SMS OTP"| SMS["Enter Phone Number → Receive 6-Digit SMS Code"]
    SMS --> SMS_Verify{"Valid within 10 min & <3 attempts?"}
    SMS_Verify -->|Yes| Reset1["Reset Password"]
    SMS_Verify -->|No (3 failures)| Burn["Burn OTP Code & Lock"]

    Choice -->|"Method 2: Security Questions"| SQ["Answer 2 Pre-Configured Questions"]
    SQ --> SQ_Verify{"Both Answers Match?"}
    SQ_Verify -->|Yes| Reset2["Reset Password"]
    SQ_Verify -->|Wrong (5 attempts)| Lockout["Temporary Account Lockout (15 min)"]

    Choice -->|"Method 3: Admin Assistance"| AdminReq["Submit In-App Reset Request"]
    AdminReq --> Operator["Admin Reviews in /admin/recovery"]
    Operator -->|Approved| Grant["Browser-Bound One-Time Reset Grant"]
    Grant --> Reset3["Reset Password"]
```

### 4.1 Tier 1: SMS One-Time Passcode (OTP)
* User must have previously linked and verified a phone number on `/account`.
* A 6-digit random code is generated, hashed with SHA-256, and stored in `recovery_codes`. The plaintext is sent via SMS gateway (`src/lib/sms.ts`).
* Codes expire after 10 minutes.
* After 3 wrong attempts, the code is permanently burned (`used_at` set) to prevent brute-forcing.

### 4.2 Tier 2: Security Questions
* Users configure answers to two security questions in `/account`.
* Answers are normalized (trimmed, lowercased) and hashed with SHA-256 before storage (`security_questions`).
* Brute-force protection: `security_recovery_limits` tracks failed attempts. 5 failed attempts locks the user out for 15 minutes.

### 4.3 Tier 3: Admin-Assisted Reset Grants
* If a user has no phone or security questions, they submit an assisted reset request from the login screen.
* The request is created with status `'pending'` in `admin_recovery_requests`. A secure random token is stored in the learner's browser session.
* An administrator reviews the request at `/admin/recovery` and clicks "Approve".
* The learner refreshes their browser. The server verifies the cryptographic token, proves the request was approved, and allows setting a new password. No plaintext passwords or codes are ever passed between humans.

---

## 5. HTTP Security Headers & Sandboxing

Configured in `next.config.ts`:

1. **`X-Content-Type-Options: nosniff`**: Prevents MIME-type sniffing across all routes.
2. **`Referrer-Policy: strict-origin-when-cross-origin`**: Protects user privacy during external navigation.
3. **`Permissions-Policy: camera=(), microphone=(), geolocation=()`**: Disables unneeded hardware features.
4. **`Cache-Control: private, no-cache, no-store, max-age=0, must-revalidate`**: Applied to document routes to prevent stale session caching in intermediate proxies.
5. **Static Asset CORS Sandboxing**:
   ```ts
   {
     source: "/_next/static/:path*",
     headers: [
       { key: "Access-Control-Allow-Origin", value: "*" },
       { key: "Timing-Allow-Origin", value: "*" },
     ],
   }
   ```
   * Essential for embedding PyLabs inside sandboxed `<iframe>` environments where the origin is `null`. Allows Next.js static script chunks to load and hydrate while strictly isolating document and API routes.
