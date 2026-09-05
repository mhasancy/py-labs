"use client";

import { useState } from "react";
import { submitReview } from "@/app/actions/learn";
import { Badge, Button, Card, Progress } from "@/components/ui";
import type { QuizQuestion } from "@/content";

type ReviewCard = {
  lessonId: string;
  questionIndex: number;
  question: QuizQuestion;
};

type ReviewSessionProps = {
  cards: ReviewCard[];
};

export function ReviewSession({ cards }: ReviewSessionProps) {
  /*
    The deck is snapshotted at mount and never replaced.

    Saving an answer revalidates /review, and the server recomputes the due list
    without the card just answered. The `cards` prop therefore shrinks by one on
    every answer while this component holds its own index into it, which used to
    skip a card each time: seven due cards ran "1 of 7", "2 of 6", "3 of 5",
    "4 of 4", then declared the session finished with three cards still due. The
    skipped cards were never marked reviewed, so the same ones resurfaced while
    others never came up at all.

    Pinning the list means the session works through exactly the cards it opened
    with. A card that becomes due mid-session waits for the next one, which is
    the correct trade: a session with a moving target cannot be finished.
  */
  const [deck] = useState(cards);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [correctCount, setCorrectCount] = useState(0);

  const card = deck[index];
  const complete = index >= deck.length;
  const question = card?.question;
  const isCorrect = selected === question?.answer;

  async function chooseOption(optionIndex: number) {
    if (!card || selected !== null || saving) return;

    const correct = optionIndex === card.question.answer;
    setSelected(optionIndex);
    setSaving(true);
    setSaveMessage(null);
    if (correct) setCorrectCount((count) => count + 1);

    const result = await submitReview(
      card.lessonId,
      card.questionIndex,
      correct,
    );
    setSaving(false);
    if (!result.ok) setSaveMessage(result.message);
  }

  function nextCard() {
    setIndex((current) => current + 1);
    setSelected(null);
    setSaveMessage(null);
  }

  if (complete) {
    return (
      <Card className="space-y-4 p-5 text-center sm:p-6">
        <Badge tone="good" className="mx-auto w-fit">
          Session complete
        </Badge>
        <div>
          <h2 className="text-xl font-semibold">Your review is finished</h2>
          <p className="mt-2 text-sm text-muted-fg">
            You recalled {correctCount} of {deck.length} cards. Correct answers
            move to the next interval; missed cards return to the first box.
          </p>
        </div>
      </Card>
    );
  }

  if (!card || !question) return null;

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Badge tone="primary">
          Card {index + 1} of {deck.length}
        </Badge>
        <span className="text-sm text-muted-fg">Choose one answer</span>
      </div>
      <Progress
        value={((index + (selected !== null ? 1 : 0)) / deck.length) * 100}
        className="mt-4"
        label={`Review progress: card ${index + 1} of ${deck.length}`}
      />

      {/*
        Prompts are authored HTML in the content bundle, matching how the quiz
        renders them. The content ships with the app, so this is the same trust
        boundary, not user input.
      */}
      <div
        className="quiz-prompt mt-6 text-xl font-semibold"
        dangerouslySetInnerHTML={{ __html: question.q }}
      />
      <div className="mt-5 grid gap-3" role="group" aria-label="Answer options">
        {question.options.map((option, optionIndex) => {
          const isAnswer = optionIndex === question.answer;
          const isSelected = optionIndex === selected;
          const revealStyle =
            selected === null
              ? ""
              : isAnswer
                ? "border-good bg-good/12 text-good"
                : isSelected
                  ? "border-bad bg-bad/12 text-bad"
                  : "opacity-65";

          return (
            <Button
              key={`${optionIndex}-${option}`}
              type="button"
              variant="outline"
              className={`h-auto min-h-11 w-full items-start justify-start px-4 py-3 text-left ${revealStyle}`}
              aria-pressed={isSelected}
              disabled={selected !== null || saving}
              onClick={() => chooseOption(optionIndex)}
              data-testid={`option-${optionIndex}`}
            >
              <span className="mr-3 shrink-0 font-semibold mt-0.5">
                {String.fromCharCode(65 + optionIndex)}
              </span>
              {/* Options may contain code or multi-line output */}
              <span
                className="quiz-prompt min-w-0 flex-1 break-words font-mono text-[13px] whitespace-pre-wrap leading-relaxed"
                dangerouslySetInnerHTML={{ __html: option }}
              />
            </Button>
          );
        })}
      </div>

      {selected !== null ? (
        <div
          className={`mt-5 rounded-lg border p-4 text-sm ${
            isCorrect ? "border-good/30 bg-good/10" : "border-bad/30 bg-bad/10"
          }`}
          role="status"
          data-testid="text-review-feedback"
        >
          <p
            className={
              isCorrect ? "font-medium text-good" : "font-medium text-bad"
            }
          >
            {isCorrect ? "Correct" : "Not quite"}
          </p>
          <div
            className="quiz-prompt mt-1 text-muted-fg"
            dangerouslySetInnerHTML={{ __html: question.explain }}
          />
          {saveMessage ? (
            <p className="mt-2 text-bad">{saveMessage}</p>
          ) : saving ? (
            <p className="mt-2 text-muted-fg">Saving your review…</p>
          ) : null}
        </div>
      ) : null}

      {selected !== null ? (
        <div className="mt-5 flex justify-end">
          <Button
            type="button"
            onClick={nextCard}
            disabled={saving}
            data-testid="button-next-review"
          >
            {index + 1 === deck.length ? "Finish review" : "Next card"}
          </Button>
        </div>
      ) : null}
    </Card>
  );
}
