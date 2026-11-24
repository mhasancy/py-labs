import {
  Award,
  Bookmark,
  BookOpen,
  Compass,
  FileText,
  FlaskConical,
  GraduationCap,
  HardDrive,
  Layers,
  LayoutDashboard,
  ListChecks,
  Medal,
  NotebookPen,
  RotateCcw,
  TerminalSquare,
  Trophy,
  UserRound,
  Zap,
  type LucideIcon,
} from "lucide-react";

/**
 * Every shell destination, in one place (P4 owner decision 2026-11-07). The
 * header, the mobile drawer and the profile menu all render from these lists.
 */
export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Shown only to signed-in learners. */
  account?: boolean;
  /** Icon key for the client "More" dropdown, which cannot receive components from the server. */
  iconName?: string;
  /** Extra routes that count as this item for the active state. */
  matches?: string[];
};

/** Top level, always visible on wide screens. */
export const PRIMARY_NAV: NavItem[] = [
  { href: "/courses", label: "Courses", icon: GraduationCap, matches: ["/course/", "/module/", "/lesson/"] },
  { href: "/lab", label: "Lab", icon: FlaskConical, matches: ["/lab/"] },
  { href: "/quizzes", label: "Quiz", icon: ListChecks, matches: ["/quiz/", "/exam/"] },
  { href: "/leaderboard", label: "Leaderboard", icon: Trophy },
  { href: "/playground", label: "Playground", icon: TerminalSquare },
];

/** The "More" menu: reference material and review tools. */
export const MORE_NAV: NavItem[] = [
  { href: "/reference", label: "Reference", icon: BookOpen, iconName: "book-open", matches: ["/reference/"] },
  { href: "/cheatsheets", label: "Cheat sheets", icon: FileText, iconName: "file-text", matches: ["/cheatsheet/"] },
  { href: "/review", label: "Review", icon: RotateCcw, iconName: "rotate-ccw", account: true },
  { href: "/flashcards", label: "Flashcards", icon: Layers, iconName: "layers" },
  { href: "/docs", label: "Docs", icon: Compass, iconName: "compass" },
];

/** The profile menu, signed-in only. */
export const PROFILE_NAV: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/xp", label: "XP", icon: Zap },
  { href: "/certificate", label: "Certificates", icon: Award },
  { href: "/achievements", label: "Achievements", icon: Medal },
  { href: "/bookmarks", label: "Bookmarks", icon: Bookmark },
  { href: "/notes", label: "Notes", icon: NotebookPen },
  { href: "/files", label: "Files", icon: HardDrive },
  { href: "/account", label: "Account", icon: UserRound },
];

export const visibleItems = (items: NavItem[], signedIn: boolean) => items.filter((item) => signedIn || !item.account);

/** The serialisable part of an item: what a client component may receive from the server. */
export type NavTarget = Pick<NavItem, "href" | "label" | "matches">;
export const navTarget = ({ href, label, matches }: NavItem): NavTarget => ({ href, label, ...(matches ? { matches } : {}) });

/** Whether `pathname` is inside `item` (its own page or one of its `matches` prefixes). */
export function isActive(item: NavTarget, pathname: string): boolean {
  if (pathname === item.href || pathname.startsWith(`${item.href}/`)) return true;
  return (item.matches ?? []).some((prefix) => pathname.startsWith(prefix));
}
