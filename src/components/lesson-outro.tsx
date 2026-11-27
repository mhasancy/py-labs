/**
 * How every lesson ends, after its own content: where to go next (mark the
 * lesson complete, take the quiz on its own page, keep going in the Lab,
 * spaced review of missed questions, the cheat sheet as a bar under them),
 * then searches and references for going further. The lesson page holds no
 * practice or scored quiz of its own; these cards say where they live. Plain
 * links, rendered on the server; `completion` is the client completion panel.
 */
import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, Circle, CircleCheck, ExternalLink, FlaskConical, Layers, ListChecks, ScrollText, Search } from "lucide-react";
import type { LessonExtras, LessonReference } from "@/content";
import { ButtonLink } from "@/components/ui";
import { labModuleHref } from "@/lib/course-url";
import { labLessonHref } from "@/lib/lab-tasks";
import type { CheatRow } from "@/lib/lesson-cheat-sheet";
import { LessonCheatSheet } from "@/components/lesson/cheat-sheet-dialog";
import { FINAL_PASS_RATIO } from "@/lib/assessment-contract";
import { XP_RULES } from "@/lib/xp/rules";

/**
 * The completion panel for a lesson with no per-user state on its page
 * (QUIZ_COMPLETED_LESSONS): passing its quiz completes it, so the panel
 * points there instead of offering a complete button. Static, no learner data.
 */
function QuizCompletesLesson({ lessonId }: { lessonId: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5 sm:p-6" data-testid="lesson-quiz-completion-panel">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <Circle size={22} className="mt-0.5 shrink-0 text-muted-foreground" aria-hidden="true" />
          <div>
            <h3 className="text-base font-bold text-foreground">Finished this lesson?</h3>
            <p className="text-sm text-muted-foreground">
              {`Score ${Math.round(FINAL_PASS_RATIO * 100)}% or more on the lesson quiz to mark it complete (+${XP_RULES.lessonComplete} XP). Every lesson in a module unlocks that module's Lab.`}
            </p>
          </div>
        </div>
        <ButtonLink href={`/quiz/${lessonId}`}>
          <CircleCheck size={16} aria-hidden="true" />
          Complete with the quiz
        </ButtonLink>
      </div>
    </div>
  );
}

const card =
  "rounded-xl border border-border bg-card p-5 transition-colors duration-(--motion-quick) ease-crisp hover:border-primary-border";
const h2 = "text-2xl font-bold leading-snug tracking-tight text-foreground";
const lead = "text-base text-muted-foreground mt-1";

