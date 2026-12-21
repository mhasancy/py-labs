/**
 * How every lesson ends, after its own content: where to go next (mark the
 * lesson complete, take the quiz on its own page, keep going in the Lab,
 * spaced review of missed questions, the cheat sheet as a bar under them),
 * then PyLabs pages and references for going further. The lesson page holds no
 * practice or scored quiz of its own; these cards say where they live. Plain
 * links, rendered on the server; `completion` is the client completion panel.
 */
import type { ReactNode } from "react";
import Link from "@/components/link";
import {
  BookOpen,
  CircleCheck,
  ExternalLink,
  FlaskConical,
  Hammer,
  Layers,
  ListChecks,
  ScrollText,
  SquareTerminal,
} from "lucide-react";
import type { LessonExtras, LessonReference } from "@/content";
import { Pointer } from "@/components/run-it/section-head";
import { ButtonLink } from "@/components/ui";
import type { CheatRow } from "@/lib/lesson-cheat-sheet";
import { LessonCheatSheet } from "@/components/lesson/cheat-sheet-button";
import { FINAL_PASS_RATIO } from "@/lib/assessment-contract";
import { XP_RULES } from "@/lib/xp/rules";

/**
 * The completion panel for a lesson with no per-user state on its page
 * (QUIZ_COMPLETED_LESSONS): passing its quiz completes it, so the panel
 * points there instead of offering a complete button. Static, no learner data.
 */
function QuizCompletesLesson({ quizHref }: { quizHref: string }) {
  return (
    <div className="rounded-lg border border-border p-panel" data-testid="lesson-quiz-completion-panel">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h3 className="text-subtitle text-foreground">Finished this lesson?</h3>
          <p className="measure text-base text-muted-foreground">
            {`Score ${Math.round(FINAL_PASS_RATIO * 100)}% or more on the lesson quiz to mark it complete (+${XP_RULES.lessonComplete} XP).`}
          </p>
        </div>
        <ButtonLink href={quizHref}>
          <CircleCheck aria-hidden="true" className="size-4" />
          Complete with the quiz
        </ButtonLink>
      </div>
    </div>
  );
}

const h2 = "text-title text-foreground";

/**
 * Where to go further, all on PyLabs (owner answer R6, 2026-12-15): learners
 * are school students, so the lesson sends them to the site's own reference,
 * projects, playground and cheat sheets, not to web searches.
 */
const EXPLORE = [
  { href: "/reference", icon: BookOpen, title: "Python reference", text: "Every built-in function and method, with an example you can run." },
  { href: "/projects", icon: Hammer, title: "Projects", text: "Build a whole program from start to finish with what you know." },
  { href: "/playground", icon: SquareTerminal, title: "Playground", text: "Try the ideas from this lesson in a program of your own." },
  { href: "/cheatsheets", icon: ScrollText, title: "All cheat sheets", text: "The code of every module on one page each." },
] as const;
const lead = "measure mt-1.5 text-base text-muted-foreground";

