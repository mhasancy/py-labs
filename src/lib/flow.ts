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
  return key ? BROWSE_STOPS[key] : null;
}