export function LessonOutro({
  lessonId,
  moduleId,
  quizCount,
  quizBest,
  labTasks,
  hasCheatSheet,
  cheatRows = [],
  completion,
  extras,
  references,
}: {
  lessonId: string;
  moduleId: string;
  quizCount: number;
  /** The learner's best lesson-quiz score, when signed in and attempted. */
  quizBest?: { best: number; total: number } | null;
  /** Lab tasks written for this lesson; 0 sends the learner to the module Lab. */
  labTasks: number;
  hasCheatSheet: boolean;
  /** This lesson's own cheat sheet (from its Syntax block); opens in a modal when present. */
  cheatRows?: CheatRow[];
  /** The client "mark lesson complete" panel, when the lesson tracks completion. */
  completion?: ReactNode;
  extras?: LessonExtras;
  references: LessonReference[];
}) {
  const explore = extras?.explore ?? [];
  // An official doc with the same label as a reference entry (print() and print()) would show twice.
  const referenceLabels = new Set(references.map((reference) => reference.label));
  const docs = (extras?.docs ?? []).filter((doc) => !referenceLabels.has(doc.label));
  const cheatCard = cheatRows.length > 0 || hasCheatSheet;

  return (
    <div className="mt-12 space-y-10 sm:space-y-14">
      <section id="next-steps" aria-labelledby="next-steps-title" className="scroll-mt-28 space-y-5 border-t border-border pt-8">
        <div>
          <h2 id="next-steps-title" className={h2}>
            Where to go next
          </h2>
          <p className={lead}>The quiz and the Lab live on their own pages, so this lesson stays about learning.</p>
        </div>
        {completion ?? <QuizCompletesLesson lessonId={lessonId} />}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          <NextStep
            primary
            icon={<ListChecks className="h-5 w-5" />}
            kicker="Quiz"
            title="Check what you learned"
            text={
              quizBest
                ? `Your best is ${quizBest.best} of ${quizBest.total}. Retake the ${quizCount}-question quiz any time; only an improvement adds XP.`
                : `${quizCount} questions, with an explanation after every answer. A verified attempt counts towards opening the module Lab.`
            }
            href={`/quiz/${lessonId}`}
            cta={quizBest ? "Retake the quiz" : "Take the lesson quiz"}
          />
          <NextStep
            icon={<FlaskConical className="h-5 w-5" />}
            kicker="Lab"
            title="Keep going in the Lab"
            text={
              labTasks > 0
                ? `${labTasks} ${labTasks === 1 ? "task" : "tasks"} on this lesson, from writing code to tracing it by hand. Practice only, no XP.`
                : "Write and run code for this module. Its Lab opens once every lesson and quiz in the module is done."
            }
            href={labTasks > 0 ? labLessonHref(lessonId) : labModuleHref(moduleId)}
            cta="Open the Lab"
          />
          <NextStep
            icon={<Layers className="h-5 w-5" />}
            kicker="Review"
            title="Spaced review"
            text="Questions you miss in a quiz come back on a spaced schedule, so what you learned here sticks."
            href="/review"
            cta="Open review"
          />
        </div>
        {/* A companion to all three steps rather than a fourth step, so it sits as one slim bar under them. */}
        {cheatCard ? (
          <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 sm:flex-row sm:items-center">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-primary-border bg-primary-subtle text-primary-text" aria-hidden="true">
              <ScrollText className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="text-base font-bold text-foreground">{cheatRows.length > 0 ? "This lesson at a glance" : "This module at a glance"}</h3>
              <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">
                {cheatRows.length > 0
                  ? `The ${cheatRows.length} lines of code this lesson uses, each with a short note. Keep it open while you do the quiz and the Lab.`
                  : "The code this module uses, one line each with a short note. Keep it open while you do the quiz and the Lab."}
              </p>
            </div>
            {cheatRows.length > 0 ? (
              <LessonCheatSheet rows={cheatRows} moduleHref={hasCheatSheet ? `/cheatsheet/${moduleId}` : undefined} label="Open the cheat sheet" className="shrink-0" />
            ) : (
              <ButtonLink href={`/cheatsheet/${moduleId}`} variant="outline" className="shrink-0">
                Open the cheat sheet <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </ButtonLink>
            )}
          </div>
        ) : null}
      </section>

      {explore.length > 0 ? (
        <section id="explore" className="space-y-4">
          <div>
            <h2 className={h2}>What else you can search for and explore</h2>
            <p className={lead}>Curious to go further? Each card opens a web search in a new tab.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {explore.map((item) => (
              <a
                key={item.query}
                href={`https://www.google.com/search?q=${encodeURIComponent(item.query)}`}
                target="_blank"
                rel="noopener noreferrer"
                className={`${card} group space-y-2`}
              >
                <h3 className="flex items-start gap-2 font-semibold text-sm text-foreground group-hover:text-primary-text">
                  <Search size={15} className="text-primary-text shrink-0 mt-0.5" />
                  <span>{item.query}</span>
                </h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{item.desc}</p>
              </a>
            ))}
          </div>
        </section>
      ) : null}

      {references.length + docs.length > 0 ? (
        <section id="references" className="space-y-4">
          <div>
            <h2 className={h2}>References</h2>
            <p className={lead}>Look things up here whenever you need the exact details.</p>
          </div>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {references.map((reference) => (
              <li key={reference.url}>
                <Link href={reference.url} className={`${card} block h-full space-y-1`}>
                  <span className="font-mono font-semibold text-sm text-primary-text">{reference.label}</span>
                  {reference.note ? (
                    <span className="block text-sm text-muted-foreground leading-relaxed">{reference.note}</span>
                  ) : null}
                </Link>
              </li>
            ))}
            {docs.map((doc) => (
              <li key={doc.url}>
                <a href={doc.url} target="_blank" rel="noopener noreferrer" className={`${card} block h-full space-y-1`}>
                  <span className="flex items-start justify-between gap-2 font-semibold text-sm text-primary-text">
                    <span>{doc.label}</span>
                    <ExternalLink size={14} className="shrink-0 mt-0.5" />
                  </span>
                  <span className="block text-sm text-muted-foreground leading-relaxed">Official Python documentation</span>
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
    <div
      className={`flex flex-col justify-between rounded-xl border p-6 transition-colors duration-(--motion-quick) ease-crisp ${
        primary ? "border-primary-border bg-primary-subtle hover:border-primary" : "border-border bg-card"
      }`}
    >
      <div className="space-y-3">
        <div className="flex size-10 items-center justify-center rounded-full border border-primary-border bg-background text-primary-text">
          {icon}
        </div>
        <div>
          <span className="font-mono text-xs font-medium uppercase tracking-wider text-primary-text">{kicker}</span>
          <h3 className="text-xl font-semibold leading-snug text-foreground">{title}</h3>
        </div>
        <p className="text-sm leading-relaxed text-muted-foreground">{text}</p>
      </div>
      <div className="mt-6">
        {action ??
          (href ? (
            <ButtonLink href={href} variant={primary ? "primary" : "outline"} className="press w-full rounded-full">
              {cta} <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </ButtonLink>
          ) : null)}
      </div>
    </div>
  );
}
