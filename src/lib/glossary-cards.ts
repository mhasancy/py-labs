/**
 * The "Python words" flashcard deck (plan T14). Pure: built on the server
 * from the reference entries the lessons use (the same entries a lesson's
 * glossary shows as tappable terms), so no lesson body is loaded.
 */

/** A word card: the front is the word, the back its one-line meaning. */
export type WordCard = { id: string; front: string; back: string };

/** Word card ids start with this, so they never collide with quiz question ids. */
export const WORD_CARD_PREFIX = "word:";

export const isWordCardId = (id: string) => id.startsWith(WORD_CARD_PREFIX);

type Entry = { name: string; summary: string; usedIn?: { lessonId: string }[] };

/**
 * One card per word used in a lesson, de-duplicated by name (case
 * insensitive, the first entry wins), sorted by the earliest lesson that uses
 * it. Entries with no lesson, or an empty name or summary, are left out.
 */
export function glossaryCards(entries: readonly Entry[], lessonPosition: (lessonId: string) => number): WordCard[] {
  const firstUse = (entry: Entry) => {
    const positions = (entry.usedIn ?? []).map((use) => lessonPosition(use.lessonId)).filter((position) => position >= 0);
    return positions.length ? Math.min(...positions) : -1;
  };
  const seen = new Set<string>();
  const cards: { card: WordCard; order: number }[] = [];
  for (const entry of entries) {
    const front = entry.name.trim();
    const back = entry.summary.trim();
    const key = front.toLowerCase();
    const order = firstUse(entry);
    if (!front || !back || order < 0 || seen.has(key)) continue;
    seen.add(key);
    cards.push({ card: { id: `${WORD_CARD_PREFIX}${key}`, front, back }, order });
  }
  return cards.sort((a, b) => a.order - b.order || a.card.front.localeCompare(b.card.front)).map((item) => item.card);
}
