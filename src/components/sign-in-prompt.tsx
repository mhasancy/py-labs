import { StaleSession } from "@/components/stale-session";
import type { ReactNode } from "react";
import { Pointer } from "@/components/run-it/section-head";
import { ButtonLink } from "@/components/ui";
import { cn } from "@/lib/utils";

/**
 * A plain sign-in prompt for features that save to an account (Labs,
 * exercises, review, quizzes and exams). It is not a lock: nothing in the
 * course is gated by progress, only by having an account to save to.
 */
export function SignInPrompt({
  title,
  body,
  next,
  className,
  testId = "signin-prompt",
}: {
  title: string;
  body: ReactNode;
  /** Path sign-in and sign-up return to. */
  next: string;
  className?: string;
  testId?: string;
}) {
  return (
    <section className={cn("field flex flex-wrap items-center justify-between gap-x-column gap-y-4 rounded-lg p-panel", className)} data-testid={testId}>
      <StaleSession />
      <div className="max-w-2xl space-y-1">
        <h2 className="text-subtitle">{title}</h2>
        <p className="text-base [&_strong]:text-current">{body}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <ButtonLink href={`/signin?next=${encodeURIComponent(next)}`} variant="inverse">
          <Pointer /> Sign in
        </ButtonLink>
        <ButtonLink href={`/signup?next=${encodeURIComponent(next)}`} variant="inverse-outline">
          Create a free ID
        </ButtonLink>
      </div>
    </section>
  );
}
