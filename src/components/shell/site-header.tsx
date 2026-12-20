/**
 * Site header (Trace). A server component: links, the signed-in state and the
 * theme button render on the server. Client islands mark the current section
 * with the pointer, run the Practice and reference and profile menus and the mobile menu, and
 * hide the bar while reading (NavScrollHide). Destinations come from
 * nav-items.ts only. Below `lg` the menu is a full sheet under the bar, so a
 * phone gets large targets instead of a small floating list.
 */
import Link from "@/components/link";
import { LayoutDashboard, LogOut, Menu, Search, X } from "lucide-react";
import { HomeLogoLink } from "@/components/home-logo-link";
import { NavScrollHide } from "@/components/nav-scroll-hide";
import { NavXpBadge } from "@/components/nav-xp-badge";
import { FontSizeControl } from "@/components/font-size-control";
import { ReviewDueLink } from "@/components/review-due-link";
import { SearchTypewriter } from "@/components/search-typewriter";
import { ThemeToggle } from "@/components/theme-toggle";
import { ButtonLink, buttonClass } from "@/components/ui";
import { signOut } from "@/app/actions/sign-out";
import { xpForUser } from "@/db/queries/analytics";
import { countDueReviews } from "@/lib/assessment";
import { isPlaceholderEmail } from "@/lib/recovery";
import { currentUser } from "@/lib/session";
import { getTheme } from "@/lib/theme";
import { WHATS_NEW } from "@/lib/guide/whats-new";
import { guideLimits } from "@/lib/guide/limits";
import { cn } from "@/lib/utils";
import { ContinueLink } from "./continue-link";
import { MobileMenu } from "./mobile-menu";
import { MoreMenu, ProfileMenu } from "./menus";
import { NavGlide } from "./nav-glide";
import { NavGround } from "./nav-ground";
import { QuickLinks } from "./quick-links";
import { DrawerLink, NavLink } from "./nav-link";
import { ADMIN_NAV, EXPLORE_LABEL, GUIDE_NAV, MORE_NAV, PRIMARY_NAV, PROFILE_EXTRA_NAV, PROFILE_NAV, type NavItem } from "./nav-items";

function DrawerSection({ title, items }: { title: string; items: readonly NavItem[] }) {
  return (
    <div className="border-t border-border pt-4">
      <p className="pb-1 text-sm text-muted-foreground">{title}</p>
      <div className="grid gap-x-6 sm:grid-cols-2">
        {items.map((item) => (
          <DrawerLink key={item.href} item={item} />
        ))}
      </div>
    </div>
  );
}

export async function SiteHeader() {
  const [user, theme] = await Promise.all([currentUser(), getTheme()]);
  let xp = 0;
  let due = 0;
  if (user) {
    // Two indexed reads; either may fail without taking the header down.
    const [xpRead, dueRead] = await Promise.allSettled([xpForUser(user.id), countDueReviews(user.id)]);
    if (xpRead.status === "fulfilled") xp = xpRead.value;
    if (dueRead.status === "fulfilled") due = dueRead.value;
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
        data-signed-in={user ? "" : undefined}
        tabIndex={-1}
        aria-label="Site navigation"
        className="fixed top-0 left-0 right-0 z-(--layer-overlay) w-full border-b border-border nav-glass nav-scroll-hide"
      >
        <div className="shell-container flex h-14 items-center gap-2 sm:gap-3">
          <HomeLogoLink />

          <NavGlide label="Primary navigation" className="relative ml-5 hidden items-center gap-1 lg:flex">
            {PRIMARY_NAV.map((item) => (
              <NavLink key={item.href} item={item} />
            ))}
            <MoreMenu latestUpdate={WHATS_NEW[0]?.date} />
          </NavGlide>

          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <div className="hidden md:block lg:hidden xl:block">
              <SearchTypewriter limits={guideLimits()} />
            </div>
            <Link
              href="/search"
              aria-label="Search the course"
              className={cn(buttonClass({ variant: "ghost", size: "icon" }), "hidden lg:inline-flex xl:hidden")}
            >
              <Search size={17} aria-hidden="true" />
            </Link>

            <ContinueLink />
            <ThemeToggle initialTheme={theme} />

            {user ? (
              <>
                <ReviewDueLink key={due} initialCount={due} />
                <NavXpBadge key={xp} initialXp={xp} />
                {/* The dashboard was only inside the profile menu; this puts it in plain sight (redesign plan, part 3). */}
                <Link
                  href="/dashboard"
                  title="Dashboard"
                  className={cn(buttonClass({ variant: "ghost", size: "sm" }), "hidden gap-1.5 lg:inline-flex")}
                  data-testid="link-header-dashboard"
                >
                  <LayoutDashboard size={16} aria-hidden="true" />
                  <span className="max-2xl:sr-only">Dashboard</span>
                </Link>
                <ProfileMenu user={{ name: user.name, role: user.role, handle }} />
              </>
            ) : (
              // Hidden while a signed-in learner's shell page fetches the signed-in header (html[data-shell], globals.css).
              <span data-guest-auth="" className="contents">
                <ButtonLink href="/signin" variant="outline" size="sm" className="hidden sm:inline-flex">
                  Sign in
                </ButtonLink>
                <ButtonLink href="/signup" size="sm" data-testid="link-signup">
                  Create<span className="max-xl:hidden"> a free</span> ID
                </ButtonLink>
              </span>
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
                className="fixed inset-x-0 top-14 z-(--layer-overlay) hidden h-[calc(100dvh-3.5rem)] overflow-y-auto group-open:block overscroll-contain border-t border-border bg-background text-left"
                data-testid="menu-panel"
              >
                <div className="menu-sheet shell-container space-y-5 pt-5 pb-10">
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
                        className="h-12 w-full rounded-md border border-input bg-popover pl-10 pr-3 text-base text-foreground outline-none placeholder:text-muted-foreground"
                        data-testid="input-mobile-search"
                      />
                    </div>
                  </form>

                  <div>
                    {PRIMARY_NAV.map((item) => (
                      <DrawerLink key={item.href} item={item} size="lg" />
                    ))}
                  </div>
                  <DrawerSection title={EXPLORE_LABEL} items={[...MORE_NAV, GUIDE_NAV]} />
                  {user ? <DrawerSection title="Your work" items={[...PROFILE_NAV, ...PROFILE_EXTRA_NAV, ...(user.role === "admin" ? [ADMIN_NAV] : [])]} /> : null}
                  {/* Below xl the dock is a row after the footer; text size is also here, one tap from the menu (gate G5). */}
                  <div className="flex items-center justify-between gap-3 border-t border-border pt-4" data-testid="menu-text-size">
                    <p className="text-sm text-muted-foreground">Text size</p>
                    <FontSizeControl variant="floating" />
                  </div>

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
      <QuickLinks />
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
