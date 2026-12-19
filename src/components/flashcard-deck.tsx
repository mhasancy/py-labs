"use client";

import Link from "@/components/link";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { RotateCcw } from "lucide-react";
import { Pointer } from "@/components/run-it/section-head";
import { Button } from "@/components/ui";
import { Select } from "@/components/ui-select";
import { QuizPrompt, QuizText } from "@/components/python-code";
import { QuestionExtras } from "@/components/quiz-answer";
import { cn } from "@/lib/utils";
import type { PublicQuestion } from "@/lib/assessment-contract";
import { gradeFlashcard, revealFlashcardAnswer } from "@/app/actions/learn";
import { markLearningDirty } from "@/lib/learning-refresh";
import type { WordCard } from "@/lib/glossary-cards";
import { EMPTY_ROUND, nextUngraded, parseRound, restartRound, roundCards, roundKey, roundSummary, type Round } from "@/lib/flashcard-piles";

type Deck = {
  id: string;
  title: string;
  /** Quiz questions, or word cards (plan T14) that carry their own back. */
  questions: (PublicQuestion | WordCard)[];
};

const isWord = (card: PublicQuestion | WordCard): card is WordCard => "front" in card;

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
const GUEST_NOTE_KEY = "pylabs:flashcards:guest-note";

