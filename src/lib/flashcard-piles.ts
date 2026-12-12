/**
 * The two flashcard piles, "Know it" and "Still learning" (WI-15). Pure and
 * client-safe: the deck keeps a round in component state and in
 * sessionStorage, so a reload keeps the piles without any database row.
 */

/** Question id to the learner's own grade: true is "Know it". */
export type Grades = Record<string, boolean>;

/** One round of a deck: which cards it holds (null is the whole deck) and how each was graded. */
export type Round = { cards: string[] | null; grades: Grades };

export const EMPTY_ROUND: Round = { cards: null, grades: {} };

/** sessionStorage key for one deck's round. */
export const roundKey = (deckId: string) => `pylabs:flashcards:${deckId}`;

/** The cards in play: the whole deck, or only the ones the round holds, in deck order. */
export function roundCards<T extends { id: string }>(deck: readonly T[], round: Round): T[] {
  if (!round.cards) return [...deck];
  const wanted = new Set(round.cards);
  return deck.filter((card) => wanted.has(card.id));
}

/** How many cards of a round sit in each pile, and whether every card is graded. */
export function roundSummary(cards: readonly { id: string }[], grades: Grades) {
  let known = 0;
  let learning = 0;
  for (const card of cards) {
    if (grades[card.id] === true) known += 1;
    else if (grades[card.id] === false) learning += 1;
  }
  return { known, learning, total: cards.length, done: cards.length > 0 && known + learning === cards.length };
}

/** The next round: only the cards still being learned, ungraded again. */
export function restartRound(cards: readonly { id: string }[], grades: Grades): Round {
  return { cards: cards.filter((card) => grades[card.id] === false).map((card) => card.id), grades: {} };
}

/** Index of the first ungraded card after `from`, wrapping round; -1 when every card is graded. */
export function nextUngraded(cards: readonly { id: string }[], grades: Grades, from: number): number {
  for (let step = 1; step <= cards.length; step += 1) {
    const index = (from + step) % cards.length;
    if (grades[cards[index].id] === undefined) return index;
  }
  return -1;
}

/** Reads a stored round, keeping only ids of this deck; anything malformed is an empty round. */
export function parseRound(raw: string | null, deckIds: ReadonlySet<string>): Round {
  if (!raw) return EMPTY_ROUND;
  try {
    const value = JSON.parse(raw) as unknown;
    if (!value || typeof value !== "object") return EMPTY_ROUND;
    const { cards, grades } = value as { cards?: unknown; grades?: unknown };
    const keptCards = Array.isArray(cards) ? cards.filter((id): id is string => typeof id === "string" && deckIds.has(id)) : null;
    const keptGrades: Grades = {};
    if (grades && typeof grades === "object") {
      for (const [id, known] of Object.entries(grades as Record<string, unknown>)) {
        if (deckIds.has(id) && typeof known === "boolean") keptGrades[id] = known;
      }
    }
    // A stored restart that lost all of its cards falls back to the whole deck.
    return { cards: keptCards && keptCards.length ? keptCards : null, grades: keptGrades };
  } catch {
    return EMPTY_ROUND;
  }
}
