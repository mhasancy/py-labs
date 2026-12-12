"use server";

import { z } from "zod";
import { cachedHint, hintCacheKey, reserveNeurons, saveHint, utcDay } from "@/lib/ai-budget";
import {
  AI_CODE_MAX_CHARS,
  AI_ERROR_MAX_CHARS,
  AI_HINT_MAX_OUTPUT_TOKENS,
  aiHintSettings,
  answerText,
  buildHintMessages,
  cleanHint,
  lastChars,
  worstCaseNeurons,
} from "@/lib/ai-hint-prompt";
import { explainError } from "@/lib/error-help";
import { findExercise, isLabTask, revealedAnswer } from "@/lib/exercise-projection";
import { errorCode, logEvent } from "@/lib/observability";
import { enforceRateLimit, takeAiHint } from "@/lib/rate-limit";
import type { ActionResult } from "@/lib/scoring";
import { currentUser } from "@/lib/session";
import { getExerciseRecord, recordExerciseHintReveal } from "@/lib/xp/service";

export type AiHintResult = {
  hint: string;
  /** "ai" from the model, "cache" a stored AI hint, "written" an authored hint. */
  source: "ai" | "cache" | "written";
  /** For a written hint: its position in the exercise's hint list. */
  index?: number;
  /** AI hints left today, when the call charged one. */
  left?: number;
};

type AiBinding = { run(model: string, inputs: Record<string, unknown>): Promise<unknown> };

const AI_TIMEOUT_MS = 10_000;
const UNAVAILABLE = "AI help is not available right now. Here is the next written hint.";
const NO_MORE_HINTS = "There are no more hints for this task. You can show the solution when you are ready.";

const inputSchema = z.strictObject({
  exerciseId: z.string().min(1).max(120),
  code: z.string().max(AI_CODE_MAX_CHARS),
  error: z.string().max(20_000).transform((text) => lastChars(text, AI_ERROR_MAX_CHARS)),
  shown: z.number().int().min(0).max(10),
});

async function aiBinding(): Promise<AiBinding | undefined> {
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    return (getCloudflareContext().env as { AI?: AiBinding }).AI;
  } catch {
    return undefined;
  }
}

function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("TimeoutError: AI hint timed out")), ms);
  });
  return Promise.race([work, timeout]).finally(() => clearTimeout(timer));
}

/**
 * One hint for a failed exercise check. A model hint is written only after
 * the day's neuron budget accepted the call's worst-case cost, so the free
 * Workers AI allowance is never passed. In every other case (switched off,
 * budget spent, learner's daily hints used, model error or timeout) the
 * learner gets the next written hint with a friendly line instead.
 * Nothing about the learner is sent to the model or stored in the cache.
 */
export async function requestAiHint(input: unknown): Promise<ActionResult<AiHintResult>> {
  const me = await currentUser();
  if (!me) return { ok: false, message: "Sign in to get AI hints." };
  if (!await enforceRateLimit("learning", String(me.id))) return { ok: false, message: "Too many learning updates. Please try again later." };
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "This code is too long for an AI hint." };
  const { exerciseId, code, error, shown } = parsed.data;
  const exercise = await findExercise(exerciseId);
  if (!exercise) return { ok: false, message: "Unknown exercise." };

  const written = async (message: string): Promise<ActionResult<AiHintResult>> => {
    if (shown >= exercise.hints.length) return { ok: true, message, data: { hint: NO_MORE_HINTS, source: "written" } };
    await recordExerciseHintReveal(me.id, exerciseId, shown + 1);
    return { ok: true, message, data: { hint: exercise.hints[shown], source: "written", index: shown } };
  };

  const settings = aiHintSettings(process.env);
  // Trace and predict tasks are answered by a table or a typed output, not code.
  const codeTask = !isLabTask(exercise) || (exercise.kind !== "trace" && exercise.kind !== "predict");
  if (!settings.enabled || !codeTask) return written(UNAVAILABLE);

  const errorKind = explainError(error)?.kind ?? (error.trim() ? "error" : "wrong-output");
  const key = await hintCacheKey(settings.model, exerciseId, code, errorKind);
  const stored = await cachedHint(key);
  if (stored) return { ok: true, data: { hint: stored, source: "cache" } };

  const left = await takeAiHint(me.id, settings.perStudent);
  if (left < 0) return written("You have used today's AI hints. Here is the next written hint.");

  const messages = buildHintMessages({
    title: isLabTask(exercise) ? exercise.title : "Practice exercise",
    instructions: exercise.prompt,
    code,
    error,
  });
  const cost = worstCaseNeurons(messages.reduce((sum, message) => sum + message.content.length, 0), settings);
  if (!await reserveNeurons(utcDay(), cost, settings.cap)) {
    return written("Free AI help is used up for today. Here is the next written hint.");
  }

  const ai = await aiBinding();
  if (!ai) return written(UNAVAILABLE);
  let raw: unknown;
  try {
    raw = await withTimeout(ai.run(settings.model, { messages, max_tokens: AI_HINT_MAX_OUTPUT_TOKENS, temperature: 0.2 }), AI_TIMEOUT_MS);
  } catch (failure) {
    logEvent("ai.hint_failed", { code: errorCode(failure) }, "warn");
    return written(UNAVAILABLE);
  }
  const hint = cleanHint(answerText(raw), revealedAnswer(exercise).solution, exercise.starter);
  if (!hint) return written(UNAVAILABLE);

  const record = await getExerciseRecord(me.id, exerciseId);
  await recordExerciseHintReveal(me.id, exerciseId, Math.min((record?.hintsUsed ?? 0) + 1, 99));
  await saveHint(key, hint);
  return { ok: true, data: { hint, source: "ai", left } };
}