/** sessionStorage can be missing or refuse writes (private windows); the round then lives in memory only. */
function readStore(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}
function writeStore(key: string, value: string) {
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    // Memory only.
  }
}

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
    // "All modules" mixes the quiz decks; the Python words deck stays on its own.
    () => decks.flatMap((deck) => deck.questions.filter((card) => !isWord(card))),
    [decks],
  );
  const isClient = useIsClient();
  const [deckId, setDeckId] = useState(() =>
    initialDeckId === ALL_DECKS || !decks.length
      ? ALL_DECKS
      : decks.some((deck) => deck.id === initialDeckId)
        ? initialDeckId!
        // An absent or unknown id opens the first deck; "All modules" stays in the menu (plan V6).
        : decks[0].id,
  );
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [backs, setBacks] = useState<Record<string, CardBack>>({});
  const [rounds, setRounds] = useState<Record<string, Round>>({});
  const [guestNote, setGuestNote] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);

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
  // The shuffle keys on the card ids, not the array: a server action such as
  // the theme switch refreshes the page and hands over new deck objects with
  // the same cards, and that must not reshuffle the card on screen.
  const deckSignature = useMemo(
    () => deckQuestions.map((question) => question.id).join("\u0000"),
    [deckQuestions],
  );
  const shuffledIds = useMemo(
    () => (isClient && deckSignature ? shuffle(deckSignature.split("\u0000")) : null),
    [isClient, deckSignature],
  );
  const shuffled = useMemo(() => {
    if (!shuffledIds) return deckQuestions;
    const byId = new Map(deckQuestions.map((question) => [question.id, question]));
    return shuffledIds.flatMap((id) => {
      const question = byId.get(id);
      return question ? [question] : [];
    });
  }, [shuffledIds, deckQuestions]);

  // The round (which cards are in play and how each was graded) survives a
  // reload through sessionStorage; it is read only once the client is live.
  const deckIds = useMemo(() => new Set(deckQuestions.map((question) => question.id)), [deckQuestions]);
  const round = useMemo(
    () => rounds[deckId] ?? (isClient ? parseRound(readStore(roundKey(deckId)), deckIds) : EMPTY_ROUND),
    [rounds, deckId, isClient, deckIds],
  );
  const cards = useMemo(() => roundCards(shuffled, round), [shuffled, round]);
  const summary = roundSummary(cards, round.grades);

  const currentCard = cards[Math.min(cardIndex, cards.length - 1)];
  const currentBack = currentCard ? backs[currentCard.id] : undefined;
  // A quiz card is graded after its answer shows; a word card carries its meaning.
  const gradeReady = Boolean(currentCard && (isWord(currentCard) || currentBack?.status === "ready"));

  // A finished round replaces the card: keyboard focus moves to its title.
  // Only when it finishes now, not when a page opens on a finished round.
  const wasDone = useRef(summary.done);
  useEffect(() => {
    if (summary.done && !wasDone.current) document.getElementById("flashcard-round-title")?.focus();
    wasDone.current = summary.done;
  }, [summary.done]);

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
    // A word card carries its meaning; only quiz questions ask the server.
    if (!flipped && currentCard && !isWord(currentCard)) loadBack(currentCard.id);
    setFlipped(!flipped);
  }, [flipped, currentCard, loadBack]);
  const selectedDeck = decks.find((deck) => deck.id === deckId);
  const deckTitle = selectedDeck?.title ?? "All modules";

  function resetDeck(nextDeckId: string) {
    setDeckId(nextDeckId);
    setCardIndex(0);
    setFlipped(false);
    setSaveError(null);
  }

  function saveRound(next: Round) {
    setRounds((current) => ({ ...current, [deckId]: next }));
    writeStore(roundKey(deckId), JSON.stringify(next));
  }

  /** Starts a new round: the still-learning cards only, or the whole deck. */
  function startRound(next: Round) {
    saveRound(next);
    setCardIndex(0);
    setFlipped(false);
    requestAnimationFrame(() => cardRef.current?.focus());
  }

  /** Sorts the flipped card into a pile, saves "Still learning" to review, then moves on. */
  function grade(known: boolean) {
    if (!currentCard || !flipped || !gradeReady) return;
    const grades = { ...round.grades, [currentCard.id]: known };
    saveRound({ ...round, grades });
    setSaveError(null);
    // Review holds quiz questions only; a word card's grade stays in this round.
    if (!isWord(currentCard)) void gradeFlashcard({ questionId: currentCard.id, known }).then(
      (result) => {
        if (!result.ok) setSaveError(result.message);
        else if (result.data.saved) markLearningDirty();
      },
      () => setSaveError("The card could not be added to review. Check your connection."),
    );
    if (!known && !signedIn && !isWord(currentCard) && !readStore(GUEST_NOTE_KEY)) {
      writeStore(GUEST_NOTE_KEY, "1");
      setGuestNote(true);
    }
    const index = cards.indexOf(currentCard);
    const next = nextUngraded(cards, grades, index);
    if (next >= 0) setCardIndex(next);
    setFlipped(false);
    requestAnimationFrame(() => cardRef.current?.focus());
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
    // A button or link keeps Space and Enter (they press it); the number and
    // arrow shortcuts still work after a click on Next or Flip.
    const target = event.target as HTMLElement;
    if (target.closest("select, input, textarea, [role='combobox']")) return;
    const onControl = target !== event.currentTarget && target.closest("button, a") !== null;
    if (target.closest("pre[tabindex]") && (event.key === "ArrowLeft" || event.key === "ArrowRight")) return;
    if (event.key === " " || event.key === "Enter") {
      if (onControl) return;
      event.preventDefault();
      flip();
      return;
    }
    if (flipped && (event.key === "1" || event.key === "2")) {
      event.preventDefault();
      grade(event.key === "2");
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
    // Selecting text to copy it is not a request to turn the card over.
    if (window.getSelection()?.toString()) return;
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
              {cards.indexOf(currentCard) + 1}/{cards.length}
            </span>
          </p>
        </div>
      </div>

      {summary.done ? (
        <section className="bench-work flex min-h-88 flex-col justify-center gap-4 rounded-lg border border-border bg-popover px-panel py-panel sm:px-column" aria-labelledby="flashcard-round-title" data-testid="flashcard-summary">
          <h2 id="flashcard-round-title" className="text-title" tabIndex={-1}>
            You know {summary.known} of {summary.total}.
          </h2>
          {summary.learning > 0 ? (
            <>
              <p className="text-base text-muted-foreground">
                Study the {summary.learning} still learning {summary.learning === 1 ? "card" : "cards"} again?
              </p>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="primary" onClick={() => startRound(restartRound(cards, round.grades))} data-testid="button-study-again">
                  Study {summary.learning} again
                </Button>
                <Button type="button" variant="outline" onClick={() => startRound(EMPTY_ROUND)}>
                  Start the whole deck
                </Button>
              </div>
            </>
          ) : (
            <>
              <p className="text-base text-muted-foreground">You know every card in this round.</p>
              <div>
                <Button type="button" variant="primary" onClick={() => startRound(EMPTY_ROUND)}>
                  Start the whole deck
                </Button>
              </div>
            </>
          )}
        </section>
      ) : (
      <div className="bench-work flashcard-perspective">
        {/* The card turns over: question on the page ground, answer on the brand field.
            A long question scrolls inside it; its controls stay at its foot. */}
        <div
          className={cn(
            "flex h-full min-h-88 cursor-pointer flex-col overflow-y-auto rounded-lg border px-panel transition-colors duration-(--motion-base) ease-crisp sm:px-column",
            flipped ? "field border-primary" : "border-border bg-popover",
          )}
          ref={cardRef}
          tabIndex={0}
          onKeyDown={handleCardKeys}
          onClick={handleCardClick}
          aria-label="Flashcard. Click, or press space or enter to flip. After flipping, press 1 for still learning or 2 for know it. Use arrow keys to move between cards."
        >
          <div className="flex shrink-0 grow flex-col py-panel">
            {flipped ? (
              <div key="answer" className="flashcard-face-in my-auto flex flex-col" data-testid="text-card-back">
                <p className="text-base font-semibold">{isWord(currentCard) ? "Meaning" : "Correct answer"}</p>
                {isWord(currentCard) ? (
                  <p className="measure mt-2 text-title break-words" data-testid="text-word-meaning">{currentCard.back}</p>
                ) : currentBack?.status === "ready" ? (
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
                <div role="group" aria-label="Did you know it?" className="mt-block flex flex-wrap items-center gap-2">
                  <Button type="button" variant="inverse-outline" onClick={() => grade(false)} disabled={!gradeReady} data-testid="button-still-learning">
                    Still learning
                  </Button>
                  <Button type="button" variant="inverse" onClick={() => grade(true)} disabled={!gradeReady} data-testid="button-know-it">
                    Know it
                  </Button>
                </div>
              </div>
            ) : (
              <div key="question" className="flashcard-face-in my-auto flex flex-col" data-testid="text-card-front">
                {/*
                  Prompts are authored HTML in the content bundle, some embed a
                  <pre> code block, so QuizPrompt keeps the same trust boundary
                  while rendering each snippet as a numbered, highlighted block.
                */}
                {isWord(currentCard) ? (
                  <p className="text-left text-title font-mono break-words text-foreground" data-testid="text-word-front">{currentCard.front}</p>
                ) : (
                  <div className="text-left text-title text-foreground">
                    <QuizPrompt html={currentCard.q} />
                  </div>
                )}
                {!isWord(currentCard) && currentCard.kind === "fill-blank" ? (
                  <div className="mt-4 space-y-3 text-left">
                    <QuestionExtras question={currentCard} />
                  </div>
                ) : null}
              </div>
            )}
          </div>

          <div className={cn("sticky bottom-0 z-(--layer-raised) grid grid-cols-2 items-center gap-2 border-t bg-inherit py-3 sm:flex sm:justify-between", flipped ? "border-primary-foreground" : "border-border-subtle")}>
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
      )}

      <div className="flex flex-wrap items-center justify-between gap-x-column gap-y-2 text-sm text-muted-foreground">
        {children}
        {summary.known + summary.learning > 0 && !summary.done ? (
          <p data-testid="flashcard-piles">
            {summary.known} known, {summary.learning} still learning
          </p>
        ) : null}
        {saveError ? (
          <p role="alert" className="text-danger-text">{saveError}</p>
        ) : null}
        {guestNote ? (
          <p role="status">Sign in to save cards you are still learning to your review list.</p>
        ) : null}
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
