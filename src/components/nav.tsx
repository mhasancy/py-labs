/**
 * Site header. A server component: the links, the signed-in state and the theme
 * button all render on the server. Small client islands handle the mobile
 * drawer and the accessible hover/focus labels; account and theme mutations
 * still post directly to server actions.
 */
import Link from "next/link";
import {
  Menu,
  Moon,
  Sun,
  Search,
  LogOut,
  Shield,
  HardDrive,
  Code2,
  TerminalSquare,
  UserRound,
  LayoutDashboard,
  Zap,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Logo } from "./logo";
import { HomeLogoLink } from "./home-logo-link";
import { MobileMenu } from "./mobile-menu";
import { NavTooltip } from "./nav-tooltip";
import { Button, ButtonLink, buttonClass, inputClass } from "./ui";
import { signOut } from "@/app/actions/auth";
import { toggleTheme } from "@/app/actions/theme";
import { currentUser } from "@/lib/session";
import { getTheme } from "@/lib/theme";
import { progressSnapshot } from "@/lib/queries";
import { cn } from "@/lib/utils";

// The expanded learning links need the drawer until very wide screens so the
// header never wraps into a second row around tablet and laptop widths.
const PUBLIC_LINKS = [
  { href: "/course", label: "Course" },
  { href: "/practice", label: "Practice", icon: Code2 },
  { href: "/quizzes", label: "Quizzes" },
  { href: "/flashcards", label: "Flashcards" },
  { href: "/reference", label: "Reference" },
  { href: "/cheatsheets", label: "Cheat sheets" },
  { href: "/playground", label: "Playground" },
  { href: "/leaderboard", label: "Leaderboard" },
];

const DRAWER_PUBLIC_LINKS = PUBLIC_LINKS.filter(
  (link) => link.href !== "/practice" && link.href !== "/playground",
);

export async function Nav() {
  const [user, theme] = await Promise.all([currentUser(), getTheme()]);
  const [course, practice, quizzes, flashcards, ...resources] = PUBLIC_LINKS;
  const expandedLinks: { href: string; label: string; icon?: LucideIcon }[] = user
    ? [
        course,
        practice,
        quizzes,
        { href: "/review", label: "Review" },
        flashcards,
        { href: "/achievements", label: "Achievements" },
        { href: "/files", label: "Drive", icon: HardDrive },
        ...resources,
      ]
    : [
        ...PUBLIC_LINKS,
        { href: "/signin?next=/files", label: "Drive", icon: HardDrive },
      ];
  const drawerLinks: { href: string; label: string; icon?: LucideIcon }[] = user
    ? [
        course,
        quizzes,
        { href: "/review", label: "Review" },
        flashcards,
        { href: "/achievements", label: "Achievements" },
        ...DRAWER_PUBLIC_LINKS.filter(
          (link) => !["/course", "/quizzes", "/flashcards"].includes(link.href),
        ),
      ]
    : DRAWER_PUBLIC_LINKS;

  const themeButton = (
    <form action={toggleTheme}>
      <NavTooltip
        label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
      >
        <Button
          variant="ghost"
          size="icon"
          type="submit"
          aria-label={
            theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
          }
          data-testid="button-theme"
        >
          {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
        </Button>
      </NavTooltip>
    </form>
  );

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
              <span className="hidden items-center gap-1 rounded-full border border-primary/25 bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary sm:flex">
                <Zap size={11} className="fill-primary text-primary" />
                {(await progressSnapshot(user.id)).xp.toLocaleString()} XP
              </span>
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
              className="card absolute right-0 mt-2 max-h-[calc(100dvh-4.5rem)] w-60 space-y-1 overflow-y-auto overscroll-contain p-2"
              data-testid="menu-panel"
            >
              {drawerLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-muted-fg hover:bg-accent hover:text-fg"
                >
                  {link.icon ? <link.icon size={15} /> : null}
                  {link.label}
                </Link>
              ))}
              <div className="border-t border-border pt-1">
                {user ? (
                  <>
                    {user.role === "admin" ? (
                      <Link
                        href="/admin"
                        className="block rounded-lg px-3 py-2 text-sm font-medium hover:bg-accent"
                      >
                        Admin console
                      </Link>
                    ) : null}
                    <form action={signOut}>
                      <button
                        type="submit"
                        className="w-full rounded-lg px-3 py-2 text-left text-sm font-medium text-bad hover:bg-accent"
                      >
                        Sign out
                      </button>
                    </form>
                  </>
                ) : (
                  <Link
                    href="/signin"
                    className="block rounded-lg px-3 py-2 text-sm font-medium hover:bg-accent"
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
    <footer className="border-t border-border/80 bg-card/85 backdrop-blur-md py-8 footer-gradient-top relative z-10">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 text-sm text-muted-fg sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p className="flex items-center gap-2 font-medium">
          <Logo size={18} className="text-primary" />
          <span className="text-fg font-semibold">PyLabs</span> | Learn Python by writing it.
        </p>
        <div className="flex flex-wrap items-center gap-4">
          <p className="flex items-center gap-1.5 text-xs sm:text-sm">
            Crafted with care by{" "}
            <a
              href="https://wa.me/+8801621737078"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-emerald-400 hover:text-emerald-300 hover:underline transition-colors"
            >
              <svg
                viewBox="0 0 24 24"
                width="16"
                height="16"
                fill="currentColor"
                className="shrink-0 text-emerald-400"
                aria-hidden="true"
              >
                <path d="M17.472 14.382c-.301-.15-1.78-.878-2.056-.979-.276-.1-.476-.15-.676.15-.2.301-.777.979-.953 1.18-.175.2-.351.226-.652.075-.301-.15-1.272-.469-2.423-1.496-.895-.799-1.5-1.786-1.675-2.087-.176-.301-.019-.464.132-.614.136-.135.301-.351.451-.527.151-.175.201-.301.302-.502.1-.2.05-.376-.025-.526-.075-.15-.677-1.633-.928-2.237-.245-.589-.494-.509-.677-.518-.175-.008-.376-.01-.577-.01-.201 0-.527.075-.803.376s-1.054 1.03-1.054 2.512c0 1.482 1.079 2.912 1.23 3.113.15.2 2.124 3.243 5.145 4.548.718.311 1.28.497 1.717.636.722.23 1.378.197 1.9.12.58-.088 1.78-.728 2.03-1.431.251-.703.251-1.305.176-1.431-.075-.126-.276-.201-.577-.351z" />
                <path d="M12 2C6.477 2 2 6.477 2 12c0 1.89.525 3.66 1.438 5.168L2.05 21.95a.8.8 0 0 0 .999.999l4.782-1.388A9.957 9.957 0 0 0 12 22c5.523 0 10-4.477 10-10S17.523 2 12 2zm0 18.2a8.163 8.163 0 0 1-4.34-1.242.8.8 0 0 0-.582-.09l-3.328.965.965-3.328a.8.8 0 0 0-.09-.582A8.163 8.163 0 0 1 3.8 12C3.8 7.471 7.471 3.8 12 3.8s8.2 3.671 8.2 8.2-3.671 8.2-8.2 8.2z" />
              </svg>
              Mahadi
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
