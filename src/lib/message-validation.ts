/**
 * Input rules for one-time messages (migration 0037). Plain text only: the
 * dialog renders the body as text, never as HTML or a link. No imports, so a
 * client form can share the limits without pulling in a validation library.
 */

export const MESSAGE_MAX_LENGTH = 2000;

/** A one-time message as the learner's dialog receives it. */
export type LearnerMessage = { id: number; body: string; createdAt: number };

/** A trimmed body of 1 to MESSAGE_MAX_LENGTH characters, with no control characters but tabs and line breaks. */
export function parseMessageBody(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const body = value.replace(/\r\n?/g, "\n").trim();
  if (body.length < 1 || body.length > MESSAGE_MAX_LENGTH) return null;
  if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(body)) return null;
  return body;
}

/** A positive safe integer id from a form value, or null. */
export function parseRecordId(value: unknown): number | null {
  const id = typeof value === "number" ? value : typeof value === "string" && /^\d{1,15}$/.test(value) ? Number(value) : NaN;
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}
