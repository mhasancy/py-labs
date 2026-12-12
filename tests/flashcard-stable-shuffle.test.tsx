// @vitest-environment jsdom
/**
 * A server action such as the theme switch refreshes the page and passes new
 * deck objects holding the same cards. The card on screen must stay put.
 */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

vi.mock("server-only", () => ({}));
vi.mock("@/app/actions/learn", () => ({ revealFlashcardAnswer: vi.fn() }));

const { FlashcardDeck } = await import("@/components/flashcard-deck");

const question = (n: number) => ({ id: `q${n}`, q: `Card text number ${n}`, kind: "concept", options: ["a", "b"] }) as never;
const makeDecks = () => [
  { id: "m1", title: "Python Basics", questions: Array.from({ length: 30 }, (_, n) => question(n)) },
];

function shownCard() {
  const matches = screen.queryAllByText(/^Card text number \d+$/);
  expect(matches.length).toBeGreaterThan(0);
  return matches[0].textContent;
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("FlashcardDeck shuffle", () => {
  it("keeps the same card when the page hands over new deck objects", () => {
    let seed = 1;
    vi.spyOn(Math, "random").mockImplementation(() => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    });
    const heading = <h1>Flashcards</h1>;
    const { rerender } = render(<FlashcardDeck decks={makeDecks()} signedIn heading={heading} />);
    const before = shownCard();
    rerender(<FlashcardDeck decks={makeDecks()} signedIn heading={heading} />);
    rerender(<FlashcardDeck decks={makeDecks()} signedIn heading={heading} />);
    expect(shownCard()).toBe(before);
  });
});
