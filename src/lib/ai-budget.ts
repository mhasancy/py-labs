import "server-only";
import { rawGet, rawRun } from "@/db/client";
import { normalizeCode } from "@/lib/ai-hint-prompt";

/**
 * The daily Workers AI budget and the AI hint cache (migration 0041).
 * reserveNeurons is the only gate before a model call: one conditional UPSERT
 * that refuses to pass the day's cap, so concurrent callers can never reserve
 * more than the cap together. Reserved neurons are never given back.
 */
export const utcDay = (now = Date.now()) => new Date(now).toISOString().slice(0, 10);

export async function reserveNeurons(day: string, amount: number, cap: number): Promise<boolean> {
  if (!Number.isSafeInteger(amount) || !Number.isSafeInteger(cap) || amount < 1 || amount > cap) return false;
  const row = await rawGet<{ reserved: number }>(
    `INSERT INTO ai_neuron_budget (day, reserved, calls) VALUES (?, ?, 1)
     ON CONFLICT(day) DO UPDATE SET reserved = reserved + excluded.reserved, calls = calls + 1
     WHERE ai_neuron_budget.reserved + excluded.reserved <= ?
     RETURNING reserved`,
    day, amount, cap,
  );
  return row !== undefined;
}

const hex = (bytes: ArrayBuffer) => [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, "0")).join("");

/** sha256 of model, exercise, normalized code and error kind. No user id. */
export async function hintCacheKey(model: string, exerciseId: string, code: string, errorKind: string): Promise<string> {
  const text = [model, exerciseId, normalizeCode(code), errorKind].join("\u0000");
  return hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
}

export const AI_HINT_CACHE_DAYS = 30;

export async function cachedHint(key: string, now = Date.now()): Promise<string | undefined> {
  const row = await rawGet<{ hint: string }>(
    "SELECT hint FROM ai_hint_cache WHERE key = ? AND created_at >= ?",
    key, now - AI_HINT_CACHE_DAYS * 86_400_000,
  );
  return row?.hint;
}

export async function saveHint(key: string, hint: string, now = Date.now()): Promise<void> {
  await rawRun("INSERT INTO ai_hint_cache (key, hint, created_at) VALUES (?, ?, ?) ON CONFLICT(key) DO NOTHING", key, hint, now);
}

/** Hourly maintenance: bounded deletes of old cached hints and old budget days. */
export async function pruneAiHints(now = Date.now()): Promise<number> {
  const hints = await rawRun(
    "DELETE FROM ai_hint_cache WHERE key IN (SELECT key FROM ai_hint_cache WHERE created_at < ? LIMIT 500)",
    now - AI_HINT_CACHE_DAYS * 86_400_000,
  );
  const days = await rawRun(
    "DELETE FROM ai_neuron_budget WHERE day IN (SELECT day FROM ai_neuron_budget WHERE day < ? LIMIT 50)",
    utcDay(now - 7 * 86_400_000),
  );
  return hints + days;
}
