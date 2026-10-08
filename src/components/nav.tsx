/**
 * Site header. A server component: the links, the signed-in state and the theme
 * button all render on the server. Small client islands handle the mobile
 * drawer, dropdowns, and the accessible hover/focus labels; account and theme mutations
 * still post directly to server actions.
 */
import Link from "next/link";
import {
  Menu,
  LogOut,
  Shield,
  HardDrive,
  Code2,
  TerminalSquare,
  GraduationCap,
  Zap,
  BookOpen,
  Sparkles,
  RotateCcw,
  Compass,
  FileText,
  Trophy,
  Award,
  Medal,
  Search,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Logo } from "./logo";
import { HomeLogoLink } from "./home-logo-link";
import { MobileMenu } from "./mobile-menu";
import { NavScrollHide } from "./nav-scroll-hide";
import { NavTooltip } from "./nav-tooltip";
import { NavDropdown } from "./nav-dropdown";
import type { NavDropdownItem } from "./nav-dropdown";
import { UserNavDropdown } from "./user-nav-dropdown";
import { ThemeToggle } from "./theme-toggle";
import { SearchTypewriter } from "./search-typewriter";
import { ButtonLink, buttonClass } from "./ui";
import { signOut } from "@/app/actions/sign-out";
import { currentUser } from "@/lib/session";
import { getTheme } from "@/lib/theme";
import { isPlaceholderEmail } from "@/lib/recovery";
import { getUserNotificationFeed } from "@/db/queries/notifications";
import type { NotificationItem } from "@/db/queries/notifications";
import { xpForUser } from "@/db/queries/analytics";
import { DISPLAY_VERSION } from "@/lib/version";
import { NotificationBell } from "./notification-bell";
import { cn } from "@/lib/utils";

// Navigation links definition
type NavLinkItem = { href: string; label: string; icon?: LucideIcon };

const LINK_COURSE: NavLinkItem = { href: "/course", label: "Course", icon: GraduationCap };
const LINK_PRACTICE: NavLinkItem = { href: "/practice", label: "Practice", icon: Code2 };
const LINK_PLAYGROUND: NavLinkItem = { href: "/playground", label: "Playground", icon: TerminalSquare };
const LINK_DOCS: NavLinkItem = { href: "/docs", label: "Docs", icon: Compass };
const LINK_QUIZZES: NavLinkItem = { href: "/quizzes", label: "Quizzes", icon: BookOpen };
const LINK_REVIEW: NavLinkItem = { href: "/review", label: "Review", icon: RotateCcw };
const LINK_FLASHCARDS: NavLinkItem = { href: "/flashcards", label: "Flashcards", icon: Sparkles };
const LINK_ACHIEVEMENTS: NavLinkItem = { href: "/achievements", label: "Achievements", icon: Medal };
const LINK_REFERENCE: NavLinkItem = { href: "/reference", label: "Reference", icon: BookOpen };
const LINK_CHEATSHEETS: NavLinkItem = { href: "/cheatsheets", label: "Cheat sheets", icon: FileText };
const LINK_LEADERBOARD: NavLinkItem = { href: "/leaderboard", label: "Leaderboard", icon: Trophy };
const LINK_CERTIFICATE: NavLinkItem = { href: "/certificate", label: "Certificate", icon: Award };
const LINK_BOOKMARKS: NavLinkItem = { href: "/bookmarks", label: "Bookmarks", icon: BookOpen };
const LINK_XP: NavLinkItem = { href: "/xp", label: "XP Tracker", icon: Zap };

type DrawerSection = {
  title: string;
  links: NavLinkItem[];
};

function getDrawerSections(isLoggedIn: boolean): DrawerSection[] {
  return [
    {
      title: "Course & Learning",
      links: isLoggedIn ? [LINK_COURSE, LINK_BOOKMARKS, LINK_CERTIFICATE] : [LINK_COURSE],
    },
    {
      // The primary nav holding Practice and Playground is hidden below lg,
      // where this drawer replaces it, so the drawer must carry them too.
      title: "Practice & Quizzes",
      links: isLoggedIn
        ? [LINK_PRACTICE, LINK_PLAYGROUND, LINK_QUIZZES, LINK_REVIEW, LINK_FLASHCARDS]
        : [LINK_PRACTICE, LINK_PLAYGROUND, LINK_QUIZZES, LINK_FLASHCARDS],
    },
    {
      title: "Reference & Guides",
      links: [LINK_REFERENCE, LINK_CHEATSHEETS, LINK_DOCS],
    },
    {
      title: "Community",
      links: isLoggedIn
        ? [LINK_LEADERBOARD, LINK_ACHIEVEMENTS, LINK_XP]
        : [LINK_LEADERBOARD, LINK_XP],
    },
  ];
}

