"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  BellRing,
  Cloud,
  Flag,
  HardDrive,
  KeyRound,
  LayoutDashboard,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Shield,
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
      label: "Recent Activity",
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
      href: "/admin/notifications",
      label: "Notifications",
      icon: BellRing,
      section: "Platform",
    },
    {
      href: "/admin/files",
      label: "Files & Quota",
      icon: HardDrive,
      badge: isEmergencyPaused
        ? "PAUSED"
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
      <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-2.5 lg:hidden">
        <div className="flex items-center gap-2.5">
          <button
            ref={mobileTriggerRef}
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open admin sidebar menu"
            aria-expanded={mobileOpen}
            aria-controls="mobile-admin-navigation"
            className="flex size-10 items-center justify-center rounded-lg border border-border bg-muted text-foreground hover:bg-muted transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Menu size={18} />
          </button>
          <div className="flex items-center gap-1.5">
            <Shield size={16} className="text-primary-text" />
            <span className="font-semibold text-sm text-foreground">Admin Console</span>
          </div>
        </div>

        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
        >
          <ArrowLeft size={13} />
          <span>Exit</span>
        </Link>
      </div>

      {/* Mobile Slide-over Drawer Overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 bg-scrim/60 lg:hidden transition-opacity"
          onClick={closeMobileMenu}
          aria-hidden="true"
        />
      )}

      {/* Mobile Slide-over Drawer Panel */}
      <aside
        id="mobile-admin-navigation"
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-72 flex-col bg-popover border-r border-border p-4 shadow-card transition-transform duration-300 ease-in-out lg:hidden",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
        )}
        aria-label="Mobile admin navigation"
        aria-hidden={!mobileOpen}
        inert={!mobileOpen}
      >
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex size-8 items-center justify-center rounded-lg bg-primary-subtle text-primary-text">
              <Shield size={18} />
            </div>
            <div>
              <span className="text-sm font-bold text-foreground block">Admin Console</span>
              <p className="text-2xs text-muted-foreground">System & Moderation</p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeMobileMenu}
            aria-label="Close admin menu"
            className="flex size-10 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="mt-4 min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain" aria-label="Mobile admin links">
          {sections.map((section) => (
            <div key={section} className="space-y-1">
              <span className="px-2 text-3xs font-semibold tracking-wider text-muted-foreground uppercase">
                {section}
              </span>
              {navItems
                .filter((item) => item.section === section)
                .map((item) => {
                  const active = isItemActive(item);
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      data-testid={item.testId}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                        active
                          ? "bg-primary-subtle text-primary-text font-semibold border-l-2 border-primary"
                          : "text-muted-foreground hover:bg-muted hover:text-foreground",
                      )}
                    >
                      <div className="flex items-center gap-2.5">
                        <Icon size={16} className={active ? "text-primary-text" : "text-muted-foreground"} />
                        <span>{item.label}</span>
                      </div>
                      {item.badge !== undefined && (
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-3xs font-bold tabular-nums shadow-xs",
                            item.badgeTone === "bad"
                              ? "bg-danger text-danger-foreground"
                              : item.badgeTone === "warn"
                                ? "bg-warning-subtle text-warning-text"
                                : "bg-muted text-muted-foreground",
                          )}
                        >
                          {item.badge}
                        </span>
                      )}
                    </Link>
                  );
                })}
            </div>
          ))}
        </nav>

        <div className="border-t border-border pt-3">
          <Link
            href="/dashboard"
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <ArrowLeft size={14} />
            <span>Return to Learner Site</span>
          </Link>
        </div>
      </aside>

      {/* Desktop Sidebar Width Reservation Spacer */}
      <div
        className={cn(
          "hidden lg:block shrink-0 transition-[width] duration-300 ease-in-out",
          collapsed ? "w-18" : "w-64",
        )}
        aria-hidden="true"
      />

      {/* Desktop Sidebar (Collapsible, Full-Height Top to Bottom) */}
      <aside
        className={cn(
          "admin-dashboard-sidebar hidden lg:flex flex-col fixed top-(--nav-h) bottom-0 left-0 z-40 h-[calc(100dvh-var(--nav-h))] border-r border-border bg-card shadow-xs transition-all duration-300 ease-in-out select-none overflow-x-hidden",
          collapsed ? "w-18 p-2.5" : "w-64 p-4",
        )}
        aria-label="Admin sidebar"
        data-hydrated={mounted ? "true" : undefined}
      >
        {/* Sidebar Header */}
        <div
          className={cn(
            "flex min-h-12 shrink-0 items-center border-b border-border pb-3 transition-all",
            collapsed ? "justify-center" : "justify-between",
          )}
        >
          <div className={cn("flex items-center gap-2.5", collapsed ? "justify-center" : "min-w-0")}>
            {/* The admin mark doubles as the collapse control: hovering it
                swaps the Shield for the collapse glyph, ChatGPT-style. */}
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
                className="group flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <span className="relative flex size-8 items-center justify-center rounded-lg bg-primary-subtle text-primary-text transition-colors group-hover:bg-primary-subtle">
                  <Shield
                    size={18}
                    aria-hidden="true"
                    className="transition-opacity group-hover:opacity-0 group-focus-visible:opacity-0"
                  />
                  <span className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                    {collapsed ? (
                      <PanelLeftOpen size={18} aria-hidden="true" />
                    ) : (
                      <PanelLeftClose size={18} aria-hidden="true" />
                    )}
                  </span>
                </span>
              </button>
            </NavTooltip>
            {!collapsed && (
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-bold text-foreground truncate">Admin Console</span>
                  <span className="size-1.5 rounded-full bg-success" title="Connected" />
                </div>
                <p className="text-2xs text-muted-foreground truncate">Command & Controls</p>
              </div>
            )}
          </div>
        </div>

        {/* Navigation Items */}
        <nav id="admin-console-navigation" className="mt-3.5 min-h-0 flex-1 space-y-4 overflow-y-auto overflow-x-hidden pr-0.5" aria-label="Admin console navigation">
          {sections.map((section) => (
            <div key={section} className="space-y-1">
              {!collapsed ? (
                <span className="px-2 text-3xs font-semibold tracking-wider text-muted-foreground uppercase">
                  {section}
                </span>
              ) : (
                <div className="my-1.5 mx-auto h-px w-6 bg-border" />
              )}

              {navItems
                .filter((item) => item.section === section)
                .map((item) => {
                  const active = isItemActive(item);
                  const Icon = item.icon;

                  if (collapsed) {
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
                              "flex size-10 items-center justify-center rounded-xl transition-colors relative",
                              active
                                ? "bg-primary text-primary-foreground shadow-xs"
                                : "text-muted-foreground hover:bg-muted hover:text-foreground",
                            )}
                          >
                            <Icon size={18} />
                            {item.badge !== undefined && (
                              <span className="absolute -top-1.5 -right-1.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-danger px-1 text-3xs font-bold text-danger-foreground shadow-card ring-2 ring-card">
                                {typeof item.badge === "number" && item.badge > 99 ? "99+" : item.badge}
                              </span>
                            )}
                          </Link>
                        </NavTooltip>
                      </div>
                    );
                  }

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      data-testid={item.testId}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                        active
                          ? "bg-primary-subtle text-primary-text font-semibold border-l-2 border-primary"
                          : "text-muted-foreground hover:bg-muted hover:text-foreground",
                      )}
                    >
                      <div className="flex items-center gap-2.5">
                        <Icon size={16} className={active ? "text-primary-text" : "text-muted-foreground"} />
                        <span>{item.label}</span>
                      </div>
                      {item.badge !== undefined && (
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-3xs font-bold tabular-nums shadow-xs",
                            item.badgeTone === "bad"
                              ? "bg-danger text-danger-foreground"
                              : item.badgeTone === "warn"
                                ? "bg-warning-subtle text-warning-text"
                                : "bg-muted text-muted-foreground",
                          )}
                        >
                          {item.badge}
                        </span>
                      )}
                    </Link>
                  );
                })}
            </div>
          ))}
        </nav>

        {/* Sidebar Footer Widget */}
        <div className="border-t border-border pt-3 space-y-2.5">
          {!collapsed ? (
            <>
              <div className="rounded-xl border border-border-subtle bg-muted p-2.5 text-xs">
                <div className="flex items-center justify-between text-2xs text-muted-foreground">
                  <span className="flex items-center gap-1 font-medium">
                    <Cloud size={12} className="text-primary-text" />
                    Storage
                  </span>
                  <span className="font-semibold text-foreground tabular-nums">{storagePercent.toFixed(0)}%</span>
                </div>
                <div className="mt-1.5 h-1.5 w-full rounded-full bg-border overflow-hidden">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all",
                      isEmergencyPaused
                        ? "bg-danger"
                        : storagePercent > 80
                          ? "bg-warning"
                          : "bg-primary",
                    )}
                    style={{ width: `${Math.min(100, Math.max(0, storagePercent))}%` }}
                  />
                </div>
                <p className="mt-1 text-3xs text-muted-foreground truncate">
                  Backend: <strong className="text-foreground">{storageBackend}</strong>
                </p>
              </div>

              <div className="flex items-center justify-between px-1 text-2xs text-muted-foreground">
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-1 hover:text-foreground hover:underline transition-colors"
                >
                  <ArrowLeft size={12} />
                  <span>Exit to App</span>
                </Link>
                {version ? <span className="font-mono text-3xs text-muted-foreground">{version}</span> : null}
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <NavTooltip label="Exit to Learner App" side="right" sideOffset={12}>
                <Link
                  href="/dashboard"
                  aria-label="Exit to Learner App"
                  className="flex size-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <ArrowLeft size={16} />
                </Link>
              </NavTooltip>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
