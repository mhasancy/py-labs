"use client";

import Link from "next/link";
import { useCallback, useMemo, useState, useSyncExternalStore } from "react";
import { ArrowLeft, ArrowRight, HelpCircle, Lightbulb, RotateCcw } from "lucide-react";
import { Badge, Button, Card, Field, Select } from "@/components/ui";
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

export function FlashcardDeck({ decks, signedIn }: FlashcardDeckProps) {
  const allQuestions = useMemo(
    () => decks.flatMap((deck) => deck.questions),
    [decks],
  );
  const isClient = useIsClient();
  const [deckId, setDeckId] = useState(ALL_DECKS);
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
    if ((event.target as HTMLElement).closest("button, a, select, input")) return;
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
    return (
      <Card className="p-6 text-center">
        <p className="font-medium">This deck has no cards yet.</p>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      {!signedIn ? (
        <Card className="border-primary-border bg-primary-subtle p-4 text-sm text-muted-foreground">
          Flashcards work without an account.{" "}
          <Link
            href="/signin"
            className="font-medium text-primary-text underline underline-offset-2"
          >
            Sign in
          </Link>{" "}
          to save quiz results, review cards, and course progress.
        </Card>
      ) : null}

      <Card className="p-4 sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <Field label="Deck" htmlFor="flashcard-deck">
            <Select
              id="flashcard-deck"
              value={deckId}
              onValueChange={resetDeck}
              aria-label="Choose a deck"
              data-testid="select-deck"
              className="sm:w-72"
              options={[
                { value: ALL_DECKS, label: "All modules" },
                ...decks.map((deck) => ({ value: deck.id, label: deck.title })),
              ]}
            />
          </Field>
          <div className="flex items-center gap-2">
            <Badge tone="primary">{deckTitle}</Badge>
            <span className="text-sm tabular-nums text-muted-foreground">
              {cardIndex + 1}/{cards.length}
            </span>
          </div>
        </div>
      </Card>

      <div className="flashcard-perspective relative">
        {/* Offset layers behind the active card sell the "stack of cards" look. */}
        <div
          aria-hidden="true"
          className="absolute inset-x-6 -bottom-2.5 h-full rounded-3xl border border-border-subtle bg-muted"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-3 -bottom-1.5 h-full rounded-3xl border border-border bg-card"
        />

        <div
          className={cn(
            "flashcard-surface group relative overflow-hidden rounded-3xl border bg-card p-5 shadow-[var(--shadow-card)] outline-none transition-all sm:p-8",
            "cursor-pointer focus-visible:ring-2 focus-visible:ring-primary-border",
            flipped ? "border-success-border" : "border-primary-border",
          )}
          tabIndex={0}
          onKeyDown={handleCardKeys}
          onClick={handleCardClick}
          aria-label="Flashcard. Click, or press space or enter to flip. Use arrow keys to move between cards."
        >
          {/* Accent bar doubles as the state cue: question vs. answer. */}
          <span
            aria-hidden="true"
            className={cn(
              "absolute inset-x-0 top-0 h-1 transition-colors",
              flipped
                ? "bg-gradient-to-r from-success-subtle via-success to-success-subtle"
                : "bg-gradient-to-r from-primary-subtle via-primary to-primary-subtle",
            )}
          />

          <div className="flex items-center justify-between gap-3">
            <Badge tone={flipped ? "good" : "primary"} className="gap-1.5">
              {flipped ? <Lightbulb size={13} /> : <HelpCircle size={13} />}
              {flipped ? "Answer" : "Question"}
            </Badge>
            <span className="hidden items-center gap-1.5 text-xs text-muted-foreground sm:inline-flex">
              <kbd className="rounded-md border border-border-subtle bg-muted px-1.5 py-0.5 font-mono text-2xs font-semibold text-foreground">
                Space
              </kbd>
              or
              <kbd className="rounded-md border border-border-subtle bg-muted px-1.5 py-0.5 font-mono text-2xs font-semibold text-foreground">
                Enter
              </kbd>
              to flip
            </span>
          </div>

          <div className="flashcard-perspective mt-6">
            {flipped ? (
              <div
                key="answer"
                className="flashcard-face-in flex min-h-[15rem] flex-col justify-center sm:min-h-[17rem]"
                data-testid="text-card-back"
              >
                <p className="text-2xs font-bold tracking-[0.2em] text-success-text uppercase">
                  Correct answer
                </p>
                {currentBack?.status === "ready" ? (
                  <>
                    <div className="mt-3 text-xl font-semibold break-words text-foreground leading-relaxed sm:text-2xl">
                      <QuizText text={currentBack.answer} />
                    </div>
                    <div className="mt-6 rounded-2xl border border-border-subtle bg-muted p-4">
                      <p className="text-2xs font-bold tracking-[0.2em] text-muted-foreground uppercase">
                        Explanation
                      </p>
                      <div className="mt-2 text-sm leading-relaxed text-muted-foreground">
                        <QuizText text={currentBack.explain} />
                      </div>
                    </div>
                  </>
                ) : currentBack?.status === "error" ? (
                  <p role="alert" className="mt-3 text-sm font-medium text-danger-text" data-testid="text-card-error">
                    {currentBack.message}
                  </p>
                ) : (
                  <p role="status" className="mt-3 text-sm text-muted-foreground">
                    Loading answer…
                  </p>
                )}
              </div>
            ) : (
              <div
                key="question"
                className="flashcard-face-in flex min-h-[15rem] flex-col justify-center sm:min-h-[17rem]"
                data-testid="text-card-front"
              >
                <p className="text-center text-2xs font-bold tracking-[0.2em] text-primary-text uppercase">
                  Prompt
                </p>
                {/*
                  Prompts are authored HTML in the content bundle, some embed a
                  <pre> code block, so QuizPrompt keeps the same trust boundary
                  while rendering each snippet as a numbered, highlighted block.
                */}
                <div className="mt-4 text-left text-xl font-semibold tracking-wide leading-relaxed text-foreground sm:text-2xl">
                  <QuizPrompt html={currentCard.q} />
                </div>
                {currentCard.kind === "fill-blank" ? (
                  <div className="mt-4 space-y-3 text-left">
                    <QuestionExtras question={currentCard} />
                  </div>
                ) : null}
                <p className="mt-6 text-center text-xs text-muted-foreground">
                  Click the card or press Space to reveal the answer
                </p>
              </div>
            )}
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-5">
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
              onClick={flip}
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
    </div>
  );
}
