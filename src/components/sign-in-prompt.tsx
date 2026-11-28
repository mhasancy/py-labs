import type { ReactNode } from "react";
import { LogIn } from "lucide-react";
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
    <section
      className={cn("space-y-4 rounded-2xl border border-border bg-card p-6 text-center sm:p-10", className)}
      data-testid={testId}
    >
      <div className="mx-auto max-w-lg space-y-1.5">
        <h2 className="text-xl font-semibold text-foreground">{title}</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">{body}</p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
        <ButtonLink href={`/signin?next=${encodeURIComponent(next)}`} variant="primary" className="press rounded-full">
          <LogIn size={15} aria-hidden="true" /> Sign in
        </ButtonLink>
        <ButtonLink href={`/signup?next=${encodeURIComponent(next)}`} variant="outline" className="press rounded-full">
          Create a free account
        </ButtonLink>
      </div>
    </section>
  );
}
