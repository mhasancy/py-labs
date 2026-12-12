// @vitest-environment jsdom
/** The warm-up links `/flashcards?deck=<module>`: that deck opens first, an unknown id opens all decks. */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

vi.mock("server-only", () => ({}));
vi.mock("@/app/actions/learn", () => ({ revealFlashcardAnswer: vi.fn() }));

const { FlashcardDeck } = await import("@/components/flashcard-deck");

const question = (id: string, q: string) => ({ id, q, kind: "concept", options: ["a", "b"] }) as never;
const decks = [
  { id: "m1", title: "Python Basics", questions: [question("q1", "First basics question")] },
  { id: "m3", title: "Sequences", questions: [question("q2", "First sequences question")] },
];

afterEach(cleanup);

describe("FlashcardDeck initial deck", () => {
  it("opens the named deck", () => {
    render(<FlashcardDeck decks={decks} signedIn heading={<h1>Flashcards</h1>} initialDeckId="m3" />);
    expect(screen.getAllByText(/Sequences/).length).toBeGreaterThan(0);
    expect(screen.queryByText("First basics question")).toBeNull();
  });

  it("opens all decks for an unknown id", () => {
    render(<FlashcardDeck decks={decks} signedIn heading={<h1>Flashcards</h1>} initialDeckId="nope" />);
    expect(screen.getAllByText(/All modules/).length).toBeGreaterThan(0);
  });
});
