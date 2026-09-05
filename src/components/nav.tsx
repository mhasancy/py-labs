/**
 * Site header. A server component: the links, the signed-in state and the theme
 * button all render on the server. Small client islands handle the mobile
 * drawer and the accessible hover/focus labels; account and theme mutations
 * still post directly to server actions.
 */
import Link from "next/link";
import {
  Menu,
  Search,
  LogOut,
  Shield,
  HardDrive,
  Code2,
  TerminalSquare,
  UserRound,
  LayoutDashboard,
  Zap,
  BookOpen,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Logo } from "./logo";
import { HomeLogoLink } from "./home-logo-link";
import { MobileMenu } from "./mobile-menu";
import { NavTooltip } from "./nav-tooltip";
import { ThemeToggle } from "./theme-toggle";
import { Button, ButtonLink, buttonClass, inputClass } from "./ui";
import { signOut } from "@/app/actions/auth";
import { currentUser } from "@/lib/session";
import { getTheme } from "@/lib/theme";
import {
  progressSnapshot,
  getUnreadNotificationCount,
  getUserNotifications,
  ensureVersionNotification,
} from "@/lib/queries";
import type { NotificationItem } from "@/lib/queries";
import { APP_VERSION, getLatestRelease } from "@/lib/version";
import { NotificationBell } from "./notification-bell";
import { cn } from "@/lib/utils";

// Navigation links definition
type NavLinkItem = { href: string; label: string; icon?: LucideIcon };

const LINK_COURSE: NavLinkItem = { href: "/course", label: "Course" };
const LINK_PRACTICE: NavLinkItem = { href: "/practice", label: "Practice", icon: Code2 };
const LINK_DOCS: NavLinkItem = { href: "/docs", label: "Docs", icon: BookOpen };
const LINK_QUIZZES: NavLinkItem = { href: "/quizzes", label: "Quizzes" };
const LINK_REVIEW: NavLinkItem = { href: "/review", label: "Review" };
const LINK_FLASHCARDS: NavLinkItem = { href: "/flashcards", label: "Flashcards" };
const LINK_ACHIEVEMENTS: NavLinkItem = { href: "/achievements", label: "Achievements" };
const LINK_REFERENCE: NavLinkItem = { href: "/reference", label: "Reference" };
const LINK_CHEATSHEETS: NavLinkItem = { href: "/cheatsheets", label: "Cheat sheets" };
const LINK_PLAYGROUND: NavLinkItem = { href: "/playground", label: "Playground", icon: TerminalSquare };
const LINK_LEADERBOARD: NavLinkItem = { href: "/leaderboard", label: "Leaderboard" };

// Public links for guests (Docs in top nav and drawer)
const PUBLIC_EXPANDED_LINKS: NavLinkItem[] = [
  LINK_COURSE,
  LINK_PRACTICE,
  LINK_DOCS,
  LINK_QUIZZES,
  LINK_FLASHCARDS,
  LINK_REFERENCE,
  LINK_CHEATSHEETS,
  LINK_PLAYGROUND,
  LINK_LEADERBOARD,
  { href: "/signin?next=/files", label: "Drive", icon: HardDrive },
];


// Signed-in links: Docs is omitted from top nav, and appears only in menu & footer
const USER_EXPANDED_LINKS: NavLinkItem[] = [
  LINK_COURSE,
  LINK_PRACTICE,
  LINK_QUIZZES,
  LINK_REVIEW,
  LINK_FLASHCARDS,
  LINK_ACHIEVEMENTS,
  { href: "/files", label: "Drive", icon: HardDrive },
  LINK_REFERENCE,
  LINK_CHEATSHEETS,
  LINK_PLAYGROUND,
  LINK_LEADERBOARD,
];

type DrawerSection = {
  title: string;
  links: NavLinkItem[];
};

function getDrawerSections(isLoggedIn: boolean): DrawerSection[] {
  return [
    {
      title: "Learning",
      links: [LINK_COURSE, LINK_PRACTICE, LINK_PLAYGROUND],
    },
    {
      title: "Practice & Quiz",
      links: isLoggedIn
        ? [LINK_QUIZZES, LINK_REVIEW, LINK_FLASHCARDS]
        : [LINK_QUIZZES, LINK_FLASHCARDS],
    },
    {
      title: "Reference & Docs",
      links: [LINK_REFERENCE, LINK_CHEATSHEETS, LINK_DOCS],
    },
    {
      title: "Progress & Storage",
      links: isLoggedIn
        ? [
            LINK_LEADERBOARD,
            LINK_ACHIEVEMENTS,
            { href: "/files", label: "Drive", icon: HardDrive },
          ]
        : [
            LINK_LEADERBOARD,
            { href: "/signin?next=/files", label: "Drive", icon: HardDrive },
          ],
    },
  ];
}

