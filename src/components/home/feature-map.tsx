import type { ReactNode } from "react";
import Link from "@/components/link";
import { STATS } from "@/content/stats";
import { LAB_TASK_KINDS } from "@/lib/lab-tasks";
import { QUIZ_KINDS } from "@/lib/quiz-kinds";

/**
 * Home's feature map (owner 2026-12-20, feature visibility plan): one tile for
 * each part of PyLabs, each with a small line drawing of the feature itself,
 * so a visitor sees the Playground, Projects, Flashcards, the Reference and
 * Classes without opening a menu. Drawings use currentColor under token
 * classes and are decorative: the tile's words name the feature.
 */
type Tile = { href: string; title: string; body: string; go: string; art: ReactNode; wide?: boolean };

const svg = (viewBox: string, children: ReactNode) => (
  <svg
    viewBox={viewBox}
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    focusable="false"
    className="h-20 w-full text-primary-text"
  >
    {children}
  </svg>
);

/** An editor, a turtle star and a bar chart: what the Playground runs. */
const PLAYGROUND_ART = svg(
  "0 0 200 84",
  <>
    <rect x="2" y="4" width="96" height="76" rx="6" />
    <path d="M12 20h40M12 32h56M20 44h36M12 56h28" className="text-muted-foreground" stroke="currentColor" />
    <rect x="104" y="4" width="94" height="76" rx="6" />
    <polyline points="151,14 160,42 128,24 174,24 142,42 151,14" />
    <path d="M118 72V58M132 72V52M146 72V62M160 72V48M174 72V56" strokeWidth={6} />
  </>,
);

/** A task with lines of code and three tests, two passed. */
const LAB_ART = svg(
  "0 0 200 84",
  <>
    <rect x="2" y="4" width="196" height="76" rx="6" />
    <path d="M14 22h70M14 36h40M14 50h56M14 64h30" className="text-muted-foreground" stroke="currentColor" />
    <circle cx="120" cy="22" r="7" />
    <path d="M116.5 22l2.5 2.5 4.5-5" />
    <circle cx="120" cy="42" r="7" />
    <path d="M116.5 42l2.5 2.5 4.5-5" />
    <circle cx="120" cy="62" r="7" strokeDasharray="3 3" />
    <path d="M134 22h50M134 42h40M134 62h46" className="text-muted-foreground" stroke="currentColor" />
  </>,
);

/** Three answers, the middle one chosen. */
const QUIZ_ART = svg(
  "0 0 100 84",
  <>
    <rect x="10" y="8" width="80" height="16" rx="8" />
    <rect x="10" y="34" width="80" height="16" rx="8" strokeWidth={3} />
    <path d="M18 42l4 4 7-8" />
    <rect x="10" y="60" width="80" height="16" rx="8" />
  </>,
);

/** A small program window with a prompt. */
const PROJECT_ART = svg(
  "0 0 100 84",
  <>
    <rect x="8" y="8" width="84" height="64" rx="6" />
    <path d="M8 20h84" />
    <path d="M18 36l6 5-6 5M30 48h20" />
  </>,
);

/** Two cards, one turned, and a learning bar. */
const CARDS_ART = svg(
  "0 0 100 84",
  <>
    <rect x="24" y="8" width="54" height="38" rx="5" transform="rotate(-8 51 27)" className="text-muted-foreground" stroke="currentColor" />
    <rect x="22" y="16" width="56" height="40" rx="5" />
    <path d="M36 36h28" />
    <path d="M14 72h72" className="text-muted-foreground" stroke="currentColor" />
    <path d="M14 72h40" strokeWidth={5} />
  </>,
);

/** An open book. */
const REFERENCE_ART = svg(
  "0 0 100 84",
  <>
    <path d="M50 16c-10-6-24-6-34-2v54c10-4 24-4 34 2 10-6 24-6 34-2V14c-10-4-24-4-34 2Z" />
    <path d="M50 16v54" />
    <path d="M24 30h16M24 40h18M60 30h16M60 40h12" className="text-muted-foreground" stroke="currentColor" />
  </>,
);

/** A board and three learners. */
const CLASS_ART = svg(
  "0 0 100 84",
  <>
    <rect x="10" y="8" width="80" height="44" rx="4" />
    <path d="M20 24h30M20 34h44" className="text-muted-foreground" stroke="currentColor" />
    <circle cx="26" cy="68" r="6" />
    <circle cx="50" cy="68" r="6" />
    <circle cx="74" cy="68" r="6" />
  </>,
);

/** A certificate with a seal. */
const CERTIFICATE_ART = svg(
  "0 0 100 84",
  <>
    <rect x="10" y="6" width="80" height="54" rx="4" />
    <path d="M24 22h52M30 34h40" className="text-muted-foreground" stroke="currentColor" />
    <circle cx="50" cy="60" r="10" />
    <path d="M44 68l-4 12 10-5 10 5-4-12" />
  </>,
);

export function FeatureMap({ projects }: { projects: number }) {
  const tiles: Tile[] = [
    {
      href: "/playground?template=turtle-star",
      title: "Playground",
      body: "Real Python in your browser. Draw with turtle, plot charts with Matplotlib, use NumPy and open files.",
      go: "Draw a star",
      art: PLAYGROUND_ART,
      wide: true,
    },
    {
      href: "/labs",
      title: "Labs",
      body: `${STATS.labTasks} tasks in ${LAB_TASK_KINDS.length} kinds: write it, fix it, predict it, trace it. Tests say what is still wrong.`,
      go: "Open the Lab",
      art: LAB_ART,
      wide: true,
    },
    { href: "/quizzes", title: "Quizzes", body: `${STATS.questions} questions in ${QUIZ_KINDS.length} kinds, marked on the server.`, go: "Take a quiz", art: QUIZ_ART },
    { href: "/projects", title: "Projects", body: `${projects} small programs to build, from a guessing game to a log analyser.`, go: "See the projects", art: PROJECT_ART },
    { href: "/flashcards", title: "Flashcards and review", body: "Cards for every module. Questions you miss come back days later.", go: "Start a deck", art: CARDS_ART },
    {
      href: "/reference",
      title: "Reference and cheat sheets",
      body: `${STATS.referenceEntries} built-ins and methods explained, and one page of syntax per module.`,
      go: "Look something up",
      art: REFERENCE_ART,
    },
    // Wide too, so the last row is full: two wide, four narrow, two wide.
    { href: "/teachers", title: "Free classes", body: "Teachers set work with a join code and see each learner's progress.", go: "For teachers", art: CLASS_ART, wide: true },
    { href: "/certificates", title: "Certificates", body: "Pass a course final at 80% for a certificate anyone can check.", go: "How it works", art: CERTIFICATE_ART, wide: true },
  ];
  return (
    <ul className="grid gap-x-column gap-y-block sm:grid-cols-2 lg:grid-cols-4" aria-label="Parts of PyLabs" data-testid="home-feature-map">
      {tiles.map((tile) => (
        <li key={tile.href} className={tile.wide ? "sm:col-span-2" : undefined}>
          <Link
            href={tile.href}
            className="row-link group flex h-full flex-col gap-2 rounded-lg border border-border p-4 hover:border-foreground hover:bg-muted"
            data-testid={`link-feature-${tile.title.toLowerCase().replace(/[^a-z]+/g, "-")}`}
          >
            {tile.art}
            <h3 className="text-item">{tile.title}</h3>
            <p className="text-base text-muted-foreground">{tile.body}</p>
            <span className="mt-auto text-sm font-semibold text-primary-text group-hover:underline">{tile.go}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
