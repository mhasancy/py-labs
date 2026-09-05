"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, RotateCcw } from "lucide-react";
import { Badge, Button, Card, Field } from "@/components/ui";
import type { QuizQuestion } from "@/content";

type Deck = {
  id: string;
  title: string;
  questions: QuizQuestion[];
};

type FlashcardDeckProps = {
  decks: Deck[];
  signedIn: boolean;
};

const ALL_DECKS = "all";

/** Fisher-Yates gives each selected deck a fresh order without mutating content data. */
function shuffle<T>(items: T[]): T[] {
  const cards = [...items];
  for (let index = cards.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [cards[index], cards[randomIndex]] = [cards[randomIndex], cards[index]];
  }
  return cards;
}

export function FlashcardDeck({ decks, signedIn }: FlashcardDeckProps) {
  const allQuestions = useMemo(
    () => decks.flatMap((deck) => deck.questions),
    [decks],
  );
  const [deckId, setDeckId] = useState(ALL_DECKS);
  const [cards, setCards] = useState(() => shuffle(allQuestions));
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const currentCard = cards[cardIndex];
  const selectedDeck = decks.find((deck) => deck.id === deckId);
  const deckTitle = selectedDeck?.title ?? "All modules";

  function resetDeck(nextDeckId: string) {
    const nextCards =
      nextDeckId === ALL_DECKS
        ? allQuestions
        : (decks.find((deck) => deck.id === nextDeckId)?.questions ?? []);
    setDeckId(nextDeckId);
    setCards(shuffle(nextCards));
    setCardIndex(0);
    setFlipped(false);
  }

  function moveCard(offset: number) {
    if (!cards.length) return;
    setCardIndex((current) => (current + offset + cards.length) % cards.length);
    setFlipped(false);
  }

  function handleCardKeys(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      setFlipped((current) => !current);
      return;
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      moveCard(1);
      return;
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      moveCard(-1);
    }
  }

  if (!currentCard) {
    return (
      <Card className="p-6 text-center">
        <p className="font-medium">This deck has no cards yet.</p>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      {!signedIn ? (
        <Card className="border-primary/30 bg-primary/5 p-4 text-sm text-muted-fg">
          Flashcards work without an account.{" "}
          <Link
            href="/signin"
            className="font-medium text-primary underline underline-offset-2"
          >
            Sign in
          </Link>{" "}
          to save quiz results, review cards, and course progress.
        </Card>
      ) : null}

      <Card className="p-4 sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <Field label="Deck" htmlFor="flashcard-deck">
            <select
              id="flashcard-deck"
              value={deckId}
              onChange={(event) => resetDeck(event.target.value)}
              className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/25 sm:w-72"
              data-testid="select-deck"
            >
              <option value={ALL_DECKS}>All modules</option>
              {decks.map((deck) => (
                <option key={deck.id} value={deck.id}>
                  {deck.title}
                </option>
              ))}
            </select>
          </Field>
          <div className="flex items-center gap-2">
            <Badge tone="primary">{deckTitle}</Badge>
            <span className="text-sm tabular-nums text-muted-fg">
              {cardIndex + 1}/{cards.length}
            </span>
          </div>
        </div>
      </Card>

      <div
        className="relative overflow-hidden rounded-2xl border border-border/80 bg-gradient-to-b from-card via-card to-primary/5 p-6 shadow-[var(--shadow-card)] outline-none focus-visible:ring-2 focus-visible:ring-primary/25 sm:p-9 hover-lift transition-all"
        tabIndex={0}
        onKeyDown={handleCardKeys}
        aria-label="Flashcard. Press space or enter to flip. Use arrow keys to move between cards."
      >
        <div className="flex items-center justify-between gap-3">
          <Badge tone={flipped ? "good" : "primary"}>
            {flipped ? "💡 Answer" : "❓ Question"}
          </Badge>
          <span className="text-xs text-muted-fg bg-bg-subtle px-2.5 py-1 rounded-md border border-border/50">
            Press <kbd className="font-mono font-bold text-fg">Space</kbd> or <kbd className="font-mono font-bold text-fg">Enter</kbd> to flip
          </span>
        </div>

        {flipped ? (
          <div className="mt-8 min-h-52" data-testid="text-card-back">
            <p className="text-xs font-bold tracking-[0.14em] text-good uppercase">
              Correct answer
            </p>
            <div
              className="quiz-prompt mt-2 text-xl font-bold text-fg whitespace-pre-wrap font-mono leading-relaxed"
              dangerouslySetInnerHTML={{
                __html: currentCard.options[currentCard.answer],
              }}
            />
            <div className="mt-6 border-t border-border/60 pt-5 bg-card/50 rounded-xl p-4 border">
              <p className="text-xs font-bold tracking-[0.14em] text-muted-fg uppercase">
                Explanation
              </p>
              <div
                className="quiz-prompt mt-2 text-sm leading-relaxed text-muted-fg"
                dangerouslySetInnerHTML={{ __html: currentCard.explain }}
              />
            </div>
          </div>
        ) : (
          <div
            className="mt-8 flex min-h-52 items-center"
            data-testid="text-card-front"
          >
            {/*
              Prompts are authored HTML in the content bundle — some embed a
              <pre> code block — so they render the same way the quiz renders
              them. Same trust boundary: the content ships with the app and
              never comes from a user.
            */}
            <div
              className="quiz-prompt text-xl font-bold leading-relaxed text-fg"
              dangerouslySetInnerHTML={{ __html: currentCard.q }}
            />
          </div>
        )}

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-5">
          <Button
            type="button"
            variant="outline"
            onClick={() => moveCard(-1)}
            aria-label="Previous card"
          >
            <ArrowLeft size={16} /> Previous
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => setFlipped((current) => !current)}
            data-testid="button-flip"
            className="font-medium"
          >
            <RotateCcw size={16} /> {flipped ? "Show question" : "Flip to answer"}
          </Button>
          <Button
            type="button"
            onClick={() => moveCard(1)}
            data-testid="button-next-card"
          >
            Next card <ArrowRight size={16} />
          </Button>
        </div>
      </div>
    </div>
  );
}