export async function Nav() {
  const [user, theme] = await Promise.all([currentUser(), getTheme()]);
  let unreadCount = 0;
  let userNotifications: NotificationItem[] = [];
  if (user) {
    try {
      await ensureVersionNotification(getLatestRelease());
      [unreadCount, userNotifications] = await Promise.all([
        getUnreadNotificationCount(user.id),
        getUserNotifications(user.id, 20),
      ]);
    } catch {
      // Graceful fallback
    }
  }

  const expandedLinks = user ? USER_EXPANDED_LINKS : PUBLIC_EXPANDED_LINKS;
  const drawerSections = getDrawerSections(Boolean(user));

  const themeButton = <ThemeToggle initialTheme={theme} />;

  return (
    <header className="sticky top-0 z-40 border-b border-border nav-glass nav-gradient-line">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-4 sm:px-6">
        <HomeLogoLink />

        <nav
          className="ml-2 hidden items-center gap-0.5 2xl:flex"
          aria-label="Primary navigation"
        >
          {expandedLinks.map((link) => (
            <NavTooltip key={link.href} label={link.label}>
              <Link
                href={link.href}
                className="nav-link-glow inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-muted-fg transition-colors hover:bg-accent hover:text-fg"
              >
                {link.icon ? <link.icon size={15} /> : null}
                {link.label}
              </Link>
            </NavTooltip>
          ))}
        </nav>

        <form action="/search" className="ml-auto hidden md:block">
          <div className="relative">
            <Search
              size={15}
              className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-muted-fg"
            />
            <input
              name="q"
              type="search"
              placeholder="Search lessons, methods…"
              aria-label="Search the course"
              className={cn(inputClass, "h-9 w-56 pl-8")}
              data-testid="input-search"
            />
          </div>
        </form>

        <div className="ml-auto flex items-center gap-1.5 md:ml-0">
          <NavTooltip label="Practice">
            <ButtonLink
              href="/practice"
              variant="outline"
              size="sm"
              aria-label="Practice"
              className="size-9 px-0 xl:w-auto xl:px-2.5 2xl:hidden"
              data-testid="link-practice"
            >
              <Code2 size={15} />
              <span className="hidden xl:inline">Practice</span>
            </ButtonLink>
          </NavTooltip>
          <NavTooltip label="Playground">
            <ButtonLink
              href="/playground"
              variant="outline"
              size="sm"
              aria-label="Playground"
              className="size-9 px-0 xl:w-auto xl:px-2.5 2xl:hidden"
              data-testid="link-playground"
            >
              <TerminalSquare size={15} />
              <span className="hidden xl:inline">Playground</span>
            </ButtonLink>
          </NavTooltip>
          <NavTooltip label="Drive">
            <ButtonLink
              href={user ? "/files" : "/signin?next=/files"}
              variant="outline"
              size="sm"
              aria-label="Drive"
              className="size-9 px-0 xl:w-auto xl:px-2.5 2xl:hidden"
              data-testid="link-drive"
            >
              <HardDrive size={15} />
              <span className="hidden xl:inline">Drive</span>
            </ButtonLink>
          </NavTooltip>
          {themeButton}

          {user ? (
            <>
              {user.role === "admin" ? (
                <NavTooltip label="Admin console">
                  <ButtonLink
                    href="/admin"
                    variant="ghost"
                    size="sm"
                    aria-label="Admin console"
                    className="hidden size-9 px-0 sm:inline-flex xl:w-auto xl:px-2.5"
                  >
                    <Shield size={15} />
                    <span className="hidden xl:inline">Admin</span>
                  </ButtonLink>
                </NavTooltip>
              ) : null}
              <NavTooltip label="Dashboard">
                <ButtonLink
                  href="/dashboard"
                  variant="outline"
                  size="sm"
                  aria-label={`Dashboard for ${user.name}`}
                  className="size-9 px-0 lg:w-auto lg:px-2.5"
                  data-testid="link-dashboard"
                >
                  <LayoutDashboard size={15} className="lg:hidden" />
                  <span className="hidden lg:inline">
                    {user.name.split(" ")[0]}
                  </span>
                </ButtonLink>
              </NavTooltip>
              <span className="hidden shrink-0 whitespace-nowrap items-center gap-1 rounded-full border border-primary/25 bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary sm:flex">
                <Zap size={11} className="fill-primary text-primary" />
                {(await progressSnapshot(user.id)).xp.toLocaleString()} XP
              </span>
              <NotificationBell
                initialNotifications={userNotifications}
                initialUnreadCount={unreadCount}
              />
              <NavTooltip label="Account and profile">
                <ButtonLink
                  href="/account"
                  variant="ghost"
                  size="icon"
                  aria-label="Account and profile"
                  data-testid="link-account"
                >
                  <UserRound size={16} />
                </ButtonLink>
              </NavTooltip>
              <form action={signOut} className="hidden sm:block">
                <NavTooltip label="Sign out">
                  <Button
                    variant="ghost"
                    size="icon"
                    type="submit"
                    aria-label="Sign out"
                    data-testid="button-logout"
                  >
                    <LogOut size={16} />
                  </Button>
                </NavTooltip>
              </form>
            </>
          ) : (
            <>
              <NavTooltip label="Sign in">
                <ButtonLink
                  href="/signin"
                  variant="ghost"
                  size="sm"
                  className="hidden sm:inline-flex"
                >
                  Sign in
                </ButtonLink>
              </NavTooltip>
              <NavTooltip label="Create a free learner ID">
                <ButtonLink href="/signup" size="sm" data-testid="link-signup">
                  Start free
                </ButtonLink>
              </NavTooltip>
            </>
          )}

          <MobileMenu className="relative 2xl:hidden">
            <summary
              className={cn(
                buttonClass({ variant: "ghost", size: "icon" }),
                "cursor-pointer list-none",
              )}
              aria-label="Open menu"
              title="Navigation menu"
              data-testid="button-menu"
            >
              <Menu size={18} />
            </summary>
            <div
              className="card absolute right-0 mt-2 max-h-[calc(100dvh-4.5rem)] w-64 space-y-3 overflow-y-auto overscroll-contain p-2.5 text-left shadow-2xl border border-border bg-card"
              data-testid="menu-panel"
            >
              {drawerSections.map((section, idx) => (
                <div key={section.title} className={cn("space-y-0.5", idx > 0 && "border-t border-border/60 pt-2")}>
                  <div className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-muted-fg/70">
                    {section.title}
                  </div>
                  {section.links.map((link) => (
                    <Link
                      key={link.href}
                      href={link.href}
                      className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted-fg transition-colors hover:bg-accent hover:text-fg"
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
                        className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-primary hover:bg-accent"
                      >
                        <Shield size={14} />
                        Admin console
                      </Link>
                    ) : null}
                    <form action={signOut}>
                      <button
                        type="submit"
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold text-bad hover:bg-accent"
                      >
                        <LogOut size={14} />
                        Sign out
                      </button>
                    </form>
                  </>
                ) : (
                  <Link
                    href="/signin"
                    className="block rounded-lg px-2.5 py-1.5 text-xs font-semibold text-primary hover:bg-accent"
                  >
                    Sign in
                  </Link>
                )}
              </div>
            </div>
          </MobileMenu>
        </div>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-border/80 bg-card/85 backdrop-blur-md py-3.5 sm:py-4 footer-gradient-top relative z-10">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 text-xs sm:text-sm text-muted-fg sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p className="flex items-center gap-2 font-medium">
          <Logo size={17} className="text-primary" />
          <span className="text-fg font-semibold">PyLabs</span>
          <span className="text-muted-fg/60">|</span>
          <span>Learn Python by writing it.</span>
        </p>

        {/* Version, Policy & Logs */}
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
          <Link
            href="/logs"
            className="font-medium text-primary hover:underline transition-colors"
            data-testid="link-footer-logs"
          >
            Logs
          </Link>
          <span className="text-muted-fg/40">·</span>
          <span className="font-semibold text-fg/80">{APP_VERSION}</span>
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
