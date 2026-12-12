import "server-only";
import { createHmac } from "node:crypto";
import { headers as requestHeaders } from "next/headers";
import { rawGet, rawRun } from "@/db/client";

export type RateLimitConfig = { windowMs: number; maxAttempts: number; keyPrefix: string };
export type RateLimitResult = { allowed: boolean; remaining: number; resetAt: number };
export type RateLimitAction = "login" | "signup" | "recovery" | "reset" | "sms" | "oauth" | "feedback" | "credentials" | "telemetry" | "learning" | "playground" | "admin" | "files" | "messages" | "flashcards" | "profile" | "preferences" | "aiHints" | "notesExport" | "publiclinks" | "classes" | "guestPractice";
const policies: Record<RateLimitAction, { ip: number; account: number; windowMs: number }> = {
  learning: { ip: 6000, account: 600, windowMs: 3_600_000 },
  playground: { ip: 6000, account: 120, windowMs: 3_600_000 },
  login: { ip: 60, account: 10, windowMs: 900_000 },
  signup: { ip: 10, account: 3, windowMs: 3_600_000 },
  recovery: { ip: 30, account: 10, windowMs: 900_000 },
  reset: { ip: 30, account: 5, windowMs: 900_000 },
  sms: { ip: 10, account: 3, windowMs: 3_600_000 },
  oauth: { ip: 30, account: 20, windowMs: 900_000 },
  feedback: { ip: 10, account: 5, windowMs: 3_600_000 },
  credentials: { ip: 30, account: 10, windowMs: 900_000 },
  telemetry: { ip: 20, account: 20, windowMs: 3_600_000 },
  admin: { ip: 300, account: 120, windowMs: 900_000 },
  files: { ip: 2000, account: 300, windowMs: 3_600_000 },
  messages: { ip: 600, account: 120, windowMs: 3_600_000 },
  // One reveal per flipped card. Generous for study, but bounds bulk answer
  // collection (exam questions share this bank).
  flashcards: { ip: 600, account: 400, windowMs: 3_600_000 },
  // Profile saves can award or deduct name XP, so they are bounded too.
  profile: { ip: 120, account: 30, windowMs: 3_600_000 },
  // Each font-size click saves; over budget only the account copy waits.
  preferences: { ip: 1200, account: 300, windowMs: 3_600_000 },
  // Workers AI hints. The account budget is AI_HINTS_PER_STUDENT_PER_DAY,
  // charged by takeAiHint; this account figure is only its upper bound.
  aiHints: { ip: 60, account: 50, windowMs: 86_400_000 },
  // Downloading all notes reads every note row, so it is bounded hourly.
  notesExport: { ip: 60, account: 10, windowMs: 3_600_000 },
  // Opening a public code link (/p/<id>, WI-19), signed in or not. Per IP only;
  // bounds scraping of student code without bothering a class sharing one link.
  publiclinks: { ip: 600, account: 600, windowMs: 3_600_000 },
  // Class codes (WI-9b): exact D1 counts, so a learner cannot guess codes in bulk.
  classes: { ip: 120, account: 30, windowMs: 3_600_000 },
  // Guest Lab checks (no account, nothing saved). Per IP only: enough for a
  // classroom sharing one address, small enough to bound bulk answer probing.
  guestPractice: { ip: 1200, account: 1200, windowMs: 3_600_000 },
};
function keyFor(identifier: string, prefix: string): string {
  const secret = process.env.RATE_LIMIT_SECRET;
  if (process.env.NODE_ENV === "production" && (!secret || secret.length < 32)) {
    throw new Error("RATE_LIMIT_SECRET must contain at least 32 characters");
  }
  return prefix + createHmac("sha256", secret || "development-only-rate-limit-key").update(identifier.trim().toLowerCase().slice(0, 320)).digest("hex");
}
/** A single conditional UPSERT serializes callers on D1, without a transaction callback. */
export async function checkRateLimit(identifier: string, config: RateLimitConfig, now = Date.now()): Promise<RateLimitResult> {
  if (!Number.isSafeInteger(config.maxAttempts) || config.maxAttempts < 1 || config.windowMs < 1000) throw new Error("Invalid rate policy");
  const key = keyFor(identifier, config.keyPrefix);
  const row = await rawGet<{ attempts: number; reset_at: number }>(
    `INSERT INTO rate_limit_buckets (key, attempts, reset_at) VALUES (?, 1, ?)
     ON CONFLICT(key) DO UPDATE SET
       attempts = CASE WHEN reset_at <= ? THEN 1 ELSE attempts + 1 END,
       reset_at = CASE WHEN reset_at <= ? THEN excluded.reset_at ELSE reset_at END
     WHERE reset_at <= ? OR attempts < ? RETURNING attempts, reset_at`,
    key, now + config.windowMs, now, now, now, config.maxAttempts,
  );
  if (row) return { allowed: true, remaining: config.maxAttempts - row.attempts, resetAt: row.reset_at };
  const blocked = await rawGet<{ reset_at: number }>("SELECT reset_at FROM rate_limit_buckets WHERE key = ?", key);
  return { allowed: false, remaining: 0, resetAt: blocked?.reset_at ?? now + config.windowMs };
}
/** Workers Rate Limiting binding: approximate, counted per Cloudflare location over 60 seconds. */
type EdgeLimiter = { limit(options: { key: string }): Promise<{ success: boolean }> };

