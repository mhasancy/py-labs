import Link from "@/components/link";
import { NavIcon } from "@/components/shell/nav-icon";
import type { NavIconName } from "@/components/shell/nav-items";
import { STATS } from "@/content/stats";
import { LAB_TASK_KINDS } from "@/lib/lab-tasks";
import { QUIZ_KINDS } from "@/lib/quiz-kinds";

/**
 * Home's index of every part of PyLabs (owner 2026-12-20: every feature a
 * learner can use should be easy to reach). One row per part, each with the
 * same icon the menus use, a fact and a plain line, so a visitor finds the
 * Playground, Projects, Flashcards, Review, the Reference and Classes without
 * opening a menu. Rows, not drawings: the owner found the line drawings and
 * their card layout poor, and the rest of Home already shows the real thing.
 */
type Row = { href: string; title: string; icon: NavIconName; fact: string; body: string };

export function FeatureMap({ projects }: { projects: number }) {
  const rows: Row[] = [
    { href: "/playground", title: "Playground", icon: "playground", fact: "Python 3 in the browser", body: "Run your own code, draw with turtle, plot charts and use NumPy." },
    { href: "/labs", title: "Labs", icon: "lab", fact: `${STATS.labTasks} tasks`, body: `${LAB_TASK_KINDS.length} kinds: write it, fix it, predict it, trace it.` },
    { href: "/quizzes", title: "Quizzes", icon: "quiz", fact: `${STATS.questions} questions`, body: `${QUIZ_KINDS.length} kinds of question, marked on the server.` },
    { href: "/projects", title: "Projects", icon: "projects", fact: `${projects} programs`, body: "Build a whole program, from a guessing game to a log analyser." },
    { href: "/flashcards", title: "Flashcards", icon: "flashcards", fact: "A deck per module", body: "Flip cards for the syntax you keep forgetting. No ID needed." },
    { href: "/review", title: "Review", icon: "review", fact: "Spaced over days", body: "Questions you miss come back just before you would forget them." },
    { href: "/reference", title: "Reference", icon: "reference", fact: `${STATS.referenceEntries} entries`, body: "Every built-in function and method, with an example you can run." },
    { href: "/cheatsheets", title: "Cheat sheets", icon: "cheatsheets", fact: "One per module", body: "The syntax of each module on a single page." },
    { href: "/interview-questions", title: "Interview questions", icon: "interview", fact: "Worked answers", body: "Common Python questions, answered and explained." },
    { href: "/teachers", title: "Free classes", icon: "teachers", fact: "For teachers", body: "Set work with a join code and see each learner's progress." },
    { href: "/leaderboard", title: "Leaderboard", icon: "leaderboard", fact: "One board per course", body: "Verified learning earns XP and a place for the season." },
    { href: "/certificates", title: "Certificates", icon: "certificate", fact: "80% on a final", body: "A certificate in your name, with a code anyone can check." },
  ];
  return (
    <ul className="grid gap-x-column sm:grid-cols-2 xl:grid-cols-3" aria-label="Parts of PyLabs" data-testid="home-feature-map">
      {rows.map((row) => (
        <li key={row.href} className="border-t border-border">
          <Link
            href={row.href}
            className="row-link group flex items-start gap-4 py-5"
            data-testid={`link-feature-${row.title.toLowerCase().replace(/[^a-z]+/g, "-")}`}
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-primary-subtle text-primary-text">
              <NavIcon name={row.icon} size={20} />
            </span>
            <span className="min-w-0 flex-1 space-y-1">
              <span className="flex flex-wrap items-baseline gap-x-2">
                <span className="text-item font-semibold text-foreground group-hover:underline">{row.title}</span>
                <span className="text-sm tabular-nums text-muted-foreground">{row.fact}</span>
              </span>
              <span className="block text-base text-muted-foreground">{row.body}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
