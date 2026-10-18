/**
 * Reader-facing lesson slug, kept separate from the stored lesson id: the
 * curriculum, XP, quiz attempts and notes all key on `what-is-python`, while
 * the public URL is `introduction-to-python`.
 */
export function lessonSlug(id: string): string {
  return id === "what-is-python" ? "introduction-to-python" : id;
}

/** Lesson page path for links, the sitemap and cache revalidation. */
export function lessonHref(id: string): string {
  return `/lesson/${lessonSlug(id)}`;
}