/**
 * Frequent, low-stakes learner budgets are counted by the Workers rate-limit
 * bindings (wrangler.jsonc `ratelimits`) instead of D1, so ordinary learning
 * stops spending D1 row writes (Workers Free allows 100,000 a day) on
 * bookkeeping. The per-IP budget of these actions moves to LEARNER_IP_LIMITER
 * (120 a minute), as do public code link opens (WI-19), which have no account budget. The per-account budget moves to LEARNER_ACCOUNT_LIMITER
 * (10 a minute) for Playground logging, one-time message claims and font
 * preferences only. The learning account budget stays an exact hourly D1
 * count: it bounds an account's learning writes. Sign-in, recovery, SMS,
 * sign-up, OAuth, feedback, telemetry, files, admin, profile and flashcards
 * (exam answer collection) keep every D1 budget. Without the bindings (local
 * Node, tests) every budget uses D1.
 */
const EDGE_IP_ACTIONS: ReadonlySet<RateLimitAction> = new Set(["learning", "playground", "messages", "preferences", "publiclinks"]);
const EDGE_ACCOUNT_ACTIONS: ReadonlySet<RateLimitAction> = new Set(["playground", "messages", "preferences"]);

async function edgeLimiters(): Promise<{ ip: EdgeLimiter; account: EdgeLimiter } | undefined> {
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const env = getCloudflareContext().env as { LEARNER_IP_LIMITER?: EdgeLimiter; LEARNER_ACCOUNT_LIMITER?: EdgeLimiter };
    return env.LEARNER_IP_LIMITER && env.LEARNER_ACCOUNT_LIMITER
      ? { ip: env.LEARNER_IP_LIMITER, account: env.LEARNER_ACCOUNT_LIMITER }
      : undefined;
  } catch {
    // No Cloudflare context: standalone Node and tests use the D1 budgets.
    return undefined;
  }
}

/** Limits run before hashing, code generation, or outbound SMS; DB outages fail closed. */
export async function enforceRateLimit(action: RateLimitAction, identifier?: string, suppliedHeaders?: Headers): Promise<boolean> {
  try {
    const h = suppliedHeaders ?? await requestHeaders();
    // Cloudflare overwrites this header at its edge. Never trust X-Forwarded-For.
    const ip = h.get("cf-connecting-ip") || (process.env.NODE_ENV === "production" ? "missing-edge-address" : "local");
    const policy = policies[action];
    const edge = EDGE_IP_ACTIONS.has(action) ? await edgeLimiters() : undefined;
    // Edge keys use the same HMAC as D1 keys, so no raw address or user id leaves the Worker.
    if (edge) {
      if (!(await edge.ip.limit({ key: keyFor(ip, `${action}:ip:`) })).success) return false;
    } else if (!(await checkRateLimit(ip, { keyPrefix: `${action}:ip:`, windowMs: policy.windowMs, maxAttempts: policy.ip })).allowed) return false;
    if (identifier) {
      if (edge && EDGE_ACCOUNT_ACTIONS.has(action)) {
        if (!(await edge.account.limit({ key: keyFor(identifier, `${action}:account:`) })).success) return false;
      } else if (!(await checkRateLimit(identifier, { keyPrefix: `${action}:account:`, windowMs: policy.windowMs, maxAttempts: policy.account })).allowed) return false;
    }
    if (action === "sms" && !(await checkRateLimit("all", { keyPrefix: "sms:global:", windowMs: 86_400_000, maxAttempts: 1000 })).allowed) return false;
    if (action === "telemetry" && !(await checkRateLimit("all", { keyPrefix: "telemetry:global:", windowMs: 3_600_000, maxAttempts: 2000 })).allowed) return false;
    return true;
  } catch {
    console.error(JSON.stringify({ event: "rate_limit_unavailable", action }));
    return false;
  }
}
/**
 * Charges only the per-account budget, for a second key in a request that has
 * already paid the IP and global budgets through enforceRateLimit. The SMS
 * flows also limit the destination number, which must not charge those twice.
 */
export async function enforceAccountRateLimit(action: RateLimitAction, identifier: string): Promise<boolean> {
  try {
    const policy = policies[action];
    return (await checkRateLimit(identifier, { keyPrefix: `${action}:account:`, windowMs: policy.windowMs, maxAttempts: policy.account })).allowed;
  } catch {
    console.error(JSON.stringify({ event: "rate_limit_unavailable", action }));
    return false;
  }
}
/**
 * Charges one AI hint: the per-address daily budget, then the learner's own
 * budget of `perStudent` a day (wrangler var AI_HINTS_PER_STUDENT_PER_DAY).
 * Returns how many are left today, or -1 when a budget is spent. Both stay in
 * D1 (exact counts) and fail closed.
 */
export async function takeAiHint(userId: number, perStudent: number, suppliedHeaders?: Headers): Promise<number> {
  const max = Math.min(perStudent, policies.aiHints.account);
  if (!Number.isSafeInteger(max) || max < 1) return -1;
  if (!await enforceRateLimit("aiHints", undefined, suppliedHeaders)) return -1;
  try {
    const result = await checkRateLimit(String(userId), { keyPrefix: "aiHints:account:", windowMs: policies.aiHints.windowMs, maxAttempts: max });
    return result.allowed ? result.remaining : -1;
  } catch {
    console.error(JSON.stringify({ event: "rate_limit_unavailable", action: "aiHints" }));
    return -1;
  }
}
/**
 * The per-account key for a flow that starts from a typed identity. Every alias
 * of one account (username, linked email, placeholder address) shares that
 * account's budget. An identity matching no account keeps a budget of its own,
 * so being throttled never reveals whether an account exists.
 */
export function accountRateKey(user: { id: number } | null | undefined, identity: string): string {
  return user ? `user:${user.id}` : `identity:${identity.trim().toLowerCase()}`;
}
export async function pruneRateLimits(now = Date.now()): Promise<number> {
  return await rawRun("DELETE FROM rate_limit_buckets WHERE key IN (SELECT key FROM rate_limit_buckets WHERE reset_at < ? LIMIT 1000)", now - 86_400_000);
}
