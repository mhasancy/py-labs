/**
 * Site shell (R3, Run it): header and footer. Server components: links, the
 * signed-in state, the theme and the motion preference render on the server.
 * Small client islands handle the active link, menus, the mobile drawer, the
 * scroll-away header and the "Pause motion" control.
 *
 * Destinations come from ./shell/nav-items (P4): Courses, Lab, Quiz,
 * Leaderboard and Playground at the top, a "More" menu, a profile menu.
 */
import Link from "next/link";
import { LogOut, Menu, Search, Shield } from "lucide-react";
import { Logo } from "./logo";
import { HomeLogoLink } from "./home-logo-link";
import { MobileMenu } from "./mobile-menu";
import { NavScrollHide } from "./nav-scroll-hide";
import { NavDropdown } from "./nav-dropdown";
import { NavXpBadge } from "./nav-xp-badge";
import { UserNavDropdown } from "./user-nav-dropdown";
import { ThemeToggle } from "./theme-toggle";
import { SearchTypewriter } from "./search-typewriter";
import { NotificationBell } from "./notification-bell";
import { ButtonLink, buttonClass } from "./ui";
import { Magnetic } from "./motion/magnetic";
import { NavLink } from "./shell/nav-link";
import { MotionToggle } from "./shell/motion-toggle";
import { MORE_NAV, PRIMARY_NAV, PROFILE_NAV, navTarget, visibleItems, type NavItem } from "./shell/nav-items";
import { signOut } from "@/app/actions/sign-out";
import { currentUser } from "@/lib/session";
import { getTheme } from "@/lib/theme";
import { isPlaceholderEmail } from "@/lib/recovery";
import { getUserNotificationFeed } from "@/db/queries/notifications";
import type { NotificationItem } from "@/db/queries/notifications";
import { xpForUser } from "@/db/queries/analytics";
import { DISPLAY_VERSION } from "@/lib/version";
import { cn } from "@/lib/utils";

const slug = (item: NavItem) => item.href.slice(1).replaceAll("/", "-");

export async function Nav() {
  const [user, theme] = await Promise.all([currentUser(), getTheme()]);
  let unreadCount = 0;
  let notifications: NotificationItem[] = [];
  let xp = 0;
  if (user) {
    try {
      const [feed, total] = await Promise.all([getUserNotificationFeed(user.id, 20), xpForUser(user.id)]);
      notifications = feed.notifications;
      unreadCount = feed.unreadCount;
      xp = total;
    } catch {
      // The header still renders without the bell count or XP.
    }
  }
  const signedIn = Boolean(user);
  const more = visibleItems(MORE_NAV, signedIn);
  const drawer: { title: string; items: NavItem[] }[] = [
    { title: "Learn", items: PRIMARY_NAV },
    { title: "More", items: more },
    ...(signedIn ? [{ title: "You", items: PROFILE_NAV }] : []),
  ];

  return (
    <>
      <header
        id="navigation"
        tabIndex={-1}
        aria-label="Site navigation"
        className="nav-glass nav-scroll-hide fixed inset-x-0 top-0 z-50 border-b border-border"
      >
        <div className="wrap flex h-16 items-center gap-3 lg:gap-8">
          <HomeLogoLink />

          <nav aria-label="Primary navigation" className="hidden items-center gap-6 lg:flex">
            {PRIMARY_NAV.map((item) => (
              <NavLink key={item.href} item={navTarget(item)} testId={`link-nav-${slug(item)}`} />
            ))}
            <NavDropdown label="More" items={more.map((item) => ({ href: item.href, label: item.label, iconName: item.iconName }))} />
          </nav>

          <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
            <SearchTypewriter />
            <ThemeToggle initialTheme={theme} />
            {user ? (
              <>
                <NavXpBadge key={xp} initialXp={xp} />
                <NotificationBell initialNotifications={notifications} initialUnreadCount={unreadCount} />
                <UserNavDropdown user={user} displayEmail={isPlaceholderEmail(user.email) ? null : user.email} />
              </>
            ) : (
              <>
                <ButtonLink href="/signin" variant="ghost" size="sm" className="hidden text-muted-foreground hover:text-foreground sm:inline-flex">
                  Sign in
                </ButtonLink>
                <Magnetic>
                  <ButtonLink href="/signup" size="sm" className="press rounded-full px-4" data-testid="link-signup">
                    Start free
                  </ButtonLink>
                </Magnetic>
              </>
            )}

            <MobileMenu className="relative lg:hidden">
              <summary
                className={cn(buttonClass({ variant: "ghost", size: "icon" }), "flex size-10 cursor-pointer list-none items-center justify-center rounded-lg border border-border")}
                aria-label="Open navigation menu"
                data-testid="button-menu"
              >
                <Menu size={18} aria-hidden="true" />
              </summary>
              <div
                className="absolute right-0 z-50 mt-2 max-h-[calc(100dvh-5rem)] w-72 space-y-3 overflow-y-auto overscroll-contain rounded-xl border border-border bg-popover p-3 shadow-card sm:w-80"
                data-testid="menu-panel"
              >
                <form action="/search" role="search">
                  <label htmlFor="mobile-menu-search" className="sr-only">
                    Search the course
                  </label>
                  <div className="relative flex items-center">
                    <Search size={14} className="pointer-events-none absolute left-2.5 text-muted-foreground" aria-hidden="true" />
                    <input
                      id="mobile-menu-search"
                      name="q"
                      type="search"
                      autoComplete="off"
                      placeholder="Search the course"
                      className="h-11 w-full rounded-lg border border-border bg-background pl-8 pr-3 text-base text-foreground outline-none placeholder:text-muted-foreground focus:border-primary"
                      data-testid="input-mobile-search"
                    />
                  </div>
                </form>
                {drawer.map((section, index) => (
                  <div key={section.title} className={cn("space-y-0.5", index > 0 && "border-t border-border-subtle pt-2")}>
                    <p className="px-2 pb-1 text-2xs font-semibold uppercase tracking-wider text-muted-foreground">{section.title}</p>
                    {section.items.map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        className="flex min-h-11 items-center gap-2.5 rounded-lg px-2.5 text-sm text-foreground hover:bg-muted"
                      >
                        <item.icon size={16} className="shrink-0 text-primary-text" aria-hidden="true" />
                        {item.label}
                      </Link>
                    ))}
                  </div>
                ))}
                <div className="border-t border-border pt-2">
                  {user ? (
                    <>
                      {user.role === "admin" ? (
                        <Link href="/admin" className="flex min-h-11 items-center gap-2.5 rounded-lg px-2.5 text-sm font-medium text-primary-text hover:bg-muted">
                          <Shield size={16} aria-hidden="true" /> Admin console
                        </Link>
                      ) : null}
                      <form action={signOut}>
                        <button type="submit" className="flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 text-left text-sm font-medium text-danger-text hover:bg-danger-subtle">
                          <LogOut size={16} aria-hidden="true" /> Sign out
                        </button>
                      </form>
                    </>
                  ) : (
                    <div className="flex flex-col gap-2 pt-1">
                      <ButtonLink href="/signup" size="sm" className="press w-full justify-center rounded-full" data-testid="link-mobile-signup">
                        Start free
                      </ButtonLink>
                      <Link href="/signin" className="flex min-h-11 items-center justify-center rounded-lg text-sm text-muted-foreground hover:bg-muted hover:text-foreground">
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
      <div className="nav-spacer h-16 w-full shrink-0" aria-hidden="true" />
      {/* Client island: hides the header while reading down, shows it on the first scroll up. */}
      <NavScrollHide />
    </>
  );
}

