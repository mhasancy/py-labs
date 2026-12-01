/**
 * Where the site moves and where it leads (docs/MOTION_REDESIGN.md). Pure, so
 * the rules can be read and tested without a browser.
 */

/** Pages a visitor browses. Everything else (reading, coding, tests, forms, admin) stays still. */
const BROWSE_EXACT = new Set([
  "/",
  "/courses",
  "/lab",
  "/quizzes",
  "/leaderboard",
  "/reference",
  "/cheatsheets",
  "/docs",
  "/dashboard",
  "/xp",
  "/achievements",
  "/certificate",
]);
const BROWSE_PREFIX = ["/course/", "/module/"] as const;

/** True on pages that take inertial scrolling and the run line. */
export function isBrowsePage(pathname: string | null): boolean {
  if (!pathname) return false;
  return BROWSE_EXACT.has(pathname) || BROWSE_PREFIX.some((prefix) => pathname.startsWith(prefix));
}

/** The pages that introduce the site: they end on the next page's band, the full footer and the wordmark. */
export function closesInFull(pathname: string | null): boolean {
  return pathname === "/" || pathname === "/courses" || Boolean(pathname?.startsWith("/course/"));
}

export type NextStop = { href: string; label: string; line: string };

const STOPS: Record<string, NextStop> = {
  "/courses": { href: "/lab", label: "The Lab", line: "Write it, fix it, predict it, trace it." },
  "/course/": { href: "/lab", label: "The Lab", line: "Practise any lesson of this course." },
  "/module/": { href: "/cheatsheets", label: "Cheat sheets", line: "One page of syntax for each module." },
  "/lab": { href: "/quizzes", label: "The quizzes", line: "Check what stayed." },
  "/quizzes": { href: "/leaderboard", label: "The leaderboard", line: "See what verified work is worth this season." },
  "/leaderboard": { href: "/courses", label: "The courses", line: "Three courses, all open from the start." },
  "/reference": { href: "/cheatsheets", label: "Cheat sheets", line: "One page of syntax for each module." },
  "/cheatsheets": { href: "/flashcards", label: "Flashcards", line: "Short cards for syntax you keep forgetting." },
  "/docs": { href: "/courses", label: "The courses", line: "Three courses, all open from the start." },
  "/xp": { href: "/leaderboard", label: "The leaderboard", line: "Your place this season." },
  "/achievements": { href: "/certificate", label: "Certificates", line: "One for each course final you pass." },
  "/dashboard": { href: "/leaderboard", label: "The leaderboard", line: "Your place this season." },
  "/notes": { href: "/courses", label: "The courses", line: "Back to the lessons." },
  "/files": { href: "/playground", label: "The playground", line: "Open a file and run it." },
  "/certificate/verify": { href: "/courses", label: "The courses", line: "Three courses, all open from the start." },
  "/certificate": { href: "/courses", label: "The courses", line: "Pick the next one." },
};

/** The page that follows this one, for the band above the footer. */
export function nextStop(pathname: string | null): NextStop | null {
  if (!pathname) return null;
  if (STOPS[pathname]) return STOPS[pathname];
  const prefix = BROWSE_PREFIX.find((value) => pathname.startsWith(value));
  return prefix ? STOPS[prefix] : null;
}
