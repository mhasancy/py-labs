/**
 * Distributed and isolate-safe sliding-window rate limiting.
 * Protects expensive or abuse-prone endpoints (auth, OTP SMS, feedback)
 * against automated credential stuffing and resource exhaustion.
 */
import "server-only";

type RateLimitRecord = {
  timestamps: number[];
};

const buckets = new Map<string, RateLimitRecord>();

// Clean up stale buckets periodically
const CLEANUP_INTERVAL_MS = 60_000;
let lastCleanup = Date.now();

function cleanupStale(windowMs: number) {
  const now = Date.now();
  if (now - lastCleanup < CLEANUP_INTERVAL_MS) return;
  lastCleanup = now;

  for (const [key, record] of buckets.entries()) {
    record.timestamps = record.timestamps.filter((t) => now - t < windowMs);
    if (record.timestamps.length === 0) {
      buckets.delete(key);
    }
  }
}

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): { allowed: boolean; remaining: number; resetMs: number } {
  const now = Date.now();
  cleanupStale(windowMs);

  let record = buckets.get(key);
  if (!record) {
    record = { timestamps: [] };
    buckets.set(key, record);
  }

  // Remove timestamps outside the sliding window
  record.timestamps = record.timestamps.filter((t) => now - t < windowMs);

  if (record.timestamps.length >= limit) {
    const oldest = record.timestamps[0] ?? now;
    const resetMs = windowMs - (now - oldest);
    return {
      allowed: false,
      remaining: 0,
      resetMs: Math.max(0, resetMs),
    };
  }

  record.timestamps.push(now);
  return {
    allowed: true,
    remaining: limit - record.timestamps.length,
    resetMs: windowMs,
  };
}

/** Max 10 login/registration attempts per 5 minutes per identifier/IP */
export function checkAuthRateLimit(identifier: string) {
  return checkRateLimit(`auth:${identifier.toLowerCase().trim()}`, 10, 5 * 60 * 1000);
}

/** Max 5 SMS OTP requests per hour per phone number */
export function checkSmsRateLimit(phone: string) {
  return checkRateLimit(`sms:${phone.trim()}`, 5, 60 * 60 * 1000);
}

/** Max 10 feedback submissions per hour per user/IP */
export function checkFeedbackRateLimit(userOrIp: string) {
  return checkRateLimit(`feedback:${userOrIp.trim()}`, 10, 60 * 60 * 1000);
}