const FOOTER_LINKS = [
  { href: "/courses", label: "Courses" },
  { href: "/lab", label: "Lab" },
  { href: "/quizzes", label: "Quizzes" },
  { href: "/playground", label: "Playground" },
  { href: "/docs", label: "Docs", testId: "link-footer-docs" },
  { href: "/certificate/verify", label: "Verify a certificate", testId: "link-footer-verify" },
  { href: "/privacy", label: "Privacy", testId: "link-footer-privacy" },
  { href: "/terms", label: "Terms", testId: "link-footer-terms" },
];

export function Footer({ motionPaused }: { motionPaused: boolean }) {
  return (
    <footer className="relative z-10 border-t border-border py-10">
      <div className="wrap grid gap-6 md:grid-cols-[minmax(0,1fr)_auto] md:gap-x-12">
        <div className="space-y-2">
          <p className="flex items-center gap-2 font-semibold text-foreground">
            <Logo size={20} className="text-primary-text" /> PyLabs
          </p>
          <p className="max-w-sm text-sm text-muted-foreground">Python courses with Labs and quizzes that run in your browser.</p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-1">
          {FOOTER_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              data-testid={link.testId}
              className="inline-flex min-h-11 items-center text-sm text-muted-foreground hover:text-foreground"
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground md:col-span-2">
          <span>
            PyLabs <span className="font-medium text-foreground">{DISPLAY_VERSION}</span>
          </span>
          <MotionToggle initialPaused={motionPaused} />
          <span className="inline-flex items-center gap-1.5">
            Crafted with care by
            <a
              href="https://wa.me/+8801621737078"
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex min-h-11 items-center gap-1.5 font-medium"
            >
              <svg viewBox="0 0 24 24" width="16" height="16" className="shrink-0" aria-hidden="true">
                {/* Official WhatsApp mark (allowlisted literal colours). */}
                <path
                  fill="#25D366"
                  d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91C2.13 13.66 2.59 15.36 3.45 16.86L2.05 22L7.3 20.62C8.75 21.41 10.38 21.83 12.04 21.83C17.5 21.83 21.95 17.38 21.95 11.92C21.95 9.27 20.92 6.78 19.05 4.91C17.18 3.04 14.69 2 12.04 2Z"
                />
                <path
                  fill="#FFFFFF"
                  d="M17.472 14.382c-.301-.15-1.78-.878-2.056-.979-.276-.1-.476-.15-.676.15-.2.301-.777.979-.953 1.18-.175.2-.351.226-.652.075-.301-.15-1.272-.469-2.423-1.496-.895-.799-1.5-1.786-1.675-2.087-.176-.301-.019-.464.132-.614.136-.135.301-.351.451-.527.151-.175.201-.301.302-.502.1-.2.05-.376-.025-.526-.075-.15-.677-1.633-.928-2.237-.245-.589-.494-.509-.677-.518-.175-.008-.376-.01-.577-.01-.201 0-.527.075-.803.376s-1.054 1.03-1.054 2.512c0 1.482 1.079 2.912 1.23 3.113.15.2 2.124 3.243 5.145 4.548.718.311 1.28.497 1.717.636.722.23 1.378.197 1.9.12.58-.088 1.78-.728 2.03-1.431.251-.703.251-1.305.176-1.431-.075-.126-.276-.201-.577-.351z"
                />
              </svg>
              <span className="text-primary-text group-hover:underline">Mahadi</span>
            </a>
          </span>
        </div>
      </div>
    </footer>
  );
}
