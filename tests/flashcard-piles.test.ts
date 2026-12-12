/** WI-15: the pure pile logic behind "Know it" and "Still learning". */
import { describe, expect, it } from "vite-plus/test";
import { EMPTY_ROUND, nextUngraded, parseRound, restartRound, roundCards, roundKey, roundSummary } from "@/lib/flashcard-piles";

const deck = [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }];

describe("flashcard piles", () => {
  it("counts each pile and knows when every card is graded", () => {
    expect(roundSummary(deck, {})).toEqual({ known: 0, learning: 0, total: 4, done: false });
    expect(roundSummary(deck, { a: true, b: false })).toEqual({ known: 1, learning: 1, total: 4, done: false });
    expect(roundSummary(deck, { a: true, b: false, c: false, d: true })).toEqual({ known: 2, learning: 2, total: 4, done: true });
    expect(roundSummary([], {}).done).toBe(false);
  });

  it("restarts with only the still-learning cards, ungraded", () => {
    const next = restartRound(deck, { a: true, b: false, c: true, d: false });
    expect(next).toEqual({ cards: ["b", "d"], grades: {} });
    expect(roundCards(deck, next).map((card) => card.id)).toEqual(["b", "d"]);
    expect(roundCards(deck, EMPTY_ROUND)).toEqual(deck);
  });

  it("moves to the next ungraded card, wrapping round, and stops when none is left", () => {
    expect(nextUngraded(deck, { a: true }, 0)).toBe(1);
    expect(nextUngraded(deck, { c: true, d: false }, 2)).toBe(0);
    expect(nextUngraded(deck, { a: true, b: true, c: true, d: true }, 3)).toBe(-1);
  });

  it("reads a stored round safely and keeps only this deck's cards", () => {
    const ids = new Set(deck.map((card) => card.id));
    expect(roundKey("lists")).toBe("pylabs:flashcards:lists");
    expect(parseRound(null, ids)).toEqual(EMPTY_ROUND);
    expect(parseRound("not json", ids)).toEqual(EMPTY_ROUND);
    expect(parseRound("[1,2]", ids)).toEqual({ cards: null, grades: {} });
    expect(parseRound(JSON.stringify({ cards: ["b", "zz", 3], grades: { a: true, b: "yes", zz: false } }), ids)).toEqual({ cards: ["b"], grades: { a: true } });
    expect(parseRound(JSON.stringify({ cards: ["zz"], grades: {} }), ids)).toEqual({ cards: null, grades: {} });
  });
});
