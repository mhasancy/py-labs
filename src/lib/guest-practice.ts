import { parseLabTaskId } from "@/lib/lab-tasks";

/**
 * Lab tasks a visitor without an account has passed, kept only in this
 * browser (localStorage). Nothing here reaches the server; signing in does
 * not import it, because a browser's word is not proof of a pass.
 */
export const GUEST_PRACTICE_KEY = "pylabs_guest_practice";
const LIMIT = 2000;
const isTaskId = (id: unknown): id is string => typeof id === "string" && id.length <= 120 && Boolean(parseLabTaskId(id));

export function parseGuestPractice(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    return [...new Set(value.filter(isTaskId))].slice(0, LIMIT);
  } catch {
    return [];
  }
}

export function readGuestPractice(): string[] {
  try {
    return parseGuestPractice(window.localStorage.getItem(GUEST_PRACTICE_KEY));
  } catch {
    return [];
  }
}

export function rememberGuestPass(id: string): void {
  if (!isTaskId(id)) return;
  try {
    const current = readGuestPractice();
    if (current.includes(id)) return;
    window.localStorage.setItem(GUEST_PRACTICE_KEY, JSON.stringify([...current, id].slice(-LIMIT)));
  } catch {
    // Storage full or blocked: the tick still shows until the page is left.
  }
}
