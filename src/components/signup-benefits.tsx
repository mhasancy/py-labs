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
import {
  BadgeCheck,
  CalendarCheck,
  FolderUp,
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
import { STATS } from "@/content";
import { ACHIEVEMENTS } from "@/lib/achievements";

type Item = { icon: LucideIcon; title: string; body: string };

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
    body: `All ${STATS.exercises} graded exercises and every quiz attempt are stored with the answers you gave, so you can see which of the ${STATS.questions} questions caught you out and retake just those.`,
  },
  {
    icon: FolderUp,
    title: "A drive for your own files",
    body: "Upload your own .py scripts, notes and screenshots, up to 10 MB per file, and open them from any browser you sign in on.",
  },
  {
    icon: Repeat2,
    title: "Wrong answers come back",
    body: "A question you miss goes into a review queue and comes back ten minutes later, then four hours, then a day, three days, a week. Each correct answer moves it up a box; one wrong answer sends it back to the start.",
  },
  {
    icon: Trophy,
    title: "Streak, XP and a leaderboard place",
    body: "Finishing a lesson is worth 10 XP, passing an exercise 25, and a spotless quiz earns a bonus. Any day you use the site, even just the playground, keeps the streak alive. The leaderboard shows your display name, not your username.",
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
  },
  {
    icon: KeyRound,
    title: "Three things to type",
    body: "A username, a display name and a password. That is the whole form.",
  },
  {
    icon: Timer,
    title: "Under a minute",
    body: "You are signed in the moment the form is accepted. No setup wizard, no confirmation step and no questions about your goals.",
  },
  {
    icon: Wallet,
    title: "Free, with no card",
    body: "There is nothing to pay and no trial that expires. Python runs in your own browser, so there is no server bill to pass on.",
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
      <div className="space-y-6" data-testid="signup-benefits">
        <div>
          <h2 className="text-lg font-semibold">Signing up takes a minute</h2>
          <p className="mt-1 text-sm text-muted-fg">
            No email address, no card, nothing to confirm.
          </p>
          <ul className="mt-4 space-y-3">
            {SIGNUP_EASE.map(({ icon: Icon, title, body }, i) => (
              <li key={title} className={`flex gap-3 float-up float-up-${(i % 9) + 1}`}>
                <Icon
                  size={17}
                  className="mt-0.5 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-sm font-medium">{title}</p>
                  <p className="mt-0.5 text-sm leading-relaxed text-muted-fg">
                    {body}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="h-px bg-border" />

        <div>
          <h2 className="text-lg font-semibold">And then it keeps your work</h2>
          <ul className="mt-4 space-y-3">
            {ACCOUNT_BENEFITS.slice(0, 4).map(
              ({ icon: Icon, title, body }) => (
                <li key={title} className="flex gap-3">
                  <Icon
                    size={17}
                    className="mt-0.5 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-sm font-medium">{title}</p>
                    <p className="mt-0.5 text-sm leading-relaxed text-muted-fg">
                      {body}
                    </p>
                  </div>
                </li>
              ),
            )}
          </ul>
          <p className="mt-4 text-sm text-muted-fg">
            The course itself is open without an account. An ID is what saves
            what you did in it.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8" data-testid="signup-benefits">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {ACCOUNT_BENEFITS.map(({ icon: Icon, title, body }, i) => (
          <Card key={title} className={`space-y-2 float-up float-up-${(i % 9) + 1}`}>
            <Icon size={20} className="text-primary" aria-hidden="true" />
            <h3 className="text-[0.95rem] font-semibold">{title}</h3>
            <p className="text-sm leading-relaxed text-muted-fg">{body}</p>
          </Card>
        ))}
      </div>

      <div className="card p-6 sm:p-8">
        <h3 className="text-lg font-semibold">
          And it is a username and a password, nothing else
        </h3>
        <p className="mt-1 max-w-2xl text-sm text-muted-fg">
          The course, the playground, the reference and every quiz work without
          an account. An ID exists so the work you put in survives closing the
          tab.
        </p>
        <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {SIGNUP_EASE.map(({ icon: Icon, title, body }) => (
            <li key={title} className="flex gap-3">
              <Icon
                size={18}
                className="mt-0.5 shrink-0 text-primary"
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-medium">{title}</p>
                <p className="mt-0.5 text-sm leading-relaxed text-muted-fg">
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
