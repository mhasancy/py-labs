import "server-only";
import { MODULES, type Module } from "@/content";

export type PublicCurriculum = {
  schemaVersion: 1;
  modules: Array<{
    id: string; title: string; blurb: string;
    lessons: Array<{ id: string; title: string; summary: string; minutes: number }>;
  }>;
};

/** Explicit field projection: never serialize the assessment bank or exercises. */
export function sanitizeCurriculum(modules: readonly Module[]): PublicCurriculum {
  return {
    schemaVersion: 1,
    modules: modules.map(module => ({
      id: module.id, title: module.title, blurb: module.blurb,
      lessons: module.lessons.map(lesson => ({
        id: lesson.id, title: lesson.title, summary: lesson.summary, minutes: lesson.minutes,
      })),
    })),
  };
}

export const isCurriculumVersion = (value: string): boolean => /^sha256-[a-f0-9]{64}$/.test(value);

export async function curriculumVersion(body: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(body));
  return `sha256-${Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("")}`;
}

let cached: Promise<{ body: string; version: string }> | undefined;
/** One immutable, public-only value per Worker isolate; no user data is retained. */
export function getPublicCurriculum(): Promise<{ body: string; version: string }> {
  cached ??= (async () => {
    const body = JSON.stringify(sanitizeCurriculum(MODULES));
    return { body, version: await curriculumVersion(body) };
  })().catch(error => { cached = undefined; throw error; });
  return cached;
}
