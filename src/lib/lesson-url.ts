/**
 * Reader-facing lesson slug, kept separate from the stored lesson id: the
 * curriculum, XP, quiz attempts and notes all key on `what-is-python`, while
 * the public URL segment is `introduction-to-python`. Full lesson paths come
 * from `src/lib/course-url.ts` (pure) or `src/lib/routes.ts` (server).
 */
const SLUG_BY_ID: Readonly<Record<string, string>> = { "what-is-python": "introduction-to-python" };
const ID_BY_SLUG: Readonly<Record<string, string>> = Object.fromEntries(Object.entries(SLUG_BY_ID).map(([id, slug]) => [slug, id]));

export function lessonSlug(id: string): string {
  return SLUG_BY_ID[id] ?? id;
}

/** The stored lesson id behind a URL segment (the reverse of `lessonSlug`). */
export function lessonIdFromSlug(slug: string): string {
  return ID_BY_SLUG[slug] ?? slug;
}
