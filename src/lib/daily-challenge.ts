/**
 * Today's Lab challenge (plan T13). Pure: the same UTC date picks the same
 * task for everyone, with no database, no XP and no activity record.
 */

/** Lab task kinds that make a good one-task challenge (names from LAB_TASK_KINDS). */
export const DAILY_CHALLENGE_KINDS = ["write", "complete", "fix", "predict"] as const;

/** FNV-1a, 32-bit, over the UTF-8 bytes of the text. */
function fnv1a(text: string): number {
  let hash = 0x811c9dc5;
  for (const byte of new TextEncoder().encode(text)) {
    hash ^= byte;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

/**
 * The task id for a UTC date (`YYYY-MM-DD`), chosen from `taskIds` sorted
 * ascending, so the order the caller passes them in does not matter. Throws on
 * an empty list: the caller shows no card then.
 */
export function dailyChallengeId(dateUtc: string, taskIds: readonly string[]): string {
  if (taskIds.length === 0) throw new Error("dailyChallengeId needs at least one task id");
  const sorted = [...taskIds].sort();
  return sorted[fnv1a(dateUtc) % sorted.length];
}
