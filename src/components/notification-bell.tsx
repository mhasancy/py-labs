"use client";

import { useState, useRef, useEffect, useTransition } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bell,
  Check,
  CheckCheck,
  ExternalLink,
  Eye,
  Sparkles,
  Info,
  AlertTriangle,
  MessageSquare,
  Trash2,
  X,
} from "lucide-react";
import { ClientDate } from "@/components/client-date";
import { Button, ButtonLink } from "@/components/ui";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  markNotificationReadAction,
  markAllNotificationsReadAction,
  clearNotificationAction,
  clearAllNotificationsAction,
  getLatestNotificationsAction,
} from "@/app/actions/notifications";
import type { NotificationItem } from "@/lib/queries";

type NotificationBellProps = {
  initialNotifications: NotificationItem[];
  initialUnreadCount: number;
};

export function NotificationBell({
  initialNotifications,
  initialUnreadCount,
}: NotificationBellProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [liveNotifications, setLiveNotifications] =
    useState<NotificationItem[]>(initialNotifications);
  const [liveUnreadCount, setLiveUnreadCount] = useState(initialUnreadCount);
  const [readIds, setReadIds] = useState<number[]>([]);
  const [clearedIds, setClearedIds] = useState<number[]>([]);
  const [markedAllRead, setMarkedAllRead] = useState(false);
  const [clearedAll, setClearedAll] = useState(false);
  const [detailedItem, setDetailedItem] = useState<NotificationItem | null>(null);
  const [isPending, startTransition] = useTransition();
  const menuRef = useRef<HTMLDivElement>(null);

  const handleOpenDetail = (item: NotificationItem) => {
    if (!item.isRead) {
      handleMarkRead(item.id);
    }
    setDetailedItem(item);
    setIsOpen(false);
  };

  // Sync state across browser tabs in real time without page reload
  useEffect(() => {
    let bc: BroadcastChannel | null = null;
    try {
      bc = new BroadcastChannel("pylabs_notifications");
      bc.onmessage = (event) => {
        if (event.data === "sync") {
          void refreshNotifications();
        }
      };
    } catch {
      // BroadcastChannel unavailable
    }

    let lastSync = Date.now();
    const refreshNotifications = async () => {
      try {
        const res = await getLatestNotificationsAction();
        setLiveNotifications(res.notifications);
        setLiveUnreadCount(res.unreadCount);
        setReadIds([]);
        setClearedIds([]);
        setMarkedAllRead(false);
        setClearedAll(false);
        lastSync = Date.now();
      } catch {
        // Silently catch background errors
      }
    };

    const handleFocus = () => {
      if (
        document.visibilityState === "visible" &&
        Date.now() - lastSync > 30000
      ) {
        void refreshNotifications();
      }
    };

    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void refreshNotifications();
      }
    }, 60000);

    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleFocus);

    return () => {
      bc?.close();
      window.clearInterval(timer);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleFocus);
    };
  }, []);

  // Derive notifications and unread count
  const readIdSet = new Set(readIds);
  const clearedIdSet = new Set(clearedIds);

  const activeNotifications = clearedAll
    ? []
    : liveNotifications.filter((n) => !clearedIdSet.has(n.id));

  const notifications = activeNotifications.map((n) => ({
    ...n,
    isRead: n.isRead || markedAllRead || readIdSet.has(n.id),
  }));

  const localUnreadCount = notifications.filter((n) => !n.isRead).length;
  const unreadCount = markedAllRead || clearedAll
    ? 0
    : Math.min(localUnreadCount, Math.max(0, liveUnreadCount));

  // Click outside listener to close popover
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  const postSync = () => {
    try {
      const bc = new BroadcastChannel("pylabs_notifications");
      bc.postMessage("sync");
      bc.close();
    } catch {
      // Ignore
    }
  };

  const handleMarkRead = (id: number) => {
    setReadIds((prev) => (prev.includes(id) ? prev : [...prev, id]));

    startTransition(async () => {
      await markNotificationReadAction(id);
      postSync();
    });
  };

  const handleMarkAllRead = () => {
    setMarkedAllRead(true);

    startTransition(async () => {
      await markAllNotificationsReadAction();
      postSync();
    });
  };

  const handleClear = (id: number) => {
    setClearedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));

    startTransition(async () => {
      await clearNotificationAction(id);
      postSync();
    });
  };

  const handleClearAll = () => {
    setClearedAll(true);

    startTransition(async () => {
      await clearAllNotificationsAction();
      postSync();
    });
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case "update":
      case "feature":
        return <Sparkles size={14} className="text-primary shrink-0" />;
      case "alert":
        return <AlertTriangle size={14} className="text-warn shrink-0" />;
      case "feedback_reply":
        return <MessageSquare size={14} className="text-good shrink-0" />;
      default:
        return <Info size={14} className="text-muted-fg shrink-0" />;
    }
  };

  return (
    <div className="relative inline-block" ref={menuRef}>
      {/* Bell Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-label={`Notifications (${unreadCount} unread)`}
        aria-expanded={isOpen}
        data-testid="button-notification-bell"
        className={`relative inline-flex size-9 items-center justify-center rounded-md border transition-all focus:outline-none focus:ring-2 focus:ring-primary/40 ${
          isOpen
            ? "border-primary/50 bg-primary/10 text-primary shadow-sm"
            : "border-border/80 bg-card hover:border-border hover:bg-bg-subtle text-fg"
        }`}
      >
        <Bell size={16} className={unreadCount > 0 ? "text-primary" : "text-muted-fg"} />

        {/* Dynamic Unread Badge (1, 2, 3...) */}
        {unreadCount > 0 ? (
          <span
            data-testid="badge-notification-count"
            className="absolute -top-1.5 -right-1.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-extrabold text-white shadow-md ring-2 ring-card animate-pulse"
          >
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        ) : null}
      </button>

      {/* Floating Notification Popover */}
      {isOpen && (
        <div
          data-testid="popover-notifications"
          className="absolute right-0 top-11 z-50 w-[340px] sm:w-[390px] rounded-2xl border border-border/90 bg-card/95 p-0 shadow-2xl backdrop-blur-xl animate-in fade-in zoom-in-95 duration-150 overflow-hidden"
        >
          {/* Popover Header */}
          <div className="flex items-center justify-between border-b border-border/80 px-4 py-3 bg-bg-subtle/40">
            <div className="flex items-center gap-2 min-w-0">
              <h3 className="text-sm font-semibold text-fg">Notifications</h3>
              {unreadCount > 0 ? (
                <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-bold text-primary tabular-nums">
                  {unreadCount} new
                </span>
              ) : null}
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {unreadCount > 0 ? (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  disabled={isPending}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-muted-fg transition-colors hover:bg-bg-subtle hover:text-fg whitespace-nowrap"
                  title="Mark all as read"
                  data-testid="button-mark-all-read"
                >
                  <CheckCheck size={14} className="text-primary shrink-0" />
                  <span>Mark read</span>
                </button>
              ) : null}

              {notifications.length > 0 ? (
                <button
                  type="button"
                  onClick={handleClearAll}
                  disabled={isPending}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-muted-fg transition-colors hover:bg-bad/10 hover:text-bad whitespace-nowrap"
                  title="Clear all notifications"
                  data-testid="button-clear-all-notifications"
                >
                  <Trash2 size={13} className="shrink-0" />
                  <span>Clear all</span>
                </button>
              ) : null}

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded-md p-1.5 text-muted-fg transition-colors hover:bg-bg-subtle hover:text-fg"
                aria-label="Close"
              >
                <X size={15} />
              </button>
            </div>
          </div>

          {/* Notifications List */}
          <div className="max-h-[380px] overflow-y-auto divide-y divide-border/60">
            {notifications.length > 0 ? (
              notifications.map((item) => (
                <div
                  key={item.id}
                  data-testid={`notification-item-${item.id}`}
                  className={`group relative p-3.5 transition-colors ${
                    !item.isRead
                      ? "bg-primary/5 hover:bg-primary/10"
                      : "hover:bg-bg-subtle/70"
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <div className="mt-0.5 shrink-0">{getTypeIcon(item.type)}</div>

                    <div
                      className="min-w-0 flex-1 space-y-1 cursor-pointer"
                      onClick={() => handleOpenDetail(item)}
                      title="Click to view notification details"
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <h4 className="text-xs font-semibold text-fg truncate hover:text-primary transition-colors">
                          {item.title}
                        </h4>
                        {!item.isRead ? (
                          <span
                            className="size-2 shrink-0 rounded-full bg-primary ring-2 ring-primary/20"
                            title="Unread"
                          />
                        ) : null}
                      </div>

                      <p className="text-xs leading-relaxed text-muted-fg line-clamp-2">
                        {item.message}
                      </p>

                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-border/40">
                        <ClientDate
                          stamp={item.createdAt}
                          className="text-[10px] text-muted-fg/80 tabular-nums"
                        />

                        <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => handleOpenDetail(item)}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline cursor-pointer"
                            data-testid={`link-view-notification-${item.id}`}
                            title="View notification in detail"
                          >
                            <span>View</span>
                            <Eye size={11} />
                          </button>

                          {!item.isRead ? (
                            <button
                              type="button"
                              onClick={() => handleMarkRead(item.id)}
                              className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-medium text-muted-fg transition-colors hover:bg-bg-subtle hover:text-fg"
                              title="Mark as read"
                            >
                              <Check size={11} />
                              <span>Read</span>
                            </button>
                          ) : null}

                          <button
                            type="button"
                            onClick={() => handleClear(item.id)}
                            className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-medium text-muted-fg transition-colors hover:bg-bad/10 hover:text-bad"
                            title="Clear notification"
                            data-testid={`btn-clear-notification-${item.id}`}
                          >
                            <Trash2 size={10} />
                            <span>Clear</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="p-8 text-center">
                <Bell size={24} className="mx-auto text-muted-fg/40" />
                <p className="mt-2 text-xs font-medium text-muted-fg">
                  No notifications right now
                </p>
              </div>
            )}
          </div>

          {/* Popover Footer */}
          <div className="flex items-center justify-between border-t border-border/80 bg-bg-subtle/50 px-4 py-2.5 text-xs text-muted-fg">
            <Link
              href="/notifications"
              onClick={() => setIsOpen(false)}
              className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline"
              data-testid="link-view-all-footer"
            >
              <span>View all notifications</span>
              <ArrowRight size={12} />
            </Link>
            <Link
              href="/logs"
              onClick={() => setIsOpen(false)}
              className="text-[11px] font-medium text-muted-fg hover:text-fg hover:underline"
            >
              Release Logs →
            </Link>
          </div>
        </div>
      )}

      {/* Detailed Notification Modal */}
      {detailedItem && (
        <Dialog
          open={Boolean(detailedItem)}
          onOpenChange={(open) => !open && setDetailedItem(null)}
        >
          <DialogContent className="sm:max-w-lg border border-border bg-card/95 backdrop-blur-xl p-6 shadow-2xl">
            <DialogHeader className="space-y-2 border-b border-border/70 pb-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-md border border-primary/20 bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
                  {getTypeIcon(detailedItem.type)}
                  <span className="capitalize">{detailedItem.type.replace(/_/g, " ")}</span>
                </span>
                {detailedItem.version && (
                  <span className="rounded-md border border-border bg-bg-subtle px-2 py-0.5 text-[11px] font-mono text-muted-fg">
                    {detailedItem.version}
                  </span>
                )}
                <span className="ml-auto text-xs text-muted-fg">
                  <ClientDate stamp={detailedItem.createdAt} />
                </span>
              </div>
              <DialogTitle className="text-base sm:text-lg font-bold text-fg leading-snug">
                {detailedItem.title}
              </DialogTitle>
            </DialogHeader>

            <div className="py-4">
              <div className="text-sm leading-relaxed text-fg/90 whitespace-pre-wrap rounded-xl bg-bg-subtle/50 p-4 border border-border/50 max-h-[300px] overflow-y-auto">
                {detailedItem.message}
              </div>
            </div>

            <DialogFooter className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-border/70 sm:justify-between">
              <Link
                href={`/notifications?id=${detailedItem.id}`}
                onClick={() => setDetailedItem(null)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-fg hover:text-primary transition-colors"
                data-testid="link-view-in-full-page"
              >
                <span>Open in Notifications page</span>
                <ArrowRight size={12} />
              </Link>

              <div className="flex items-center gap-2">
                {detailedItem.link ? (
                  <ButtonLink
                    href={detailedItem.link}
                    size="sm"
                    variant="outline"
                    onClick={() => setDetailedItem(null)}
                    className="text-xs gap-1.5"
                  >
                    <span>Visit Related Link</span>
                    <ExternalLink size={12} />
                  </ButtonLink>
                ) : null}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setDetailedItem(null)}
                  className="text-xs"
                >
                  Close
                </Button>
              </div>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
