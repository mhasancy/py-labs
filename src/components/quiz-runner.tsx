"use client";

import Link from "next/link";
import { useState } from "react";
import { submitQuiz } from "@/app/actions/learn";
import { Quiz, type QuizOutcome } from "@/components/quiz";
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

  async function handleFinish(outcome: QuizOutcome) {
    if (!signedIn) {
      setNote(
        "Sign in to save your marks and keep your progress in one place.",
      );
      return;
    }

    const result = await submitQuiz({ scope, targetId, ...outcome });
    setNote(result.ok ? "Your result has been saved." : result.message);
  }

  return (
    <div className="space-y-4">
      {note ? (
        <p
          className="rounded-lg border border-primary/30 bg-primary/5 px-4 py-3 text-sm text-muted-fg"
          role="status"
        >
          {note}{" "}
          {!signedIn ? (
            <Link
              href="/signin"
              className="font-medium text-primary underline underline-offset-2"
            >
              Sign in
            </Link>
          ) : null}
        </p>
      ) : null}
      <Quiz
        questions={questions}
        title={title}
        mode={mode}
        best={best}
        onFinish={handleFinish}
      />
    </div>
  );
}
