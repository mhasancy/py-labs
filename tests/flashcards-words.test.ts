import { readFileSync } from "node:fs";
import { describe, expect, it } from "vite-plus/test";
import { REFERENCE, lessonPosition } from "../src/content";
import { glossaryCards, isWordCardId } from "../src/lib/glossary-cards";

const order = new Map([["intro", 0], ["lists", 1], ["loops", 2]]);
const position = (id: string) => order.get(id) ?? -1;

describe("Python words deck", () => {
  it("collapses duplicate words, keeps the first and sorts by first lesson", () => {
    const cards = glossaryCards(
      [
        { name: "append()", summary: "Adds an item.", usedIn: [{ lessonId: "lists" }] },
        { name: "print()", summary: "Shows text.", usedIn: [{ lessonId: "loops" }, { lessonId: "intro" }] },
        { name: "PRINT()", summary: "Duplicate.", usedIn: [{ lessonId: "intro" }] },
        { name: "unused", summary: "Not in a lesson." },
        { name: "gone", summary: "Lesson removed.", usedIn: [{ lessonId: "missing" }] },
        { name: " ", summary: "No name.", usedIn: [{ lessonId: "intro" }] },
      ],
      position,
    );
    expect(cards).toEqual([
      { id: "word:print()", front: "print()", back: "Shows text." },
      { id: "word:append()", front: "append()", back: "Adds an item." },
    ]);
  });

  it("builds real cards with a front, a back and a word: id", () => {
    const cards = glossaryCards(REFERENCE.flatMap((group) => group.entries), lessonPosition);
    expect(cards.length).toBeGreaterThan(20);
    for (const card of cards) {
      expect(card.front.length).toBeGreaterThan(0);
      expect(card.back.length).toBeGreaterThan(0);
      expect(isWordCardId(card.id)).toBe(true);
    }
    expect(new Set(cards.map((card) => card.id.toLowerCase())).size).toBe(cards.length);
  });

  it("never sends a word card to the review writer", () => {
    const deck = readFileSync("src/components/flashcard-deck.tsx", "utf8");
    expect(deck).toMatch(/if \(!isWord\(currentCard\)\) void gradeFlashcard\(/);
    expect(deck).toMatch(/!isWord\(currentCard\)\) loadBack\(/);
  });
});
