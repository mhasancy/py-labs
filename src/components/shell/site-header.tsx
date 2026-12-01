/**
 * Site header (Trace). A server component: links, the signed-in state and the
 * theme button render on the server. Client islands mark the current section
 * with the pointer, run the More and profile menus and the mobile menu, and
 * hide the bar while reading (NavScrollHide). Destinations come from
 * nav-items.ts only. Below `lg` the menu is a full sheet under the bar, so a
 * phone gets large targets instead of a small floating list.
 */
import Link from "@/components/link";
import { LogOut, Menu, Search, X } from "lucide-react";
import { HomeLogoLink } from "@/components/home-logo-link";
import { NavScrollHide } from "@/components/nav-scroll-hide";
import { NavXpBadge } from "@/components/nav-xp-badge";
import { NotificationBell } from "@/components/notification-bell";
import { SearchTypewriter } from "@/components/search-typewriter";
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
import { MoreMenu, ProfileMenu } from "./menus";
import { NavGlide } from "./nav-glide";
import { NavGround } from "./nav-ground";
import { DrawerLink, NavLink } from "./nav-link";
import { ADMIN_NAV, DOCS_NAV, MORE_NAV, PRIMARY_NAV, PROFILE_EXTRA_NAV, PROFILE_NAV, type NavItem } from "./nav-items";

function DrawerSection({ title, items }: { title: string; items: readonly NavItem[] }) {
  return (
    <div className="border-t border-border pt-4">
      <p className="pb-1 text-sm text-muted-foreground">{title}</p>
      <div className="grid gap-x-block sm:grid-cols-2">
        {items.map((item) => (
          <DrawerLink key={item.href} item={item} />
        ))}
      </div>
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
        className="fixed top-0 left-0 right-0 z-50 w-full border-b border-border nav-glass nav-scroll-hide"
      >
        <div className="shell-container flex h-14 items-center gap-2 sm:gap-3">
          <HomeLogoLink />

          <NavGlide label="Primary navigation" className="relative ml-block hidden items-center gap-1 lg:flex">
            {PRIMARY_NAV.map((item) => (
              <NavLink key={item.href} item={item} />
            ))}
            <MoreMenu />
          </NavGlide>

          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <div className="hidden md:block lg:hidden xl:block">
              <SearchTypewriter />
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
                <ButtonLink href="/signin" variant="outline" size="sm" className="hidden sm:inline-flex">
                  Sign in
                </ButtonLink>
                <ButtonLink href="/signup" size="sm" data-testid="link-signup">
                  Create<span className="max-xl:hidden"> a free</span> ID
                </ButtonLink>
              </>
            )}

            <MobileMenu className="group lg:hidden">
              <summary
                className={cn(buttonClass({ variant: "ghost", size: "icon" }), "cursor-pointer list-none text-foreground")}
                data-slot="button"
                data-size="icon"
                aria-label="Open navigation menu"
                title="Navigation menu"
                data-testid="button-menu"
              >
                <Menu size={20} aria-hidden="true" className="group-open:hidden" />
                <X size={20} aria-hidden="true" className="hidden group-open:block" />
              </summary>
              <div
                className="fixed inset-x-0 top-14 z-50 hidden h-[calc(100dvh-3.5rem)] overflow-y-auto group-open:block overscroll-contain border-t border-border bg-background text-left"
                data-testid="menu-panel"
              >
                <div className="menu-sheet shell-container space-y-block pt-panel pb-section">
                  <form action="/search" role="search">
                    <label htmlFor="mobile-menu-search" className="sr-only">
                      Search the course
                    </label>
                    <div className="relative flex items-center">
                      <Search size={16} className="pointer-events-none absolute left-3 text-muted-foreground" aria-hidden="true" />
                      <input
                        id="mobile-menu-search"
                        name="q"
                        type="search"
                        autoComplete="off"
                        placeholder="Search lessons and methods"
                        className="h-12 w-full rounded-md border border-input bg-popover pl-affix pr-3 text-base text-foreground outline-none placeholder:text-muted-foreground"
                        data-testid="input-mobile-search"
                      />
                    </div>
                  </form>

                  <div>
                    {PRIMARY_NAV.map((item) => (
                      <DrawerLink key={item.href} item={item} size="lg" />
                    ))}
                  </div>
                  <DrawerSection title="Study aids" items={[...MORE_NAV, DOCS_NAV]} />
                  {user ? <DrawerSection title="Your work" items={[...PROFILE_NAV, ...PROFILE_EXTRA_NAV, ...(user.role === "admin" ? [ADMIN_NAV] : [])]} /> : null}

                  <div className="border-t border-border pt-4">
                    {user ? (
                      <form action={signOut}>
                        <button
                          type="submit"
                          className="flex min-h-11 cursor-pointer items-center gap-3 text-left text-base font-medium text-danger-text"
                        >
                          <LogOut size={16} aria-hidden="true" /> Sign out
                        </button>
                      </form>
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        <ButtonLink href="/signup" size="lg" data-testid="link-mobile-signup">
                          Create a free ID
                        </ButtonLink>
                        <ButtonLink href="/signin" variant="outline" size="lg">
                          Sign in
                        </ButtonLink>
                      </div>
                    )}
                  </div>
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
      <NavGround />
      {/* How far the page has been read: drawn by CSS on browse pages (flow.css). */}
      <div className="run-line" aria-hidden="true">
        <span />
      </div>
    </>
  );
}
