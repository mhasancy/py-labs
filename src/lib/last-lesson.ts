/**
 * The last lesson a visitor opened, kept in this browser only (no server call,
 * no account). The header's Continue link reads it; each lesson page writes it.
 */
export const LAST_LESSON_KEY = "pylabs_last_lesson";
export const LAST_LESSON_EVENT = "pylabs:last-lesson";

export type LastLesson = { href: string; title: string };

/** Only a lesson address on this site, so a stored value can never send anyone elsewhere. */
export function isLessonHref(href: unknown): href is string {
  return typeof href === "string" && /^\/courses(?:\/[A-Za-z0-9_-]+){3}$/.test(href);
}

export function parseLastLesson(raw: string | null): LastLesson | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<LastLesson>;
    if (!isLessonHref(value.href) || typeof value.title !== "string" || !value.title.trim()) return null;
    return { href: value.href, title: value.title.slice(0, 120) };
  } catch {
    return null;
  }
}

export function readLastLesson(): LastLesson | null {
  try {
    return parseLastLesson(window.localStorage.getItem(LAST_LESSON_KEY));
  } catch {
    return null;
  }
}

export function rememberLesson(lesson: LastLesson): void {
  if (!isLessonHref(lesson.href)) return;
  try {
    window.localStorage.setItem(LAST_LESSON_KEY, JSON.stringify({ href: lesson.href, title: lesson.title.slice(0, 120) }));
    window.dispatchEvent(new Event(LAST_LESSON_EVENT));
  } catch {
    // Storage can be off or full; Continue then simply does not show.
  }
}
