/**
 * What an account is actually for, and how little it costs to make one.
 *
 * Every claim here maps to something the app really stores, so the list stays
 * honest: lesson_progress, exercise_attempts, quiz_attempts, review_items,
 * activity (streak and XP), notes, bookmarks, achievements and files. Keep the
 * two arrays in step with those tables rather than adding aspirational copy.
 *
 * Rendered in three places at three densities: the signup and signin pages get
 * `variant="aside"`, the home page gets the full grid, and both read from the
 * same source so the pitch never drifts between them.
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
import { Card } from "@/components/ui";
import { STATS } from "@/content/stats";
import { ACHIEVEMENTS } from "@/lib/achievements";

type Item = { icon: LucideIcon; title: string; body: string; short?: string };

/** Kept in this order: the reasons people actually stay, strongest first. */
export const ACCOUNT_BENEFITS: Item[] = [
  {
    icon: CalendarCheck,
    title: "It remembers where you stopped",
    body: `Finished lessons are ticked off, and the home page always points at the next one of the ${STATS.lessons}. Close the tab mid-module and come back a week later without hunting for your place.`,
  },
  {
    icon: ListChecks,
    title: "Your marks are kept",
    body: `All ${STATS.exercises} coding practice exercises and every quiz attempt are stored with the answers you gave, so you can see which of the ${STATS.questions} questions caught you out and retake just those.`,
  },
  {
    icon: FolderUp,
    title: "A drive for your own files",
    body: "Upload your own .py scripts, notes and screenshots, up to 10 MB per file, and open them from any browser you sign in on.",
  },
  {
    icon: Repeat2,
    title: "Wrong answers come back",
    body: "A question you miss goes into a review queue immediately, then returns ten minutes later after a miss, then four hours, then a day, three days, a week. Each correct answer moves it up a box; one wrong answer sends it back to the start.",
  },
  {
    icon: Trophy,
    title: "Streak, XP and a leaderboard place",
    body: "Finishing a lesson is worth 5 XP; server-scored quizzes earn 2 XP per correct answer of your best score, plus a perfect-result bonus. Browser coding practice earns no assessment XP. Any day you use the site, even just the playground, keeps the streak alive. The leaderboard shows your display name, not your username.",
  },
  {
    icon: NotebookPen,
    title: "Notes and bookmarks that stay put",
    body: `Write notes on any lesson and bookmark the ones you want to reread, plus anything from the ${STATS.referenceEntries} reference entries. Your notes get their own page with a search box, and saved items get theirs.`,
  },
  {
    icon: BadgeCheck,
    title: `${ACHIEVEMENTS.length} badges and a certificate`,
    body: `Badges land as you go, from your first program to a thirty-day streak. Finish every lesson and pass the final exam at 70 per cent or better and the certificate page prints with your name and the date.`,
  },
  {
    icon: MonitorSmartphone,
    title: "The same place on every device",
    body: "Progress is stored on the server against your ID, not in one browser's local storage. Read a lesson on your phone on the bus and the laptop already knows about it.",
  },
];

/** The "it is genuinely quick" half of the pitch. */
export const SIGNUP_EASE: Item[] = [
  {
    icon: MailX,
    title: "No email address",
    body: "There is no inbox to check and no confirmation link to wait for. We never ask for your email at all.",
    short: "No inbox to check, no confirmation link.",
  },
  {
    icon: KeyRound,
    title: "Three things to type",
    body: "A username, a display name and a password. That is the whole form.",
    short: "A username, your full name and a password.",
  },
  {
    icon: Timer,
    title: "Under a minute",
    body: "You are signed in the moment the form is accepted. No setup wizard, no confirmation step and no questions about your goals.",
    short: "Signed in the moment the form is accepted.",
  },
  {
    icon: Wallet,
    title: "Free, with no card",
    body: "There is nothing to pay and no trial that expires. Python runs in your own browser, so there is no server bill to pass on.",
    short: "Nothing to pay and no trial that expires.",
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
            {SIGNUP_EASE.map(({ icon: Icon, title, short }, i) => (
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
                  <span className="text-muted-foreground">{short}</span>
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
    <div className="space-y-8" data-testid="signup-benefits">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {ACCOUNT_BENEFITS.map(({ icon: Icon, title, body }, i) => (
          // float-up-1…9 are plain stagger classes in globals.css, not Tailwind utilities.
          // eslint-disable-next-line shadcn/require-static-classes
          <Card key={title} className={`space-y-2 float-up float-up-${(i % 9) + 1}`}>
            <Icon size={20} className="text-primary-text" aria-hidden="true" />
            <h3 className="text-md font-semibold">{title}</h3>
            <p className="text-sm leading-relaxed text-muted-foreground">{body}</p>
          </Card>
        ))}
      </div>

      <div className="card p-6 sm:p-8">
        <h3 className="text-lg font-semibold">
          And it is a username and a password, nothing else
        </h3>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          The course, the playground, the reference and every quiz work without
          an account. An ID exists so the work you put in survives closing the
          tab.
        </p>
        <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {SIGNUP_EASE.map(({ icon: Icon, title, body }) => (
            <li key={title} className="flex gap-3">
              <Icon
                size={18}
                className="mt-0.5 shrink-0 text-primary-text"
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-medium">{title}</p>
                <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">
                  {body}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
