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
import { Award, BookOpenCheck, Check, Globe, HardDrive, Layers, Lightbulb, ListChecks, NotebookPen, RotateCcw, Share2, Users, Zap, type LucideIcon } from "lucide-react";
import { ACHIEVEMENTS } from "@/lib/achievements";
import { FINAL_PASS_RATIO } from "@/lib/assessment-contract";

/** `icon` marks a benefit on the Home ledger, so twelve items read by shape as well as words (owner 2026-12-20). */
type Item = { title: string; body: string; icon?: LucideIcon };

/** Kept in this order: the reasons people actually stay, strongest first. */
export const ACCOUNT_BENEFITS: Item[] = [
  {
    title: "It remembers where you stopped",
    icon: BookOpenCheck,
    body: "Finished lessons are ticked off, and Home points at the next one.",
  },
  {
    title: "Your marks are kept",
    icon: ListChecks,
    body: "Quiz attempts and practice results stay, with the answers you gave.",
  },
  {
    title: "A drive for your own files",
    icon: HardDrive,
    body: "Keep your own .py scripts and notes, up to 10 files and 25 MB at a time.",
  },
  {
    title: "Wrong answers come back",
    icon: RotateCcw,
    body: "Questions you miss return in a review queue, spaced out over days.",
  },
  {
    title: "Flashcards and review",
    icon: Layers,
    body: "Flip cards for each module. Cards you are still learning join your review queue.",
  },
  {
    title: "AI hints when you are stuck",
    icon: Lightbulb,
    body: "Signed in, ask for a hint after a Lab check fails. You still write the answer.",
  },
  {
    title: "Streak, XP and a leaderboard place",
    icon: Zap,
    body: "Verified learning earns XP and a season board place; Lab practice earns none.",
  },
  {
    title: "Notes that stay put",
    icon: NotebookPen,
    body: "Write notes on any lesson and find them all on your Notes page.",
  },
  {
    title: `${ACHIEVEMENTS.length} badges and a certificate`,
    icon: Award,
    body: `Badges as you go, and a certificate for each course final you pass at ${Math.round(FINAL_PASS_RATIO * 100)}%.`,
  },
  {
    title: "Classes with your teacher",
    icon: Users,
    body: "Join your teacher's class with a code, or run your own class for free.",
  },
  {
    title: "Share a program with a link",
    icon: Share2,
    body: "Send a read-only link to any program. People can run a copy in their own Playground.",
  },
  {
    title: "The same place on every device",
    icon: Globe,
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
 * `aside` stands beside the sign-up form on the brand field and fits the height
 * of a laptop screen with it; the full list is a ruled two-column ledger on
 * Home. Text first: what is kept, in plain words.
 */
export function SignupBenefits({
  variant = "full",
}: {
  variant?: "full" | "aside";
}) {
  if (variant === "aside") {
    return (
      <div className="flex h-full flex-col justify-center" data-testid="signup-benefits">
        <p className="text-headline text-balance">Signing up takes a minute</p>
        <p className="mt-4 max-w-lg text-lede">Your ID remembers where you stopped and keeps your marks, notes and files.</p>
        <ul className="mt-8 grid gap-x-8 gap-y-4 sm:grid-cols-2">
          {SIGNUP_EASE.map(({ title, body }) => (
            <li key={title} className="border-t-2 border-primary-foreground pt-3">
              <p className="font-bold">{title}</p>
              <p className="text-sm leading-relaxed">{body}</p>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div data-testid="signup-benefits">
      <ul className="grid gap-x-12 sm:grid-cols-2">
        {ACCOUNT_BENEFITS.map(({ title, body, icon: Icon }) => (
          <li key={title} className="border-t border-border py-5">
            <h3 className="flex items-center gap-2 text-lg font-bold tracking-tight">
              {Icon ? <Icon className="size-5 shrink-0 text-primary-text" aria-hidden="true" /> : null}
              {title}
            </h3>
            <p className="mt-1 max-w-md text-base leading-relaxed text-muted-foreground">{body}</p>
          </li>
        ))}
      </ul>
      <ul className="flex flex-wrap gap-x-8 gap-y-1 border-t border-border pt-5" aria-label="What signing up takes">
        {SIGNUP_EASE.map(({ title }) => (
          <li key={title} className="flex items-center gap-2 text-base font-semibold">
            {/* A tick, not the pointer: the pointer marks where you are, not a list (B-36). */}
            <Check className="size-4 shrink-0 text-success-text" aria-hidden="true" />
            {title}
          </li>
        ))}
      </ul>
    </div>
  );
}
