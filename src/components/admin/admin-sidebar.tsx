"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "@/components/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  Flag,
  HardDrive,
  KeyRound,
  LayoutDashboard,
  Megaphone,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Users,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { NavTooltip } from "@/components/nav-tooltip";

export interface AdminSidebarProps {
  feedbackCount?: number;
  recoveryCount?: number;
  reportCount?: number;
  storagePercent?: number;
  storageBackend?: string;
  isEmergencyPaused?: boolean;
  /** The release shown in the footer (the site footer's `DISPLAY_VERSION`). */
  version?: string;
}

interface NavItem {
  href: string;
  label: string;
  icon: React.ElementType;
  badge?: string | number;
  badgeTone?: "primary" | "warn" | "bad" | "neutral" | "good";
  section?: string;
  exact?: boolean;
  testId?: string;
}

const emptySubscribe = () => () => {};

export function AdminSidebar({
  feedbackCount = 0,
  recoveryCount = 0,
  reportCount = 0,
  storagePercent = 0,
  storageBackend = "Local Disk",
  isEmergencyPaused = false,
  version,
}: AdminSidebarProps) {
  const pathname = usePathname();
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const [collapsed, setCollapsed] = useState<boolean>(false);
  const [mobileOpen, setMobileOpen] = useState<boolean>(false);
  const mobileTriggerRef = useRef<HTMLButtonElement>(null);
  const [prevPathname, setPrevPathname] = useState<string>(pathname);

  // Close mobile drawer on route change during render
  if (prevPathname !== pathname) {
    setPrevPathname(pathname);
    setMobileOpen(false);
  }

  // Restore collapse state from localStorage after mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem("pylabs_admin_sidebar_collapsed");
      if (saved !== null) {
        const isCollapsed = saved === "true";
        requestAnimationFrame(() => {
          setCollapsed(isCollapsed);
        });
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggleCollapse = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("pylabs_admin_sidebar_collapsed", String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const closeMobileMenu = () => {
    setMobileOpen(false);
    mobileTriggerRef.current?.focus();
  };

  // Handle ESC key for mobile drawer
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && mobileOpen) {
        setMobileOpen(false);
        mobileTriggerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileOpen]);

  // Lock body scroll while the mobile drawer is open so the page behind it
  // cannot scroll under the finger on touch devices.
  useEffect(() => {
    if (!mobileOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [mobileOpen]);

  // Sync shell collapsed/expanded class on mount and change
  useEffect(() => {
    const shell = document.querySelector(".admin-dashboard-shell");
    if (shell) {
      if (collapsed) {
        shell.classList.add("sidebar-collapsed");
        shell.classList.remove("sidebar-expanded");
      } else {
        shell.classList.add("sidebar-expanded");
        shell.classList.remove("sidebar-collapsed");
      }
    }
  }, [collapsed]);

  const navItems: NavItem[] = [
    {
      href: "/admin",
      label: "Overview",
      icon: LayoutDashboard,
      section: "Dashboard",
      exact: true,
    },
    {
      href: "/admin/learners",
      label: "Learners",
      icon: Users,
      section: "Dashboard",
    },
    {
      href: "/admin/activity",
      label: "Recent activity",
      icon: Activity,
      section: "Dashboard",
    },
    {
      href: "/admin/feedback",
      label: "Feedback",
      icon: MessageSquare,
      badge: feedbackCount > 0 ? feedbackCount : undefined,
      badgeTone: "bad",
      section: "Moderation",
    },
    {
      href: "/admin/notifications",
      label: "Notifications",
      icon: Megaphone,
      section: "Moderation",
    },
    {
      href: "/admin/recovery",
      label: "Recovery",
      icon: KeyRound,
      badge: recoveryCount > 0 ? recoveryCount : undefined,
      badgeTone: "bad",
      section: "Moderation",
    },
    {
      href: "/admin/reports",
      label: "File reports",
      icon: Flag,
      badge: reportCount > 0 ? reportCount : undefined,
      badgeTone: "bad",
      section: "Moderation",
    },
    {
      href: "/admin/files",
      label: "Files and quota",
      icon: HardDrive,
      badge: isEmergencyPaused
        ? "Paused"
        : storagePercent >= 80
          ? `${storagePercent.toFixed(0)}%`
          : undefined,
      badgeTone: isEmergencyPaused ? "bad" : "warn",
      section: "Platform",
      exact: true,
      testId: "link-admin-files",
    },
  ];

  const isItemActive = (item: NavItem) => {
    if (item.exact) {
      return pathname === item.href;
    }
    if (item.href === "/admin/learners") {
      return pathname.startsWith("/admin/learners") || pathname.startsWith("/admin/users");
    }
    return pathname.startsWith(item.href);
  };

  // Group items by section
  const sections = ["Dashboard", "Moderation", "Platform"];

  return (
    <>
      {/* Mobile Top Navigation Bar */}
      <div className="flex items-center justify-between gap-3 border-b border-border pb-3 lg:hidden">
        <div className="flex items-center gap-3">
          <button
            ref={mobileTriggerRef}
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open admin sidebar menu"
            aria-expanded={mobileOpen}
            aria-controls="mobile-admin-navigation"
            className="press flex size-11 items-center justify-center rounded-md border border-border text-foreground hover:bg-muted"
          >
            <Menu aria-hidden="true" className="size-5" />
          </button>
          <span className="text-base font-semibold">Admin</span>
        </div>

        <Link
          href="/dashboard"
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          <span>Back to the site</span>
        </Link>
      </div>

      {/* Mobile Slide-over Drawer Overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-(--layer-overlay) bg-scrim/60 lg:hidden"
          onClick={closeMobileMenu}
          aria-hidden="true"
        />
      )}

      {/* Mobile Slide-over Drawer Panel */}
      <aside
        id="mobile-admin-navigation"
        className={cn(
          "fixed inset-y-0 left-0 z-(--layer-overlay) flex w-72 max-w-[85vw] flex-col border-r border-border bg-popover p-4 transition-transform duration-(--motion-base) ease-settle lg:hidden",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
        )}
        aria-label="Mobile admin navigation"
        aria-hidden={!mobileOpen}
        inert={!mobileOpen}
      >
        <div className="flex items-center justify-between pb-3">
          <span className="pl-3 text-item">Admin</span>
          <button
            type="button"
            onClick={closeMobileMenu}
            aria-label="Close admin menu"
            className="press flex size-11 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </div>

        <nav className="min-h-0 flex-1 space-y-block overflow-y-auto overscroll-contain" aria-label="Mobile admin links">
          {sections.map((section) => (
            <SidebarGroup key={section} label={section}>
              {navItems
                .filter((item) => item.section === section)
                .map((item) => (
                  <SidebarLink key={item.href} item={item} active={isItemActive(item)} onClick={() => setMobileOpen(false)} />
                ))}
            </SidebarGroup>
          ))}
        </nav>

        <Link
          href="/dashboard"
          className="flex min-h-11 items-center gap-2 border-t border-border px-3 pt-4 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          <span>Back to the site</span>
        </Link>
      </aside>

      {/* Desktop Sidebar Width Reservation Spacer */}
      <div className={cn("hidden shrink-0 lg:block", collapsed ? "w-18" : "w-60")} aria-hidden="true" />

      {/* Desktop Sidebar (Collapsible, Full-Height Top to Bottom) */}
      <aside
        className={cn(
          "admin-dashboard-sidebar fixed top-(--nav-h) bottom-0 left-0 z-(--layer-dock) hidden h-[calc(100dvh-var(--nav-h))] flex-col overflow-x-hidden border-r border-border bg-background select-none lg:flex",
          collapsed ? "w-18 p-3" : "w-60 p-4",
        )}
        aria-label="Admin sidebar"
        data-hydrated={mounted ? "true" : undefined}
      >
        {/* Sidebar Header */}
        <div className={cn("flex min-h-11 shrink-0 items-center pb-3", collapsed ? "justify-center" : "justify-between")}>
          {!collapsed && <span className="truncate pl-3 text-item">Admin</span>}
          <NavTooltip
            label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            side={collapsed ? "right" : "bottom"}
            sideOffset={collapsed ? 12 : 8}
          >
            <button
              type="button"
              onClick={toggleCollapse}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-expanded={!collapsed}
              aria-controls="admin-console-navigation"
              data-testid="button-collapse-sidebar"
              className="press flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              {collapsed ? <PanelLeftOpen aria-hidden="true" className="size-5" /> : <PanelLeftClose aria-hidden="true" className="size-5" />}
            </button>
          </NavTooltip>
        </div>

        {/* Navigation Items */}
        <nav id="admin-console-navigation" className="min-h-0 flex-1 space-y-4 overflow-x-hidden overflow-y-auto" aria-label="Admin console navigation">
          {sections.map((section) => {
            const items = navItems.filter((item) => item.section === section);
            if (!collapsed) {
              return (
                <SidebarGroup key={section} label={section}>
                  {items.map((item) => (
                    <SidebarLink key={item.href} item={item} active={isItemActive(item)} />
                  ))}
                </SidebarGroup>
              );
            }
            return (
              <div key={section} className="space-y-1 border-t border-border-subtle pt-2 first:border-t-0 first:pt-0">
                {items.map((item) => {
                  const active = isItemActive(item);
                  const Icon = item.icon;
                  return (
                    <div key={item.href} className="flex justify-center">
                      <NavTooltip
                        label={`${item.label}${item.badge !== undefined ? ` (${item.badge})` : ""}`}
                        side="right"
                        sideOffset={12}
                      >
                        <Link
                          href={item.href}
                          aria-label={item.label}
                          data-testid={item.testId}
                          aria-current={active ? "page" : undefined}
                          className={cn(
                            "relative flex size-11 items-center justify-center rounded-md",
                            active
                              ? "bg-foreground text-background"
                              : "text-muted-foreground hover:bg-muted hover:text-foreground",
                          )}
                        >
                          <Icon aria-hidden="true" className="size-5" />
                          {item.badge !== undefined && (
                            <span
                              className={cn(
                                "absolute -top-1 -right-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-sm px-1 text-xs font-semibold",
                                // The same tone as the open sidebar's badge, so a warning never reads as an alarm when collapsed.
                                item.badgeTone === "bad" ? "bg-danger text-danger-foreground" : "bg-warning-subtle text-warning-text",
                              )}
                            >
                              {typeof item.badge === "number" && item.badge > 99 ? "99+" : item.badge}
                            </span>
                          )}
                        </Link>
                      </NavTooltip>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </nav>

        {/* Storage and the way out */}
        <div className="border-t border-border pt-4">
          {!collapsed ? (
            <div className="space-y-3 px-3 text-sm text-muted-foreground">
              <div>
                <p className="flex items-baseline justify-between">
                  <span>Storage</span>
                  <span className={cn("font-semibold tabular-nums", isEmergencyPaused ? "text-danger-text" : "text-foreground")}>
                    {storagePercent.toFixed(0)}%
                  </span>
                </p>
                <div className="mt-1.5 h-1 w-full bg-border">
                  <div
                    className={cn("h-full", isEmergencyPaused ? "bg-danger" : storagePercent > 80 ? "bg-warning" : "bg-primary")}
                    style={{ width: `${Math.min(100, Math.max(0, storagePercent))}%` }}
                  />
                </div>
                <p className="mt-1 truncate text-xs">{storageBackend}</p>
              </div>
              <p className="flex items-center justify-between">
                <Link href="/dashboard" className="inline-flex min-h-8 items-center gap-1.5 hover:text-foreground">
                  <ArrowLeft aria-hidden="true" className="size-4" />
                  <span>Back to the site</span>
                </Link>
                {version ? <span className="text-xs tabular-nums">{version}</span> : null}
              </p>
            </div>
          ) : (
            <div className="flex justify-center">
              <NavTooltip label="Back to the site" side="right" sideOffset={12}>
                <Link
                  href="/dashboard"
                  aria-label="Back to the site"
                  className="flex size-11 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <ArrowLeft aria-hidden="true" className="size-5" />
                </Link>
              </NavTooltip>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}

function SidebarGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-0.5">
      <p className="px-3 pb-1 text-sm text-muted-foreground">{label}</p>
      {children}
    </div>
  );
}

/** One destination. The current page carries the pointer, like the current line in a trace. */
function SidebarLink({ item, active, onClick }: { item: NavItem; active: boolean; onClick?: () => void }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      onClick={onClick}
      data-testid={item.testId}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex min-h-11 items-center justify-between gap-3 rounded-md px-3 text-base lg:min-h-10",
        active ? "bg-muted font-semibold text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      <span className="flex min-w-0 items-center gap-3">
        {active ? <span className="pointer -ml-1 shrink-0" aria-hidden="true" /> : null}
        <Icon className="size-5 shrink-0" aria-hidden="true" />
        <span className="truncate">{item.label}</span>
      </span>
      {item.badge !== undefined && (
        <span
          className={cn(
            "rounded-sm px-1.5 text-sm font-semibold tabular-nums",
            item.badgeTone === "bad" ? "bg-danger text-danger-foreground" : "bg-warning-subtle text-warning-text",
          )}
        >
          {item.badge}
        </span>
      )}
    </Link>
  );
}
