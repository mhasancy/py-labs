"use client";

import Link from "@/components/link";
import { useCallback, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { RotateCcw } from "lucide-react";
import { Pointer } from "@/components/run-it/section-head";
import { Button } from "@/components/ui";
import { Select } from "@/components/ui-select";
import { QuizPrompt, QuizText } from "@/components/python-code";
import { QuestionExtras } from "@/components/quiz-answer";
import { cn } from "@/lib/utils";
import type { PublicQuestion } from "@/lib/assessment-contract";
import { revealFlashcardAnswer } from "@/app/actions/learn";

type Deck = {
  id: string;
  title: string;
  questions: PublicQuestion[];
};

type CardBack =
  | { status: "loading" }
  | { status: "ready"; answer: string; explain: string }
  | { status: "error"; message: string };

type FlashcardDeckProps = {
  decks: Deck[];
  signedIn: boolean;
  /** The page's h1, beside the deck picker so both take one row. */
  heading: ReactNode;
  /** The shortcut list, under the card. */
  children?: ReactNode;
  /** A deck id to open first (the dashboard warm-up links `?deck=`); unknown ids open all decks. */
  initialDeckId?: string;
};

const ALL_DECKS = "all";

const emptySubscribe = () => () => {};

/** False during SSR and the hydration render, true once the client is live. */
function useIsClient() {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
}

/** Fisher-Yates gives each selected deck a fresh order without mutating content data. */
function shuffle<T>(items: T[]): T[] {
  const cards = [...items];
  for (let index = cards.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [cards[index], cards[randomIndex]] = [cards[randomIndex], cards[index]];
  }
  return cards;
}

export function FlashcardDeck({ decks, signedIn, heading, children, initialDeckId }: FlashcardDeckProps) {
  const allQuestions = useMemo(
    () => decks.flatMap((deck) => deck.questions),
    [decks],
  );
  const isClient = useIsClient();
  const [deckId, setDeckId] = useState(() => (decks.some((deck) => deck.id === initialDeckId) ? initialDeckId! : ALL_DECKS));
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [backs, setBacks] = useState<Record<string, CardBack>>({});

  const deckQuestions = useMemo(
    () =>
      deckId === ALL_DECKS
        ? allQuestions
        : (decks.find((deck) => deck.id === deckId)?.questions ?? []),
    [deckId, decks, allQuestions],
  );

  // Server and the hydration render use the deterministic content order; only
  // once the client is live does the deck shuffle. A random initializer would
  // run Math.random() on both sides and desync the server-rendered HTML.
  const cards = useMemo(
    () => (isClient ? shuffle(deckQuestions) : deckQuestions),
    [isClient, deckQuestions],
  );

  const currentCard = cards[cardIndex];
  const currentBack = currentCard ? backs[currentCard.id] : undefined;

  /** Fetches a card's answer on first flip; later flips reuse it. */
  const loadBack = useCallback((questionId: string) => {
    const existing = backs[questionId];
    if (existing && existing.status !== "error") return;
    setBacks((current) => ({ ...current, [questionId]: { status: "loading" } }));
    void revealFlashcardAnswer(questionId).then(
      (result) => setBacks((current) => ({
        ...current,
        [questionId]: result.ok
          ? { status: "ready", answer: result.data.answer, explain: result.data.explain }
          : { status: "error", message: result.message },
      })),
      () => setBacks((current) => ({
        ...current,
        [questionId]: { status: "error", message: "The answer could not be loaded. Check your connection and flip again." },
      })),
    );
  }, [backs]);

  const flip = useCallback(() => {
    if (!flipped && currentCard) loadBack(currentCard.id);
    setFlipped(!flipped);
  }, [flipped, currentCard, loadBack]);
  const selectedDeck = decks.find((deck) => deck.id === deckId);
  const deckTitle = selectedDeck?.title ?? "All modules";

  function resetDeck(nextDeckId: string) {
    setDeckId(nextDeckId);
    setCardIndex(0);
    setFlipped(false);
  }

  function moveCard(offset: number) {
    if (!cards.length) return;
    setCardIndex((current) => (current + offset + cards.length) % cards.length);
    setFlipped(false);
  }

  function handleCardKeys(event: React.KeyboardEvent<HTMLDivElement>) {
    // Let controls inside the card (deck select, Previous/Flip/Next) own their
    // own keys; otherwise Space on the select would flip the card too.
    // A code pane keeps its arrow keys, to scroll a long line.
    if ((event.target as HTMLElement).closest("button, a, select, input, pre[tabindex]")) return;
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      flip();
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

  /** Tapping anywhere on the card flips it, except on the controls themselves. */
  function handleCardClick(event: React.MouseEvent<HTMLDivElement>) {
    if ((event.target as HTMLElement).closest("button, a, select, input")) return;
    flip();
  }

  if (!currentCard) {
    return <p className="py-2 text-lede">This deck has no cards yet.</p>;
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-block gap-y-3">
        {heading}
        <div className="flex min-w-0 items-center gap-4 max-sm:w-full max-sm:justify-between">
          <Select
            id="flashcard-deck"
            value={deckId}
            onValueChange={resetDeck}
            aria-label="Choose a deck"
            data-testid="select-deck"
            className="w-72 max-w-full min-w-0"
            options={[
              { value: ALL_DECKS, label: "All modules" },
              ...decks.map((deck) => ({ value: deck.id, label: deck.title })),
            ]}
          />
          <p className="shrink-0 text-base text-muted-foreground">
            <span className="sr-only">{deckTitle}, card </span>
            <span className="tabular-nums">
              {cardIndex + 1}/{cards.length}
            </span>
          </p>
        </div>
      </div>

      <div className="bench-work flashcard-perspective">
        {/* The card turns over: question on the page ground, answer on the brand field.
            A long question scrolls inside it; its controls stay at its foot. */}
        <div
          className={cn(
            "flex h-full min-h-88 cursor-pointer flex-col overflow-y-auto rounded-lg border px-panel transition-colors duration-(--motion-base) ease-crisp sm:px-column",
            flipped ? "field border-primary" : "border-border bg-popover",
          )}
          tabIndex={0}
          onKeyDown={handleCardKeys}
          onClick={handleCardClick}
          aria-label="Flashcard. Click, or press space or enter to flip. Use arrow keys to move between cards."
        >
          <div className="flex shrink-0 grow flex-col py-panel">
            {flipped ? (
              <div key="answer" className="flashcard-face-in my-auto flex flex-col" data-testid="text-card-back">
                <p className="text-base font-semibold">Correct answer</p>
                {currentBack?.status === "ready" ? (
                  <>
                    <div className="mt-2 text-title break-words">
                      <QuizText text={currentBack.answer} />
                    </div>
                    <div className="mt-block border-t-2 border-primary-foreground pt-4">
                      <p className="text-base font-semibold">Explanation</p>
                      <div className="measure mt-1 text-base">
                        <QuizText text={currentBack.explain} />
                      </div>
                    </div>
                  </>
                ) : currentBack?.status === "error" ? (
                  <p role="alert" className="mt-3 text-item" data-testid="text-card-error">
                    {currentBack.message}
                  </p>
                ) : (
                  <p role="status" className="mt-3 text-base">
                    Loading answer…
                  </p>
                )}
              </div>
            ) : (
              <div key="question" className="flashcard-face-in my-auto flex flex-col" data-testid="text-card-front">
                {/*
                  Prompts are authored HTML in the content bundle, some embed a
                  <pre> code block, so QuizPrompt keeps the same trust boundary
                  while rendering each snippet as a numbered, highlighted block.
                */}
                <div className="text-left text-title text-foreground">
                  <QuizPrompt html={currentCard.q} />
                </div>
                {currentCard.kind === "fill-blank" ? (
                  <div className="mt-4 space-y-3 text-left">
                    <QuestionExtras question={currentCard} />
                  </div>
                ) : null}
              </div>
            )}
          </div>

          <div className={cn("sticky bottom-0 z-10 grid grid-cols-2 items-center gap-2 border-t bg-inherit py-3 sm:flex sm:justify-between", flipped ? "border-primary-foreground" : "border-border-subtle")}>
            <Button type="button" variant={flipped ? "inverse-outline" : "outline"} onClick={() => moveCard(-1)} aria-label="Previous card">
              Previous
            </Button>
            <Button type="button" variant={flipped ? "inverse-outline" : "outline"} onClick={flip} className="max-sm:order-first max-sm:col-span-2" data-testid="button-flip">
              <RotateCcw aria-hidden="true" /> {flipped ? "Show question" : "Flip to answer"}
            </Button>
            <Button type="button" variant={flipped ? "inverse" : "primary"} onClick={() => moveCard(1)} data-testid="button-next-card">
              <Pointer /> Next card
            </Button>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-column gap-y-2 text-sm text-muted-foreground">
        {children}
        {!signedIn ? (
          <p>
            <Link href="/signin?next=/flashcards" className="font-semibold text-foreground underline underline-offset-4">
              Sign in
            </Link>{" "}
            to save quiz results and course progress.
          </p>
        ) : null}
      </div>
    </>
  );
}
