"use client";

import Link from "next/link";
import { useState } from "react";
import { Award } from "lucide-react";
import { submitQuiz } from "@/app/actions/learn";
import { Quiz, type QuizOutcome } from "@/components/quiz";
import { XP } from "@/lib/scoring";
import type { QuizQuestion } from "@/content";

type QuizRunnerProps = {
  questions: QuizQuestion[];
  title: string;
  mode: "practice" | "exam";
  scope: "lesson" | "module" | "final";
  targetId: string;
  best?: { best: number; total: number } | null;
  signedIn: boolean;
};

export function QuizRunner({
  questions,
  title,
  mode,
  scope,
  targetId,
  best = null,
  signedIn,
}: QuizRunnerProps) {
  const [note, setNote] = useState<string | null>(null);
  const [lastOutcome, setLastOutcome] = useState<QuizOutcome | null>(null);

  async function handleFinish(outcome: QuizOutcome) {
    setLastOutcome(outcome);
    if (!signedIn) {
      const earnedXp =
        outcome.score * XP.quizCorrect +
        (outcome.score === outcome.total ? XP.perfectQuizBonus : 0);
      setNote(
        `You scored ${outcome.score}/${outcome.total} (+${earnedXp} XP)! Sign in to keep your marks, claim your XP, and climb the leaderboard.`,
      );
      return;
    }

    const result = await submitQuiz({ scope, targetId, ...outcome });
    setNote(result.ok ? "Your result has been saved." : result.message);
  }

  return (
    <div className="space-y-4">
      {note ? (
        <div
          className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-lg border border-primary/30 bg-primary/5 px-4 py-3 text-sm text-muted-fg"
          role="status"
        >
          <div>
            {note}{" "}
            {!signedIn ? (
              <Link
                href="/signin"
                className="font-medium text-primary underline underline-offset-2"
              >
                Sign in
              </Link>
            ) : null}
          </div>
          {scope === "final" && signedIn ? (
            <Link
              href="/certificate"
              className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-fg hover:bg-primary/90 transition-colors shrink-0"
              data-testid="link-quiz-finish-certificate"
            >
              <Award size={14} />
              <span>
                {lastOutcome && lastOutcome.score / lastOutcome.total >= 0.8
                  ? "View your Certificate"
                  : "Check Certificate Status"}
              </span>
            </Link>
          ) : null}
        </div>
      ) : null}
      <Quiz
        questions={questions}
        title={title}
        mode={mode}
        best={best}
        signedIn={signedIn}
        onFinish={handleFinish}
      />
    </div>
  );
}