export async function Nav() {
  const [user, theme] = await Promise.all([currentUser(), getTheme()]);
  let unreadCount = 0;
  let userNotifications: NotificationItem[] = [];
  let userXp = 0;
  if (user) {
    try {
      const [feed, xp] = await Promise.all([
        getUserNotificationFeed(user.id, 20),
        xpForUser(user.id),
      ]);
      userNotifications = feed.notifications;
      unreadCount = feed.unreadCount;
      userXp = xp;
    } catch {
      // Graceful fallback
    }
  }

  const drawerSections = getDrawerSections(Boolean(user));
  const themeButton = <ThemeToggle initialTheme={theme} />;

  const quizDropdownItems: NavDropdownItem[] = [
    {
      href: "/quizzes",
      label: "Quizzes & Exams",
      description: "Lesson checks, module exams & final exam",
      iconName: "book-open",
      section: "Assess",
    },
    ...(user
      ? [
          {
            href: "/review",
            label: "Spaced Review",
            description: "Leitner repetition for missed questions",
            iconName: "rotate-ccw",
            section: "Reinforce",
          },
        ]
      : []),
    {
      href: "/flashcards",
      label: "Flashcards",
      description: "Interactive bite-sized syntax memory cards",
      iconName: "sparkles",
      section: "Reinforce",
    },
  ];

  const resourceDropdownItems: NavDropdownItem[] = [
    {
      href: "/reference",
      label: "Python Reference",
      description: "Built-in functions, data structures & methods",
      iconName: "book-open",
      section: "Learn",
    },
    {
      href: "/cheatsheets",
      label: "Cheat Sheets",
      description: "Quick-reference syntax & recipe cards",
      iconName: "file-text",
      section: "Learn",
    },
    {
      href: "/docs",
      label: "Documentation",
      description: "Platform guides & architectural overviews",
      iconName: "compass",
      section: "Learn",
    },
    {
      href: "/leaderboard",
      label: "Leaderboard",
      description: "Learner streaks, XP & rank standings",
      iconName: "trophy",
      section: "Progress",
    },
    {
      href: "/certificate",
      label: "Course Certificate",
      description: "Verified course completion & credentials",
      iconName: "award",
      section: "Progress",
    },
    {
      href: "/xp",
      label: "XP Tracker",
      description: "XP breakdown, mechanics & personal history",
      iconName: "zap",
      section: "Progress",
    },
  ];

  return (
    <>
      <header id="navigation" tabIndex={-1} aria-label="Site navigation" className="fixed top-0 left-0 right-0 z-50 w-full border-b border-border/80 nav-glass nav-gradient-line nav-scroll-hide">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-2 sm:gap-3 px-3 sm:px-6">
        {/* 1. Pylabs Logo */}
        <HomeLogoLink />

        {/* 2. Gap before search (ml-auto) & right navigation group */}
        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          {/* 3. Search */}
          <SearchTypewriter />

          {/* 4-9. Core Learning Anchors: Course, Practice, Playground, Drive, Quizzes, Resources */}
          <nav
            className="hidden lg:flex items-center gap-0.5"
            aria-label="Primary navigation"
          >
            <NavTooltip label="Curriculum overview">
              <ButtonLink
                href="/course"
                variant="ghost"
                size="sm"
                aria-label="Course"
                className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 xl:px-2.5 text-sm font-medium text-muted-fg transition-colors hover:bg-accent hover:text-fg"
                data-testid="link-course"
              >
                <GraduationCap size={15} className="text-primary" />
                <span className="hidden xl:inline">Course</span>
              </ButtonLink>
            </NavTooltip>

            <NavTooltip label="Hands-on coding exercises">
              <ButtonLink
                href="/practice"
                variant="ghost"
                size="sm"
                aria-label="Practice"
                className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 xl:px-2.5 text-sm font-medium text-muted-fg transition-colors hover:bg-accent hover:text-fg"
                data-testid="link-practice"
              >
                <Code2 size={15} className="text-primary" />
                <span className="hidden xl:inline">Practice</span>
              </ButtonLink>
            </NavTooltip>

            <NavTooltip label="Interactive WebAssembly Python runner">
              <ButtonLink
                href="/playground"
                variant="ghost"
                size="sm"
                aria-label="Playground"
                className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 xl:px-2.5 text-sm font-medium text-muted-fg transition-colors hover:bg-accent hover:text-fg"
                data-testid="link-playground"
              >
                <TerminalSquare size={15} className="text-primary" />
                <span className="hidden xl:inline">Playground</span>
              </ButtonLink>
            </NavTooltip>

            <NavTooltip label="Cloud storage & code file management">
              <ButtonLink
                href={user ? "/files" : "/signin?next=/files"}
                variant="ghost"
                size="sm"
                aria-label="Drive"
                className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 xl:px-2.5 text-sm font-medium text-muted-fg transition-colors hover:bg-accent hover:text-fg"
                data-testid="link-drive"
              >
                <HardDrive size={15} className="text-primary" />
                <span className="hidden xl:inline">Drive</span>
              </ButtonLink>
            </NavTooltip>

            <NavDropdown label="Quizzes" items={quizDropdownItems} />
            <NavDropdown label="Resources" items={resourceDropdownItems} />
          </nav>

          {/* 10. Mode (Theme Toggle) */}
          {themeButton}

          {user ? (
            <>
              <NavTooltip label={`${userXp.toLocaleString()} total XP earned — View XP Tracker`}>
                <Link
                  href="/xp"
                  className="hidden shrink-0 whitespace-nowrap items-center gap-1 rounded-full border border-primary/25 bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary transition hover:bg-primary/20 sm:flex"
                  aria-label={`${userXp.toLocaleString()} XP — View XP Tracker`}
                >
                  <Zap size={11} className="fill-primary text-primary" />
                  <span>{userXp.toLocaleString()}</span>
                </Link>
              </NavTooltip>

              <NotificationBell
                initialNotifications={userNotifications}
                initialUnreadCount={unreadCount}
              />

              <UserNavDropdown
                user={user}
                displayEmail={
                  isPlaceholderEmail(user.email) ? null : user.email
                }
              />
            </>
          ) : (
            <>
              <NavTooltip label="Sign in to your account">
                <ButtonLink
                  href="/signin"
                  variant="ghost"
                  size="sm"
                  className="text-muted-fg hover:text-fg"
                >
                  Sign in
                </ButtonLink>
              </NavTooltip>
              <NavTooltip label="Create a free learner ID">
                <ButtonLink
                  href="/signup"
                  size="sm"
                  className="pulse-ring"
                  data-testid="link-signup"
                >
                  Start free
                </ButtonLink>
              </NavTooltip>
            </>
          )}

          {/* Mobile and Tablet Menu Drawer */}
          <MobileMenu className="relative lg:hidden">
            <summary
              className={cn(
                buttonClass({ variant: "ghost", size: "icon" }),
                "cursor-pointer list-none size-9 sm:size-8.5 rounded-md border border-border/70 hover:bg-bg-subtle flex items-center justify-center",
              )}
              aria-label="Open navigation menu"
              title="Navigation menu"
              data-testid="button-menu"
            >
              <Menu size={18} />
            </summary>
            <div
              className="card absolute right-0 mt-2 max-h-[calc(100dvh-4.5rem)] w-72 sm:w-80 space-y-3 overflow-y-auto overscroll-contain p-3 text-left shadow-2xl border border-border bg-card rounded-2xl z-50"
              data-testid="menu-panel"
            >
              <form action="/search" role="search" className="px-0.5">
                <label htmlFor="mobile-menu-search" className="sr-only">
                  Search the course
                </label>
                <div className="relative flex items-center">
                  <Search
                    size={14}
                    className="pointer-events-none absolute left-2.5 text-muted-fg"
                    aria-hidden="true"
                  />
                  <input
                    id="mobile-menu-search"
                    name="q"
                    type="search"
                    autoComplete="off"
                    placeholder="Search the course"
                    className="h-10 w-full rounded-lg border border-border bg-input-bg pl-8 pr-3 text-base text-fg outline-none placeholder:text-muted-fg/70 focus:border-primary focus:ring-2 focus:ring-primary/25 transition-colors md:text-sm"
                    data-testid="input-mobile-search"
                  />
                </div>
              </form>
              {drawerSections.map((section, idx) => (
                <div key={section.title} className={cn("space-y-0.5", idx > 0 && "border-t border-border/60 pt-2")}>
                  <div className="px-2 pb-1 text-3xs font-bold uppercase tracking-wider text-muted-fg/70">
                    {section.title}
                  </div>
                  {section.links.map((link) => (
                    <Link
                      key={link.href}
                      href={link.href}
                      className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium text-muted-fg transition-colors hover:bg-accent hover:text-fg"
                    >
                      {link.icon ? <link.icon size={14} className="shrink-0 text-primary" /> : null}
                      <span>{link.label}</span>
                    </Link>
                  ))}
                </div>
              ))}

              <div className="border-t border-border pt-2">
                {user ? (
                  <>
                    {user.role === "admin" ? (
                      <Link
                        href="/admin"
                        className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-semibold text-primary hover:bg-accent"
                      >
                        <Shield size={14} />
                        Admin console
                      </Link>
                    ) : null}
                    <form action={signOut}>
                      <button
                        type="submit"
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold text-bad hover:bg-bad/10 transition-colors cursor-pointer"
                      >
                        <LogOut size={14} />
                        Sign out
                      </button>
                    </form>
                  </>
                ) : (
                  <div className="flex flex-col gap-2 pt-1">
                    <ButtonLink
                      href="/signup"
                      size="sm"
                      className="pulse-ring w-full justify-center"
                      data-testid="link-mobile-signup"
                    >
                      Start free
                    </ButtonLink>
                    <Link
                      href="/signin"
                      className="block text-center rounded-md px-2.5 py-1.5 text-xs font-medium text-muted-fg hover:text-fg hover:bg-accent transition-colors"
                    >
                      Sign in
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </MobileMenu>
        </div>
      </div>
    </header>
      <div className="h-14 w-full shrink-0 nav-spacer" aria-hidden="true" />
      {/* Client island: toggles data-nav-hidden on the header above so it can
          slide away while reading and return on the first upward scroll. */}
      <NavScrollHide />
    </>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-border/80 bg-card/85 backdrop-blur-md py-2.5 sm:py-3 footer-gradient-top relative z-10">
      <div className="mx-auto flex max-w-7xl flex-col gap-2.5 px-4 text-xs sm:text-sm text-muted-fg sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p className="flex items-center gap-2 font-medium">
          <Logo size={17} className="text-primary" />
          <span className="text-fg font-semibold">PyLabs</span>
          <span className="text-muted-fg/60">|</span>
          <span>Learn Python by writing it.</span>
        </p>

        {/* Version, Policy & Legal */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Link
            href="/docs"
            className="font-medium text-muted-fg hover:text-fg hover:underline transition-colors"
            data-testid="link-footer-docs"
          >
            Docs
          </Link>
          <span className="text-muted-fg/40">·</span>
          <Link
            href="/certificate/verify"
            className="font-medium text-muted-fg hover:text-fg hover:underline transition-colors"
            data-testid="link-footer-verify"
          >
            Verify Certificate
          </Link>
          <span className="text-muted-fg/40">·</span>
          <Link
            href="/privacy"
            className="font-medium text-muted-fg hover:text-fg hover:underline transition-colors"
            data-testid="link-footer-privacy"
          >
            Privacy
          </Link>
          <span className="text-muted-fg/40">·</span>
          <Link
            href="/terms"
            className="font-medium text-muted-fg hover:text-fg hover:underline transition-colors"
            data-testid="link-footer-terms"
          >
            Terms
          </Link>
          <span className="text-muted-fg/40">·</span>
          <span className="font-semibold text-fg/80">{DISPLAY_VERSION}</span>
        </div>

        <p className="flex items-center gap-1.5 text-xs">
          Crafted with care by{" "}
          <a
            href="https://wa.me/+8801621737078"
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex items-center gap-1.5 font-medium transition-colors"
          >
            <svg
              viewBox="0 0 24 24"
              width="16"
              height="16"
              className="shrink-0 transition-transform group-hover:scale-110"
              aria-hidden="true"
            >
              {/* Official WhatsApp Green Chat Bubble */}
              <path
                fill="#25D366"
                d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91C2.13 13.66 2.59 15.36 3.45 16.86L2.05 22L7.3 20.62C8.75 21.41 10.38 21.83 12.04 21.83C17.5 21.83 21.95 17.38 21.95 11.92C21.95 9.27 20.92 6.78 19.05 4.91C17.18 3.04 14.69 2 12.04 2Z"
              />
              {/* Official White Phone Handset */}
              <path
                fill="#FFFFFF"
                d="M17.472 14.382c-.301-.15-1.78-.878-2.056-.979-.276-.1-.476-.15-.676.15-.2.301-.777.979-.953 1.18-.175.2-.351.226-.652.075-.301-.15-1.272-.469-2.423-1.496-.895-.799-1.5-1.786-1.675-2.087-.176-.301-.019-.464.132-.614.136-.135.301-.351.451-.527.151-.175.201-.301.302-.502.1-.2.05-.376-.025-.526-.075-.15-.677-1.633-.928-2.237-.245-.589-.494-.509-.677-.518-.175-.008-.376-.01-.577-.01-.201 0-.527.075-.803.376s-1.054 1.03-1.054 2.512c0 1.482 1.079 2.912 1.23 3.113.15.2 2.124 3.243 5.145 4.548.718.311 1.28.497 1.717.636.722.23 1.378.197 1.9.12.58-.088 1.78-.728 2.03-1.431.251-.703.251-1.305.176-1.431-.075-.126-.276-.201-.577-.351z"
              />
            </svg>
            <span className="font-semibold text-primary group-hover:underline">
              Mahadi
            </span>
          </a>
        </p>
      </div>
    </footer>
  );
}
