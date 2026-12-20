/**
 * The site navigation, as data. One list feeds the header, its menus, the
 * mobile menu and the footer, so a destination is named in one place. Items
 * are plain serialisable objects (the icon is a name, not a component): they
 * cross from the server header into client islands as props.
 */

export type NavIconName =
  | "courses"
  | "lab"
  | "quiz"
  | "leaderboard"
  | "classes"
  | "playground"
  | "reference"
  | "cheatsheets"
  | "review"
  | "flashcards"
  | "projects"
  | "dashboard"
  | "xp"
  | "certificate"
  | "account"
  | "files"
  | "achievements"
  | "notes"
  | "docs"
  | "interview"
  | "teachers"
  | "admin";

export type NavItem = {
  href: string;
  label: string;
  icon: NavIconName;
  /** One line under the label in menus. */
  description?: string;
  /** Path prefixes that make this item the current section. */
  match: readonly string[];
  testId: string;
};

/** Top level, in this order (owner decision 2026-11-07; the leaderboard moved into More on 2026-12-12). */
export const PRIMARY_NAV: readonly NavItem[] = [
  { href: "/courses", label: "Courses", icon: "courses", match: ["/courses"], testId: "link-courses" },
  { href: "/labs", label: "Labs", icon: "lab", match: ["/labs"], testId: "link-lab" },
  { href: "/quizzes", label: "Quizzes", icon: "quiz", match: ["/quizzes"], testId: "link-quizzes" },
  { href: "/playground", label: "Playground", icon: "playground", match: ["/playground"], testId: "link-playground" },
];

/**
 * The "Explore" menu, in two groups (gate G5, owner 2026-12-19; it was a flat
 * "More" list). Leaderboard and Classes joined it on 2026-12-12.
 */
export const EXPLORE_PRACTICE_NAV: readonly NavItem[] = [
  { href: "/flashcards", label: "Flashcards", icon: "flashcards", description: "Short cards for syntax you keep forgetting", match: ["/flashcards"], testId: "link-more-flashcards" },
  { href: "/review", label: "Review", icon: "review", description: "Spaced review of questions you missed", match: ["/review"], testId: "link-more-review" },
  { href: "/projects", label: "Projects", icon: "projects", description: "Guided projects to build", match: ["/projects"], testId: "link-more-projects" },
  { href: "/interview-questions", label: "Interview questions", icon: "interview", description: "Python questions with worked answers", match: ["/interview-questions"], testId: "link-more-interview" },
];

export const EXPLORE_REFERENCE_NAV: readonly NavItem[] = [
  { href: "/reference", label: "Reference", icon: "reference", description: "Built-in functions and every type's methods", match: ["/reference"], testId: "link-more-reference" },
  { href: "/cheatsheets", label: "Cheat sheets", icon: "cheatsheets", description: "One page of syntax per module", match: ["/cheatsheets"], testId: "link-more-cheatsheets" },
  { href: "/leaderboard", label: "Leaderboard", icon: "leaderboard", description: "Season and all-time XP rankings", match: ["/leaderboard"], testId: "link-more-leaderboard" },
  { href: "/classes", label: "Classes", icon: "classes", description: "Join or run a free class", match: ["/classes"], testId: "link-more-classes" },
  { href: "/teachers", label: "For teachers", icon: "teachers", description: "Free classes, set work, see progress", match: ["/teachers"], testId: "link-more-teachers" },
];

/** The reference pages of the second list, and the class and ranking pages after them. */
const LOOK_UP_HREFS = new Set(["/reference", "/cheatsheets"]);

/**
 * The groups of the "Practice and reference" menu, with their headings, in
 * order (owner 2026-12-20: the menu was named "Explore", a label that did not
 * say what was inside, and Leaderboard and Classes sat under "Look up").
 */
export const EXPLORE_GROUPS: readonly { title: string; items: readonly NavItem[] }[] = [
  { title: "Practise", items: EXPLORE_PRACTICE_NAV },
  { title: "Look things up", items: EXPLORE_REFERENCE_NAV.filter((item) => LOOK_UP_HREFS.has(item.href)) },
  { title: "Classes and rankings", items: EXPLORE_REFERENCE_NAV.filter((item) => !LOOK_UP_HREFS.has(item.href)) },
];

/** The header button's name for that menu; on narrower screens only its first word shows. */
export const EXPLORE_LABEL = "Practice and reference";

/** Every Explore item in one list (the old "More" list, kept for the drawer and checks). */
export const MORE_NAV: readonly NavItem[] = [...EXPLORE_PRACTICE_NAV, ...EXPLORE_REFERENCE_NAV];

/** The profile menu, for a signed-in learner (owner decision 2026-11-07). */
export const PROFILE_NAV: readonly NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: "dashboard", match: ["/dashboard"], testId: "link-profile-dashboard" },
  { href: "/xp", label: "XP and level", icon: "xp", match: ["/xp"], testId: "link-profile-xp" },
  { href: "/certificates", label: "Certificates", icon: "certificate", match: ["/certificates", "/certificate"], testId: "link-dropdown-certificate" },
  { href: "/account", label: "Account", icon: "account", match: ["/account"], testId: "link-profile-account" },
  { href: "/files", label: "Files", icon: "files", match: ["/files"], testId: "link-profile-files" },
];

/** Kept reachable below the profile list: pages with no other way in. */
export const PROFILE_EXTRA_NAV: readonly NavItem[] = [
  { href: "/notes", label: "Your notes", icon: "notes", match: ["/notes"], testId: "link-profile-notes" },
  { href: "/achievements", label: "Achievements", icon: "achievements", match: ["/achievements"], testId: "link-profile-achievements" },
];

export const ADMIN_NAV: NavItem = { href: "/admin", label: "Admin console", icon: "admin", match: ["/admin"], testId: "link-profile-admin" };

export const GUIDE_NAV: NavItem = { href: "/guide", label: "Guide", icon: "docs", match: ["/guide"], testId: "link-guide" };

/** True when `pathname` is inside the item's section (exact path or a deeper segment). */
export function isNavActive(pathname: string | null, item: Pick<NavItem, "match">): boolean {
  if (!pathname) return false;
  return item.match.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}
