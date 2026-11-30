"use client";

import { CircleCheck, CircleX } from "lucide-react";
import { PromptText, renderInlineCode } from "@/components/python-code";
import { AnswerReview } from "@/components/quiz-answer";
import { Badge } from "@/components/ui";
import { QUIZ_KIND_INFO, wasAnswered } from "@/lib/quiz-kinds";
import type { GradedAnswer, QuizQuestion } from "@/lib/quiz-kinds";

export { QuizOptionButton, renderQuizOptionText } from "@/components/quiz-answer";
export type { QuizOptionState } from "@/components/quiz-answer";

/** One stored answer of a finalized attempt (see GradedAnswer). */
export type QuizAnswer = GradedAnswer;

/** Keys and explanations reach the signed-in review only after finalization. */
export function QuizReview({ questions, answers }: { questions: QuizQuestion[]; answers: QuizAnswer[] }) {
  const answersById = new Map(answers.map((answer) => [answer.questionId, answer]));
  return (
    <ol className="space-y-4">
      {questions.map((item, position) => {
        const answer = answersById.get(item.id);
        const correct = answer?.correct === true;
        return (
          <li
            key={item.id}
            data-testid={`review-${item.id}`}
            data-answer-state={correct ? "correct" : "incorrect"}
            className={`rounded-md border px-4 py-4 ${correct ? "border-success-border bg-success-subtle" : "border-danger-border bg-danger-subtle"}`}
          >
            <div className={`mb-2 flex flex-wrap items-center gap-2 text-sm font-semibold ${correct ? "text-success-text" : "text-danger-text"}`}>
              {correct ? <CircleCheck aria-hidden="true" className="h-5 w-5 shrink-0" /> : <CircleX aria-hidden="true" className="h-5 w-5 shrink-0" />}
              <span>{correct ? "Correct" : wasAnswered(answer) ? "Incorrect" : "Unanswered"}</span>
              {!correct && <span className="sr-only">Incorrect or unanswered</span>}
              <Badge tone="neutral">
                {QUIZ_KIND_INFO[item.kind].label}
              </Badge>
            </div>
            <div className="quiz-prompt mb-2 min-w-0 text-base font-semibold">
              {position + 1}. <PromptText html={item.q} />
            </div>
            <AnswerReview question={item} answer={answer} />
            <p className="mt-2 mb-0 max-w-3xl text-base leading-relaxed text-foreground">{renderInlineCode(item.explain)}</p>
          </li>
        );
      })}
    </ol>
  );
}

/** Award amounts are supplied by the server; local/guest practice awards zero. */
export function QuizXpAward({ earnedXp, guest = false }: { earnedXp: number | null; guest?: boolean }) {
  return (
    <div className="mt-1 flex flex-wrap items-center gap-2" data-testid="quiz-xp">
      <Badge tone={earnedXp !== null && earnedXp > 0 ? "good" : "neutral"} className="text-sm font-semibold">
        {earnedXp === null ? "XP award unavailable" : earnedXp > 0 ? `+${earnedXp} XP earned` : "+0 XP earned"}
      </Badge>
      <span className="text-base text-muted-foreground">
        {guest
          ? "Guest practice awards no XP. Sign in and complete an assessment to earn XP."
          : earnedXp === null
            ? "This older attempt has no recorded XP award. Your saved total is unchanged."
            : earnedXp > 0
              ? "Added to your saved XP for this attempt."
              : "No additional XP: this result does not beat what you are already credited for."}
      </span>
    </div>
  );
}
