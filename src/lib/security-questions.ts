/**
 * Fixed recovery-question catalogue.
 *
 * Keys, rather than the learner-facing wording, are stored in SQLite. That
 * keeps saved accounts valid if the copy is clarified later. Answers are
 * normalised before hashing and comparison so capitalisation and doubled
 * spaces do not lock somebody out.
 */
export const SECURITY_QUESTIONS = [
  { key: "first_school", prompt: "What was the name of your first school?" },
  { key: "childhood_nickname", prompt: "What was a childhood nickname only close family used?" },
  { key: "favorite_book", prompt: "What book could you happily read again?" },
  { key: "first_teacher", prompt: "What was your first teacher’s last name?" },
  { key: "memorable_place", prompt: "What place is tied to a favorite childhood memory?" },
  { key: "private_word", prompt: "What private word will you remember?" },
] as const;

export type SecurityQuestionKey = (typeof SECURITY_QUESTIONS)[number]["key"];

const QUESTION_KEYS = new Set<string>(
  SECURITY_QUESTIONS.map((question) => question.key),
);

export function isSecurityQuestionKey(
  value: string,
): value is SecurityQuestionKey {
  return QUESTION_KEYS.has(value);
}

export function securityQuestionPrompt(key: string): string | null {
  return (
    SECURITY_QUESTIONS.find((question) => question.key === key)?.prompt ?? null
  );
}

export function normalizeSecurityAnswer(value: string): string {
  return value.trim().toLocaleLowerCase("en").replace(/\s+/g, " ");
}

export function validSecurityAnswer(value: string): boolean {
  const answer = normalizeSecurityAnswer(value);
  return answer.length >= 2 && answer.length <= 80;
}

