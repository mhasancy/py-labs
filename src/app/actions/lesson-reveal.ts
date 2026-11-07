"use server";

/**
 * Reveals hints, solutions and booster-quiz answers for the lesson renderer.
 *
 * The renderer receives lesson content with these fields removed (see
 * script/lesson-public.mjs and script/content.mjs); this action is the only way
 * they reach the browser, one request at a time, for a signed-in learner.
 * lesson-secrets.json holds only the paths the renderer references, so scored
 * lesson-quiz keys are never revealable here. Nothing here
 * records progress or XP: the verified lesson quiz and exercise paths in
 * learn.ts stay authoritative.
 */
import { z } from "zod";
import { enforceRateLimit } from "@/lib/rate-limit";
import { currentUser } from "@/lib/session";
import type { ActionResult } from "@/lib/scoring";
import lessonSecrets from "@/content/lesson-secrets.json";

const secretsByLesson = lessonSecrets as Record<string, Record<string, unknown>>;
const requestSchema = z.object({
  lessonId: z.string().regex(/^[a-z0-9-]{1,60}$/),
  paths: z.array(z.string().regex(/^[A-Za-z0-9_.]{1,120}$/)).min(1).max(6),
});

export type LessonReveal = Record<string, unknown>;

export async function revealLessonSecret(lessonId: unknown, paths: unknown): Promise<ActionResult<{ values: LessonReveal }>> {
  const me = await currentUser();
  if (!me) return { ok: false, message: "Sign in to reveal hints, solutions and answers." };
  if (!await enforceRateLimit("learning", String(me.id))) return { ok: false, message: "Too many reveals. Please try again later." };
  const parsed = requestSchema.safeParse({ lessonId, paths });
  if (!parsed.success) return { ok: false, message: "Unknown item." };
  const known = Object.hasOwn(secretsByLesson, parsed.data.lessonId) ? secretsByLesson[parsed.data.lessonId] : undefined;
  if (!known) return { ok: false, message: "Unknown item." };
  // A lab without tests or an expected output simply has nothing to reveal.
  const values: LessonReveal = {};
  for (const path of parsed.data.paths) values[path] = Object.hasOwn(known, path) ? known[path] : null;
  return { ok: true, data: { values } };
}
