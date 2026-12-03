/**
 * Site header (R3 shell, Run it). A server component: links, the signed-in
 * state and the theme button render on the server. Client islands mark the
 * current section, run the More and profile menus and the mobile menu, and
 * hide the bar while reading (NavScrollHide). Destinations come from
 * nav-items.ts only.
 */
import Link from "next/link";
import { LogOut, Menu, Search } from "lucide-react";
import { HomeLogoLink } from "@/components/home-logo-link";
import { NavScrollHide } from "@/components/nav-scroll-hide";
import { NavXpBadge } from "@/components/nav-xp-badge";
import { NotificationBell } from "@/components/notification-bell";
import { ThemeToggle } from "@/components/theme-toggle";
import { ButtonLink, buttonClass } from "@/components/ui";
import { signOut } from "@/app/actions/sign-out";
import { getUserNotificationFeed, type NotificationItem } from "@/db/queries/notifications";
import { xpForUser } from "@/db/queries/analytics";
import { isPlaceholderEmail } from "@/lib/recovery";
import { currentUser } from "@/lib/session";
import { getTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { MobileMenu } from "./mobile-menu";
import { HeaderSearch } from "./header-search";
import { MoreMenu, ProfileMenu } from "./menus";
import { DrawerLink, NavLink } from "./nav-link";
import { ADMIN_NAV, DOCS_NAV, MORE_NAV, PRIMARY_NAV, PROFILE_EXTRA_NAV, PROFILE_NAV, type NavItem } from "./nav-items";

function DrawerSection({ title, items }: { title: string; items: readonly NavItem[] }) {
  return (
    <div className="space-y-0.5 border-t border-border-subtle pt-2 first:border-t-0 first:pt-0">
      <p className="px-2.5 pb-1 text-2xs font-semibold uppercase tracking-wider text-muted-foreground">{title}</p>
      {items.map((item) => (
        <DrawerLink key={item.href} item={item} />
      ))}
    </div>
  );
}

export async function SiteHeader() {
  const [user, theme] = await Promise.all([currentUser(), getTheme()]);
  let notifications: NotificationItem[] = [];
  let unreadCount = 0;
  let xp = 0;
  if (user) {
    try {
      const [feed, total] = await Promise.all([getUserNotificationFeed(user.id, 20), xpForUser(user.id)]);
      notifications = feed.notifications;
      unreadCount = feed.unreadCount;
      xp = total;
    } catch {
      // The header still renders; the bell and badge start empty.
    }
  }
  const handle = user
    ? isPlaceholderEmail(user.email)
      ? user.username
        ? `@${user.username}`
        : "Learner ID"
      : user.email
    : "";

  return (
    <>
      <header
        id="navigation"
        tabIndex={-1}
        aria-label="Site navigation"
        className="fixed top-0 left-0 right-0 z-50 w-full border-b border-border bg-background nav-scroll-hide"
      >
        <div className="shell-container flex h-14 items-center gap-2 sm:gap-3">
          <HomeLogoLink />

          <nav aria-label="Primary navigation" className="ml-3 hidden items-center gap-0.5 lg:flex">
            {PRIMARY_NAV.map((item) => (
              <NavLink key={item.href} item={item} />
            ))}
            <MoreMenu />
          </nav>

          <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
            <div className="hidden md:block lg:hidden xl:block">
              <HeaderSearch />
            </div>
            <Link
              href="/search"
              aria-label="Search the course"
              className={cn(buttonClass({ variant: "ghost", size: "icon" }), "hidden lg:inline-flex xl:hidden")}
            >
              <Search size={17} aria-hidden="true" />
            </Link>

            <ThemeToggle initialTheme={theme} />

            {user ? (
              <>
                <NavXpBadge key={xp} initialXp={xp} />
                <NotificationBell initialNotifications={notifications} initialUnreadCount={unreadCount} />
                <ProfileMenu user={{ name: user.name, role: user.role, handle }} />
              </>
            ) : (
              <>
                <ButtonLink href="/signin" variant="ghost" size="sm" className="hidden text-muted-foreground hover:text-foreground sm:inline-flex">
                  Sign in
                </ButtonLink>
                <ButtonLink href="/signup" size="sm" className="press min-h-10 rounded-full px-4" data-testid="link-signup">
                  Start free
                </ButtonLink>
              </>
            )}

            <MobileMenu className="relative lg:hidden">
              <summary
                className={cn(
                  buttonClass({ variant: "ghost", size: "icon" }),
                  "flex size-11 cursor-pointer list-none items-center justify-center rounded-full border border-border hover:bg-muted",
                )}
                aria-label="Navigation menu"
                title="Navigation menu"
                data-testid="button-menu"
              >
                <Menu size={18} aria-hidden="true" />
              </summary>
              <div
                className="fixed inset-x-0 top-(--nav-h) z-50 max-h-[calc(100dvh-var(--nav-h))] space-y-3 overflow-y-auto overscroll-contain border-b border-border bg-popover p-4 text-left shadow-card sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-80 sm:rounded-xl sm:border"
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
                      className="h-10 w-full rounded-lg border border-border bg-background pl-8 pr-3 text-base text-foreground outline-none placeholder:text-muted-foreground focus:border-primary md:text-sm"
                      data-testid="input-mobile-search"
                    />
                  </div>
                </form>

                <DrawerSection title="Learn" items={PRIMARY_NAV} />
                <DrawerSection title="More" items={[...MORE_NAV, DOCS_NAV]} />
                {user ? <DrawerSection title="You" items={[...PROFILE_NAV, ...PROFILE_EXTRA_NAV, ...(user.role === "admin" ? [ADMIN_NAV] : [])]} /> : null}

                <div className="border-t border-border pt-2">
                  {user ? (
                    <form action={signOut}>
                      <button
                        type="submit"
                        className="flex min-h-10 w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 text-left text-sm font-medium text-danger-text transition-colors duration-(--motion-quick) ease-crisp hover:bg-danger-subtle"
                      >
                        <LogOut size={15} aria-hidden="true" /> Sign out
                      </button>
                    </form>
                  ) : (
                    <div className="flex flex-col gap-2 pt-1">
                      <ButtonLink href="/signup" size="sm" className="press w-full justify-center rounded-full" data-testid="link-mobile-signup">
                        Start free
                      </ButtonLink>
                      <ButtonLink href="/signin" variant="ghost" size="sm" className="w-full justify-center">
                        Sign in
                      </ButtonLink>
                    </div>
                  )}
                </div>
              </div>
            </MobileMenu>
          </div>
        </div>
      </header>
      <div className="h-14 w-full shrink-0 nav-spacer" aria-hidden="true" />
      {/* Client island: flips data-nav-hidden on the header above so it can
          slide away while reading and return on the first upward scroll. */}
      <NavScrollHide />
    </>
  );
}
