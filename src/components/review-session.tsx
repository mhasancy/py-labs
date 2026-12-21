"use client";
import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { emitReviewAnswered } from "@/lib/review-events";
import { submitReview } from "@/app/actions/learn";
import { markLearningDirty } from "@/lib/learning-refresh";
import { emitBadgeEarned } from "@/components/xp-toast";
import { renderInlineCode } from "@/components/python-code";
import { AnswerInput, AnswerReview, QuestionPrompt, answersOnChoose } from "@/components/quiz-answer";
import { Badge, Button, ButtonLink, Progress } from "@/components/ui";
import { isAnswered } from "@/lib/quiz-kinds";
import type { QuizResponse, ReviewResult } from "@/lib/assessment-contract";
import type { DueReviewCard } from "@/lib/assessment";

/**
 * One pass through the due cards. A one-click kind (choice, true or false) is
 * checked as soon as it is chosen; the other kinds wait for "Check answer".
 * The server grades and schedules every card.
 */
export function ReviewSession({ cards }: { cards: DueReviewCard[] }) {
  const [deck] = useState(cards);
  const [index, setIndex] = useState(0);
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState<QuizResponse | undefined>(undefined);
  const [message, setMessage] = useState<string | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [result, setResult] = useState<ReviewResult | null>(null);
  const router = useRouter();
  const promptId = useId();
  const card = deck[index];

  async function check(response: QuizResponse) {
    if (!card || saving || result) return;
    setSaving(true);
    setDraft(response);
    setMessage(null);
    try {
      const saved = await submitReview({
        id: card.id,
        questionId: card.questionId,
        revision: card.revision,
        curriculumRevision: card.curriculumRevision,
        ...response,
      });
      if (saved.ok) {
        setResult(saved.data);
        markLearningDirty();
        emitReviewAnswered();
        if (saved.data.correct) setCorrectCount((count) => count + 1);
        emitBadgeEarned(saved.data.newAchievements);
      } else {
        setMessage(saved.message);
      }
    } catch {
      setMessage("Could not save your review. Check your connection, then retry or refresh.");
    } finally {
      setSaving(false);
    }
  }

  function next() {
    // Saves no longer re-render the page, so the statistics beside the deck
    // are refreshed once, when the learner finishes, instead of on every card.
    if (index + 1 === deck.length) router.refresh();
    setIndex((value) => value + 1);
    setDraft(undefined);
    setResult(null);
    setMessage(null);
  }

  if (!card) {
    return (
      <div className="space-y-3 py-2">
        <Badge tone="good">Session complete</Badge>
        <h2 className="text-title">Your review is finished</h2>
        <p className="text-lede">
          You recalled {correctCount} of {deck.length} cards. Results were checked and scheduled by the server.
        </p>
        <div className="flex flex-wrap gap-2 pt-2" data-testid="review-next-steps">
          <ButtonLink href="/flashcards" variant="outline">Practise with flashcards</ButtonLink>
          <ButtonLink href="/labs" variant="outline">Open the Lab</ButtonLink>
          <ButtonLink href="/dashboard" variant="outline">Back to your dashboard</ButtonLink>
        </div>
      </div>
    );
  }

  const oneClick = answersOnChoose(card.question);
  return (
    <div className="space-y-block">
      <p role="status" className="text-base tabular-nums text-muted-foreground">
        Card {index + 1} of {deck.length}
      </p>
      <Progress value={(index / deck.length) * 100} label="Review progress" />
      <QuestionPrompt key={`prompt-${card.id}`} question={card.question} id={promptId} className="text-subtitle" />
      <AnswerInput
        key={card.id}
        question={card.question}
        value={draft}
        disabled={saving || Boolean(result)}
        labelledBy={promptId}
        onChange={(response) => (oneClick ? void check(response) : setDraft(response))}
      />
      {!oneClick && !result ? (
        <Button onClick={() => draft && isAnswered(card.question, draft) && void check(draft)} disabled={saving || !isAnswered(card.question, draft)} data-testid="button-check-review">
          {saving ? "Checking…" : "Check answer"}
        </Button>
      ) : null}
      <div aria-live="polite" role="status" data-testid="text-review-feedback">
        {saving ? <p>Checking and saving your review…</p> : null}
        {message ? <p>{message}</p> : null}
        {result ? (
          <>
            <p className="font-semibold">{result.correct ? "Correct" : "Not quite"}</p>
            <AnswerReview question={result.question} answer={result.answer} />
            <p className="measure mt-2 text-base">{renderInlineCode(result.question.explain)}</p>
          </>
        ) : null}
      </div>
      {result ? (
        <Button size="lg" data-testid="button-next-review" onClick={next}>
          {index + 1 === deck.length ? "Finish review" : "Next card"}
        </Button>
      ) : null}
    </div>
  );
}
