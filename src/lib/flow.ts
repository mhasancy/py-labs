/**
 * Where the site moves and where it leads (docs/MOTION_REDESIGN.md). Pure, so
 * the rules can be read and tested without a browser.
 */

/** Pages a visitor browses. Everything else (reading, coding, tests, forms, admin) stays still. */
const BROWSE_EXACT = new Set([
  "/",
  "/courses",
  "/labs",
  "/quizzes",
  "/leaderboard",
  "/reference",
  "/cheatsheets",
  "/guide",
  "/dashboard",
  "/xp",
  "/achievements",
  "/certificates",
  // Gate G4 (owner 2026-12-19): the other pages a visitor browses.
  "/projects",
  "/interview-questions",
  "/teachers",
  "/about",
]);

/**
 * A course page is /courses/{course} and a module page /courses/{course}/{module};
 * a lesson one level deeper is reading, so it stays still.
 */
function browseKey(pathname: string): "course" | "module" | null {
  const parts = pathname.split("/").filter(Boolean);
  if (parts[0] !== "courses") return null;
  if (parts.length === 2) return "course";
  if (parts.length === 3) return "module";
  return null;
}

/** True on pages that take inertial scrolling and the run line. */
export function isBrowsePage(pathname: string | null): boolean {
  if (!pathname) return false;
  return BROWSE_EXACT.has(pathname) || browseKey(pathname) !== null;
}

export type NextStop = { href: string; label: string; line: string };

const STOPS: Record<string, NextStop> = {
  "/courses": { href: "/labs", label: "The Labs", line: "Write it, fix it, predict it, trace it." },
  "/labs": { href: "/quizzes", label: "The quizzes", line: "Check what stayed." },
  "/quizzes": { href: "/leaderboard", label: "The leaderboard", line: "See what verified work is worth this season." },
  "/leaderboard": { href: "/courses", label: "The courses", line: "Three courses, all open from the start." },
  "/reference": { href: "/cheatsheets", label: "Cheat sheets", line: "One page of syntax for each module." },
  "/cheatsheets": { href: "/flashcards", label: "Flashcards", line: "Short cards for syntax you keep forgetting." },
  "/guide": { href: "/courses", label: "The courses", line: "Three courses, all open from the start." },
  "/xp": { href: "/leaderboard", label: "The leaderboard", line: "Your place this season." },
  "/achievements": { href: "/certificates", label: "Certificates", line: "One for each course final you pass." },
  "/dashboard": { href: "/leaderboard", label: "The leaderboard", line: "Your place this season." },
  "/notes": { href: "/courses", label: "The courses", line: "Back to the lessons." },
  "/files": { href: "/playground", label: "The playground", line: "Open a file and run it." },
  "/certificate/verify": { href: "/courses", label: "The courses", line: "Three courses, all open from the start." },
  "/certificates": { href: "/courses", label: "The courses", line: "Pick the next one." },
  // Gate G4 (owner 2026-12-19): the next step on six more pages.
  "/projects": { href: "/playground", label: "The playground", line: "Start a project in a blank file." },
  "/interview-questions": { href: "/quizzes", label: "The quizzes", line: "Check what stayed, question by question." },
  "/teachers": { href: "/classes", label: "Classes", line: "Make a class and share its join code." },
  "/classes": { href: "/guide#f-teach-class", label: "How classes work", line: "Set work, see practice, download progress." },
  "/flashcards": { href: "/review", label: "Review", line: "Cards you were still learning come back here." },
  "/review": { href: "/quizzes", label: "The quizzes", line: "Try a full lesson quiz next." },
  "/about": { href: "/courses", label: "The courses", line: "Three courses, all open from the start." },
};

const BROWSE_STOPS: Record<"course" | "module", NextStop> = {
  course: { href: "/labs", label: "The Labs", line: "Practise any lesson of this course." },
  module: { href: "/cheatsheets", label: "Cheat sheets", line: "One page of syntax for each module." },
};

/** The page that follows this one, for the band above the footer. */
export function nextStop(pathname: string | null): NextStop | null {
  if (!pathname) return null;
  if (STOPS[pathname]) return STOPS[pathname];
  const key = browseKey(pathname);
  if (!key) return null;
  // A course leads to its own Labs, a module to its own cheat sheet.
  const [, course, courseModule] = pathname.split("/").filter(Boolean);
  if (key === "course") return { ...BROWSE_STOPS.course, href: `/labs/${course}` };
  return { ...BROWSE_STOPS.module, href: `/cheatsheets/${course}/${courseModule}`, label: "This module's cheat sheet", line: "One page of its syntax, to keep open while you code." };
}
