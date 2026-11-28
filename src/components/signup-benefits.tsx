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
 * page gets the full grid, and both read from the same source so the pitch
 * never drifts between them.
 */
import { Eyebrow } from "@/components/run-it/section-head";
import {
  BadgeCheck,
  CalendarCheck,
  FolderUp,
  Info,
  KeyRound,
  ListChecks,
  MailX,
  MonitorSmartphone,
  NotebookPen,
  Repeat2,
  Timer,
  Trophy,
  Wallet,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { ACHIEVEMENTS } from "@/lib/achievements";
import { FINAL_PASS_RATIO } from "@/lib/assessment-contract";

type Item = { icon: LucideIcon; title: string; body: string };

/** Kept in this order: the reasons people actually stay, strongest first. */
export const ACCOUNT_BENEFITS: Item[] = [
  {
    icon: CalendarCheck,
    title: "It remembers where you stopped",
    body: "Finished lessons are ticked off, and Home points at the next one.",
  },
  {
    icon: ListChecks,
    title: "Your marks are kept",
    body: "Quiz attempts and practice results stay, with the answers you gave.",
  },
  {
    icon: FolderUp,
    title: "A drive for your own files",
    body: "Keep your own .py scripts and notes, up to 10 MB per file.",
  },
  {
    icon: Repeat2,
    title: "Wrong answers come back",
    body: "Questions you miss return in a review queue, spaced out over days.",
  },
  {
    icon: Trophy,
    title: "Streak, XP and a leaderboard place",
    body: "Verified learning earns XP and a season board place; Lab practice earns none.",
  },
  {
    icon: NotebookPen,
    title: "Notes that stay put",
    body: "Write notes on any lesson and find them all on your Notes page.",
  },
  {
    icon: BadgeCheck,
    title: `${ACHIEVEMENTS.length} badges and a certificate`,
    body: `Badges as you go, and a certificate for each course final you pass at ${Math.round(FINAL_PASS_RATIO * 100)}%.`,
  },
  {
    icon: MonitorSmartphone,
    title: "The same place on every device",
    body: "Progress is stored against your ID, so your phone and laptop agree.",
  },
];

/** The "it is genuinely quick" half of the pitch. */
export const SIGNUP_EASE: Item[] = [
  {
    icon: MailX,
    title: "No email address",
    body: "No inbox to check, no confirmation link.",
  },
  {
    icon: KeyRound,
    title: "Three things to type",
    body: "A username, your full name and a password.",
  },
  {
    icon: Timer,
    title: "Under a minute",
    body: "Signed in the moment the form is accepted.",
  },
  {
    icon: Wallet,
    title: "Free, with no card",
    body: "Nothing to pay and no trial that expires.",
  },
];

/**
 * `aside` is the narrow column beside the auth form: same content, one column,
 * smaller type, and the four benefits that read best when skimmed.
 */
export function SignupBenefits({
  variant = "full",
}: {
  variant?: "full" | "aside";
}) {
  if (variant === "aside") {
    return (
      <div
        className="flex h-full flex-col justify-center gap-8"
        data-testid="signup-benefits"
      >
        <div>
          <Eyebrow>Your PyLabs ID</Eyebrow>
          <h2 className="mt-3 text-2xl font-bold leading-snug tracking-tight sm:text-3xl">Signing up takes a minute</h2>
          <p className="mt-2 text-base text-muted-foreground">
            No email address, no card, nothing to confirm.
          </p>
          <ul className="mt-5 space-y-3">
            {SIGNUP_EASE.map(({ icon: Icon, title, body }, i) => (
              <li
                key={title}
                className={`flex items-start gap-2.5 float-up float-up-${(i % 9) + 1}`}
              >
                <Icon
                  size={15}
                  className="mt-0.5 shrink-0 text-primary-text"
                  aria-hidden="true"
                />
                <p className="text-sm leading-snug">
                  <span className="font-medium text-foreground">{title}.</span>{" "}
                  <span className="text-muted-foreground">{body}</span>
                </p>
              </li>
            ))}
          </ul>
        </div>

        <div className="h-px bg-border" />

        <div>
          <h2 className="text-base font-semibold">And then it keeps your work</h2>
          <ul className="mt-5 grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
            {ACCOUNT_BENEFITS.map(({ icon: Icon, title }) => (
              <li key={title} className="flex items-center gap-2">
                <Icon
                  size={14}
                  className="shrink-0 text-primary-text"
                  aria-hidden="true"
                />
                <span className="text-sm font-medium text-foreground">{title}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 flex items-start gap-2 rounded-lg border border-primary-border bg-primary-subtle px-3 py-2 text-xs leading-relaxed text-muted-foreground">
            <Info
              size={13}
              className="mt-0.5 shrink-0 text-primary-text"
              aria-hidden="true"
            />
            <span>
              The course itself is open without an account.{" "}
              <strong className="font-semibold text-foreground">
                An ID is what saves what you did in it.
              </strong>
            </span>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="signup-benefits">
      <ul className="grid gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-4">
        {ACCOUNT_BENEFITS.map(({ icon: Icon, title, body }, i) => (
          // float-up-1…9 are plain stagger classes in globals.css, not Tailwind utilities.
          // eslint-disable-next-line shadcn/require-static-classes
          <li key={title} className={`flex gap-3 float-up float-up-${(i % 9) + 1}`}>
            <Icon size={18} className="mt-0.5 shrink-0 text-primary-text" aria-hidden="true" />
            <div>
              <h3 className="text-sm font-semibold">{title}</h3>
              <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">{body}</p>
            </div>
          </li>
        ))}
      </ul>

      <ul
        className="flex flex-wrap gap-x-6 gap-y-2 border-t border-border-subtle pt-5"
        aria-label="What signing up takes"
      >
        {SIGNUP_EASE.map(({ icon: Icon, title }) => (
          <li key={title} className="flex items-center gap-2 text-sm font-medium text-foreground">
            <Icon size={15} className="shrink-0 text-primary-text" aria-hidden="true" />
            {title}
          </li>
        ))}
      </ul>
    </div>
  );
}
