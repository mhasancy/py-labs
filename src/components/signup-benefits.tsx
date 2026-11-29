/**
 * What an account is actually for, and how little it costs to make one.
 *
 * Every claim here maps to something the app really stores, so the list stays
 * honest: lesson_progress, exercise_attempts, quiz_attempts, review_items,
 * activity (streak and XP), notes, achievements and files. Keep the
 * two arrays in step with those tables rather than adding aspirational copy.
 * Each line is one short sentence; XP amounts live in the XP table, not here.
 *
 * Rendered at two densities: the signup page gets `variant="aside"`, the home
 * page gets the full ledger, and both read from the same source so the pitch
 * never drifts between them.
 */
import { ACHIEVEMENTS } from "@/lib/achievements";
import { FINAL_PASS_RATIO } from "@/lib/assessment-contract";

type Item = { title: string; body: string };

/** Kept in this order: the reasons people actually stay, strongest first. */
export const ACCOUNT_BENEFITS: Item[] = [
  {
    title: "It remembers where you stopped",
    body: "Finished lessons are ticked off, and Home points at the next one.",
  },
  {
    title: "Your marks are kept",
    body: "Quiz attempts and practice results stay, with the answers you gave.",
  },
  {
    title: "A drive for your own files",
    body: "Keep your own .py scripts and notes, up to 10 MB per file.",
  },
  {
    title: "Wrong answers come back",
    body: "Questions you miss return in a review queue, spaced out over days.",
  },
  {
    title: "Streak, XP and a leaderboard place",
    body: "Verified learning earns XP and a season board place; Lab practice earns none.",
  },
  {
    title: "Notes that stay put",
    body: "Write notes on any lesson and find them all on your Notes page.",
  },
  {
    title: `${ACHIEVEMENTS.length} badges and a certificate`,
    body: `Badges as you go, and a certificate for each course final you pass at ${Math.round(FINAL_PASS_RATIO * 100)}%.`,
  },
  {
    title: "The same place on every device",
    body: "Progress is stored against your ID, so your phone and laptop agree.",
  },
];

/** The "it is genuinely quick" half of the pitch. */
export const SIGNUP_EASE: Item[] = [
  {
    title: "No email address",
    body: "No inbox to check, no confirmation link.",
  },
  {
    title: "Three things to type",
    body: "A username, your full name and a password.",
  },
  {
    title: "Under a minute",
    body: "Signed in the moment the form is accepted.",
  },
  {
    title: "Free, with no card",
    body: "Nothing to pay and no trial that expires.",
  },
];

/**
 * `aside` stands beside the sign-up form on the brand field; the full list is a
 * ruled two-column ledger on Home. Text first: what is kept, in plain words.
 */
export function SignupBenefits({
  variant = "full",
}: {
  variant?: "full" | "aside";
}) {
  if (variant === "aside") {
    return (
      <div className="flex h-full flex-col justify-between gap-10" data-testid="signup-benefits">
        <div>
          <h2 className="text-headline">Signing up takes a minute</h2>
          <p className="mt-4 text-lede">No email address, no card, nothing to confirm.</p>
          <ul className="mt-8 grid gap-x-8 gap-y-4 sm:grid-cols-2">
            {SIGNUP_EASE.map(({ title, body }) => (
              <li key={title} className="border-t-2 border-primary-foreground pt-3">
                <p className="font-bold">{title}</p>
                <p className="text-sm leading-relaxed">{body}</p>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="text-lg font-bold tracking-tight">And then it keeps your work</h2>
          <ul className="mt-3 grid gap-x-8 gap-y-1.5 text-sm sm:grid-cols-2">
            {ACCOUNT_BENEFITS.map(({ title }) => (
              <li key={title} className="flex items-baseline gap-2.5">
                <span className="pointer translate-y-px" aria-hidden="true" />
                {title}
              </li>
            ))}
          </ul>
          <p className="mt-6 max-w-md text-sm leading-relaxed">
            The course itself is open without an account. An ID is what saves what you did in it.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div data-testid="signup-benefits">
      <ul className="grid gap-x-12 sm:grid-cols-2">
        {ACCOUNT_BENEFITS.map(({ title, body }) => (
          <li key={title} className="border-t border-border py-5">
            <h3 className="text-lg font-bold tracking-tight">{title}</h3>
            <p className="mt-1 max-w-md text-base leading-relaxed text-muted-foreground">{body}</p>
          </li>
        ))}
      </ul>
      <ul className="flex flex-wrap gap-x-8 gap-y-1 border-t border-border pt-5" aria-label="What signing up takes">
        {SIGNUP_EASE.map(({ title }) => (
          <li key={title} className="flex items-baseline gap-2.5 text-base font-semibold">
            <span className="pointer text-primary-text" aria-hidden="true" />
            {title}
          </li>
        ))}
      </ul>
    </div>
  );
}
