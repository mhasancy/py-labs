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
  | "playground"
  | "reference"
  | "cheatsheets"
  | "review"
  | "flashcards"
  | "dashboard"
  | "xp"
  | "certificate"
  | "account"
  | "files"
  | "achievements"
  | "bookmarks"
  | "docs"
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

/** Top level, in this order (owner decision 2026-11-07). */
export const PRIMARY_NAV: readonly NavItem[] = [
  { href: "/courses", label: "Courses", icon: "courses", match: ["/courses", "/course", "/module", "/lesson"], testId: "link-courses" },
  { href: "/lab", label: "Lab", icon: "lab", match: ["/lab"], testId: "link-lab" },
  { href: "/quizzes", label: "Quiz", icon: "quiz", match: ["/quizzes", "/quiz", "/exam"], testId: "link-quizzes" },
  { href: "/leaderboard", label: "Leaderboard", icon: "leaderboard", match: ["/leaderboard"], testId: "link-leaderboard" },
  { href: "/playground", label: "Playground", icon: "playground", match: ["/playground"], testId: "link-playground" },
];

/** The "More" menu. */
export const MORE_NAV: readonly NavItem[] = [
  { href: "/reference", label: "Reference", icon: "reference", description: "Built-in functions and every type's methods", match: ["/reference"], testId: "link-more-reference" },
  { href: "/cheatsheets", label: "Cheat sheets", icon: "cheatsheets", description: "One page of syntax per module", match: ["/cheatsheets", "/cheatsheet"], testId: "link-more-cheatsheets" },
  { href: "/review", label: "Review", icon: "review", description: "Spaced review of questions you missed", match: ["/review"], testId: "link-more-review" },
  { href: "/flashcards", label: "Flashcards", icon: "flashcards", description: "Short cards for syntax you keep forgetting", match: ["/flashcards"], testId: "link-more-flashcards" },
];

/** The profile menu, for a signed-in learner (owner decision 2026-11-07). */
export const PROFILE_NAV: readonly NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: "dashboard", match: ["/dashboard"], testId: "link-profile-dashboard" },
  { href: "/xp", label: "XP and level", icon: "xp", match: ["/xp"], testId: "link-profile-xp" },
  { href: "/certificate", label: "Certificates", icon: "certificate", match: ["/certificate"], testId: "link-dropdown-certificate" },
  { href: "/account", label: "Account", icon: "account", match: ["/account"], testId: "link-profile-account" },
  { href: "/files", label: "Files", icon: "files", match: ["/files"], testId: "link-profile-files" },
];

/** Kept reachable below the profile list: pages that had a menu entry before the shell. */
export const PROFILE_EXTRA_NAV: readonly NavItem[] = [
  { href: "/achievements", label: "Achievements", icon: "achievements", match: ["/achievements"], testId: "link-profile-achievements" },
  { href: "/bookmarks", label: "Bookmarks", icon: "bookmarks", match: ["/bookmarks"], testId: "link-dropdown-bookmarks" },
];

export const ADMIN_NAV: NavItem = { href: "/admin", label: "Admin console", icon: "admin", match: ["/admin"], testId: "link-profile-admin" };

export const DOCS_NAV: NavItem = { href: "/docs", label: "Docs", icon: "docs", match: ["/docs"], testId: "link-docs" };

/** True when `pathname` is inside the item's section (exact path or a deeper segment). */
export function isNavActive(pathname: string | null, item: Pick<NavItem, "match">): boolean {
  if (!pathname) return false;
  return item.match.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}