export function LessonOutro({
  quizHref,
  labHref,
  cheatSheetHref,
  flashcardsHref,
  quizCount,
  quizBest,
  labTasks,
  cheatRows = [],
  completion,
  extras,
  references,
}: {
  /** This lesson's quiz page. */
  quizHref: string;
  /** This lesson's Lab page, or the module Lab when the lesson has no tasks of its own. */
  labHref: string;
  /** The module cheat sheet page, when the module has one. */
  cheatSheetHref?: string;
  /** This module's flashcard deck, when it has one. */
  flashcardsHref?: string;
  quizCount: number;
  /** The learner's best lesson-quiz score, when signed in and attempted. */
  quizBest?: { best: number; total: number } | null;
  /** Lab tasks written for this lesson; 0 sends the learner to the module Lab. */
  labTasks: number;
  /** This lesson's own cheat sheet (from its Syntax block); opens in a modal when present. */
  cheatRows?: CheatRow[];
  /** The client "mark lesson complete" panel, when the lesson tracks completion. */
  completion?: ReactNode;
  extras?: LessonExtras;
  references: LessonReference[];
}) {
  // An official doc with the same label as a reference entry (print() and print()) would show twice.
  // At most one outside link per lesson (owner answer R6): the first remaining python.org page.
  const referenceLabels = new Set(references.map((reference) => reference.label));
  const docs = (extras?.docs ?? []).filter((doc) => !referenceLabels.has(doc.label)).slice(0, 1);
  const cheatCard = cheatRows.length > 0 || Boolean(cheatSheetHref);

  return (
    <div className="mt-section space-y-section">
      <section id="next-steps" aria-labelledby="next-steps-title" className="scroll-mt-28 space-y-4">
        <div>
          <h2 id="next-steps-title" className={h2}>
            Where to go next
          </h2>
          <p className={lead}>The quiz and the Lab live on their own pages, so this lesson stays about learning.</p>
        </div>
        {completion ?? <QuizCompletesLesson quizHref={quizHref} />}
        <div className="grid grid-cols-1 gap-x-column gap-y-group md:grid-cols-2 lg:grid-cols-3">
          <NextStep
            primary
            icon={<ListChecks className="size-4" />}
            kicker="Quiz"
            title="Check what you learned"
            text={
              quizBest
                ? `Your best is ${quizBest.best} of ${quizBest.total}. Retake the ${quizCount}-question quiz any time; only an improvement adds XP.`
                : `${quizCount} questions, with an explanation after every answer. A finished attempt is marked on the server and earns XP.`
            }
            href={quizHref}
            cta={quizBest ? "Retake the quiz" : "Take the lesson quiz"}
          />
          <NextStep
            icon={<FlaskConical className="size-4" />}
            kicker="Lab"
            title="Keep going in the Lab"
            text={
              labTasks > 0
                ? `${labTasks} ${labTasks === 1 ? "task" : "tasks"} on this lesson, from writing code to tracing it by hand. Practice only, no XP.`
                : "Write and run code for this module. Practice only, no XP."
            }
            href={labHref}
            cta="Open the Lab"
          />
          <NextStep
            icon={<Layers className="size-4" />}
            kicker="Review"
            title="Spaced review"
            text="Questions you miss in a quiz come back on a spaced schedule, so what you learned here sticks."
            href="/review"
            cta="Open review"
          />
        </div>
        {flashcardsHref ? (
          <p className="text-base">
            <Link href={flashcardsHref} className="text-link" data-testid="link-lesson-flashcards">
              Practise with flashcards
            </Link>
            <span className="text-muted-foreground"> from this module&apos;s quiz questions, no ID needed.</span>
          </p>
        ) : null}
        {/* A companion to all three steps rather than a fourth step, so it sits as one slim bar under them. */}
        {cheatCard ? (
          <div className="flex flex-col gap-4 border-y border-border py-3 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <h3 className="text-subtitle text-foreground">{cheatRows.length > 0 ? "This lesson at a glance" : "This module at a glance"}</h3>
              <p className="measure text-base text-muted-foreground">
                {cheatRows.length > 0
                  ? `The ${cheatRows.length} lines of code this lesson uses, each with a short note. Keep it open while you do the quiz and the Lab.`
                  : "The code this module uses, one line each with a short note. Keep it open while you do the quiz and the Lab."}
              </p>
            </div>
            {cheatRows.length > 0 ? (
              <LessonCheatSheet rows={cheatRows} moduleHref={cheatSheetHref} label="Open the cheat sheet" className="shrink-0" />
            ) : (
              <ButtonLink href={cheatSheetHref ?? "/cheatsheets"} variant="outline" className="shrink-0">
                <ScrollText aria-hidden="true" /> Open the cheat sheet
              </ButtonLink>
            )}
          </div>
        ) : null}
      </section>

      <section id="explore" aria-labelledby="explore-title" className="space-y-4">
        <div>
          <h2 id="explore-title" className={h2}>
            Explore more on PyLabs
          </h2>
          <p className={lead}>Curious to go further? These pages are part of PyLabs.</p>
        </div>
        <ul className="grid grid-cols-1 gap-x-column sm:grid-cols-2" data-testid="lesson-explore">
          {EXPLORE.map(({ href, icon: Icon, title, text }) => (
            <li key={href} className="border-t border-border-subtle">
              <Link href={href} className="row-link flex h-full items-start gap-4 py-4 hover:bg-muted">
                <Icon className="size-4 mt-1 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span>
                  <span className="block text-base font-semibold">{title}</span>
                  <span className="block text-base text-muted-foreground">{text}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {references.length + docs.length > 0 ? (
        <section id="references" className="space-y-4">
          <div>
            <h2 className={h2}>References</h2>
            <p className={lead}>Look things up here whenever you need the exact details.</p>
          </div>
          <ul className="grid grid-cols-1 gap-x-column sm:grid-cols-2">
            {references.map((reference) => (
              <li key={reference.url} className="border-t border-border-subtle">
                <Link href={reference.url} className="row-link block h-full py-4 hover:bg-muted">
                  <span className="font-mono text-base text-syn-builtin">{reference.label}</span>
                  {reference.note ? (
                    <span className="block text-base text-muted-foreground">{reference.note}</span>
                  ) : null}
                </Link>
              </li>
            ))}
            {docs.map((doc) => (
              <li key={doc.url} className="border-t border-border-subtle">
                {/* A row like the references beside it: a plain title, and the arrow of a link out
                    where their chevron stands, centred and 12px in from the edge. */}
                <a href={doc.url} target="_blank" rel="noopener noreferrer" className="flex h-full items-center justify-between gap-3 py-4 pr-3 hover:bg-muted">
                  <span className="min-w-0">
                    <span className="block text-base font-semibold text-primary-text">{doc.label}</span>
                    <span className="block text-base text-muted-foreground">Official Python documentation</span>
                    <span className="sr-only"> (opens in a new tab)</span>
                  </span>
                  <ExternalLink className="link-out size-3.5 shrink-0 text-primary-text" aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

    </div>
  );
}

function NextStep({
  primary = false,
  icon,
  kicker,
  title,
  text,
  href,
  cta,
  action,
}: {
  primary?: boolean;
  icon: ReactNode;
  kicker: string;
  title: string;
  text: string;
  href?: string;
  cta?: string;
  /** A control in place of the link, such as the cheat-sheet dialog trigger. */
  action?: ReactNode;
}) {
  return (
    <div className={`flex flex-col justify-between border-t-2 pt-3 ${primary ? "border-primary" : "border-border"}`}>
      <div className="space-y-1.5">
        <p className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
          {icon}
          {kicker}
        </p>
        <h3 className="text-subtitle text-foreground">{title}</h3>
        <p className="text-base text-muted-foreground">{text}</p>
      </div>
      <div className="mt-block">
        {action ??
          (href ? (
            <ButtonLink href={href} variant={primary ? "primary" : "outline"}>
              {primary ? <Pointer /> : null}
              {cta}
            </ButtonLink>
          ) : null)}
      </div>
    </div>
  );
}
