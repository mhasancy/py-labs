"use client";

import { useState, useEffect, useTransition } from "react";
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
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import {
  markNotificationReadAction,
  markAllNotificationsReadAction,
  clearNotificationAction,
  clearAllNotificationsAction,
  getLatestNotificationsAction,
} from "@/app/actions/notifications";
import type { NotificationItem } from "@/db/queries/notifications";
import { remainingUnread } from "@/lib/notification-validation";
import { cn } from "@/lib/utils";

type NotificationBellProps = {
  initialNotifications: NotificationItem[];
  initialUnreadCount: number;
};

export function NotificationBell({
  initialNotifications,
  initialUnreadCount,
}: NotificationBellProps) {
  const [open, setOpen] = useState(false);
  const [liveNotifications, setLiveNotifications] =
    useState<NotificationItem[]>(initialNotifications);
  const [liveUnreadCount, setLiveUnreadCount] = useState(initialUnreadCount);
  const [readIds, setReadIds] = useState<number[]>([]);
  const [clearedIds, setClearedIds] = useState<number[]>([]);
  const [markedAllRead, setMarkedAllRead] = useState(false);
  const [clearedAll, setClearedAll] = useState(false);
  const [detailedItem, setDetailedItem] = useState<NotificationItem | null>(null);
  const [isPending, startTransition] = useTransition();
  const [mutationError, setMutationError] = useState("");
  const [status, setStatus] = useState("");

  const handleOpenDetail = (item: NotificationItem) => {
    if (!item.isRead) {
      handleMarkRead(item.id);
    }
    setDetailedItem(item);
    setOpen(false);
  };

  // Sync state across browser tabs in real time without page reload
  useEffect(() => {
    let bc: BroadcastChannel | null = null;
    const refreshNotifications = async () => {
      try {
        const res = await getLatestNotificationsAction();
        setLiveNotifications(res.notifications);
        setLiveUnreadCount(res.unreadCount);
        setReadIds([]);
        setClearedIds([]);
        setMarkedAllRead(false);
        setClearedAll(false);
      } catch {
        setMutationError("Notifications could not be refreshed. Please try again later.");
      }
    };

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

    return () => {
      bc?.close();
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

  const unreadCount = remainingUnread(liveUnreadCount, liveNotifications, readIds, clearedIds, markedAllRead, clearedAll);

  const postSync = () => {
    try {
      const bc = new BroadcastChannel("pylabs_notifications");
      bc.postMessage("sync");
      bc.close();
    } catch {
      // Ignore
    }
  };

  const runMutation = (action: () => Promise<{ ok: boolean; error?: string }>, commit: () => void, message: string) => {
    if (isPending) return;
    setMutationError("");
    startTransition(async () => {
      try {
        const result = await action();
        if (!result.ok) { setMutationError(result.error || "The update failed. Please try again."); return; }
        commit();
        setStatus(message);
        postSync();
      } catch { setMutationError("The update failed. Your notifications have not been changed here; try again."); }
    });
  };
  const handleMarkRead = (id: number) => runMutation(() => markNotificationReadAction(id), () => setReadIds(prev => prev.includes(id) ? prev : [...prev, id]), "Notification marked as read.");
  const handleMarkAllRead = () => runMutation(markAllNotificationsReadAction, () => setMarkedAllRead(true), "All notifications marked as read.");
  const handleClear = (id: number) => runMutation(() => clearNotificationAction(id), () => setClearedIds(prev => prev.includes(id) ? prev : [...prev, id]), "Notification cleared.");
  const handleClearAll = () => runMutation(clearAllNotificationsAction, () => setClearedAll(true), "All notifications cleared.");

  const getTypeIcon = (type: string) => {
    switch (type) {
      case "update":
      case "feature":
        return <Sparkles size={13} className="text-primary shrink-0" />;
      case "alert":
        return <AlertTriangle size={13} className="text-warn shrink-0" />;
      case "feedback_reply":
        return <MessageSquare size={13} className="text-good shrink-0" />;
      default:
        return <Info size={13} className="text-muted-fg shrink-0" />;
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <p role="status" aria-live="polite" className="sr-only">{status}</p>
      {/* Bell Trigger Button — same Radix dismissal behavior as the other
          header menus: closes when another menu opens, on outside pointer
          press, and on Escape. */}
      <PopoverTrigger
        type="button"
        aria-label={`Notifications (${unreadCount} unread)`}
        data-testid="button-notification-bell"
        className={cn(
          "relative inline-flex size-9 shrink-0 cursor-pointer select-none items-center justify-center rounded-md border border-border/70 bg-card/90 text-fg shadow-xs transition-all hover:border-border hover:bg-bg-subtle focus:outline-none focus:ring-2 focus:ring-primary/40",
          open && "border-primary/50 bg-primary/10 text-primary",
        )}
      >
        <Bell size={16} className={unreadCount > 0 ? "text-primary" : "text-muted-fg"} />

        {/* Compact unread count — no pulse, tucked into the button corner so
            the trigger keeps its shape when a new notification arrives. */}
        {unreadCount > 0 ? (
          <span
            data-testid="badge-notification-count"
            className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-bad px-1 text-3xs font-bold text-primary-fg tabular-nums ring-2 ring-card"
          >
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        ) : null}
      </PopoverTrigger>

      {/* Notification Popover — matches the header dropdown design language.
          Panel open/close transition comes from the shared
          dropdown-menu-in/out keyframes keyed on data-slot="popover-content";
          items cascade via animate-dropdown-item like the other menus. */}
      <PopoverContent
        align="end"
        sideOffset={8}
        aria-label="Notifications"
        data-testid="popover-notifications"
        className="z-50 w-[320px] max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-xl border border-border/80 bg-card/95 p-0 shadow-xl backdrop-blur-xl sm:w-[350px]"
      >
        {/* Popover Header — icon-only actions keep one row at any width */}
        <div className="flex items-center justify-between gap-2 border-b border-border/80 bg-bg-subtle/40 px-3 py-2">
          <div className="flex min-w-0 items-center gap-1.5">
            <h3 className="text-xs font-semibold text-fg">Notifications</h3>
            {unreadCount > 0 ? (
              <span className="rounded-full bg-primary/15 px-1.5 py-0.5 text-3xs font-bold tabular-nums text-primary">
                {unreadCount} new
              </span>
            ) : null}
          </div>

          <div className="flex shrink-0 items-center gap-0.5">
            {unreadCount > 0 ? (
              <Button variant="ghost"
                type="button"
                onClick={handleMarkAllRead}
                disabled={isPending}
                className="size-7 rounded-md p-0 text-muted-fg transition-colors hover:bg-bg-subtle hover:text-fg"
                title="Mark all as read"
                aria-label="Mark all notifications as read"
                data-testid="button-mark-all-read"
              >
                <CheckCheck size={13} className="text-primary" />
              </Button>
            ) : null}

            {notifications.length > 0 ? (
              <Button variant="ghost"
                type="button"
                onClick={handleClearAll}
                disabled={isPending}
                className="size-7 rounded-md p-0 text-muted-fg transition-colors hover:bg-bad/10 hover:text-bad"
                title="Clear all notifications"
                aria-label="Clear all notifications"
                data-testid="button-clear-all-notifications"
              >
                <Trash2 size={12} />
              </Button>
            ) : null}

            <Button variant="ghost"
              type="button"
              onClick={() => setOpen(false)}
              className="size-7 rounded-md p-0 text-muted-fg transition-colors hover:bg-bg-subtle hover:text-fg"
              aria-label="Close notifications"
            >
              <X size={13} />
            </Button>
          </div>
        </div>

        {mutationError ? (
          <p role="alert" className="border-b border-border/80 bg-bad/10 px-3 py-1.5 text-2xs font-medium text-bad">
            {mutationError}
          </p>
        ) : null}

        {/* Notifications List */}
        <div className="max-h-[320px] divide-y divide-border/60 overflow-y-auto">
          {notifications.length > 0 ? (
            notifications.map((item, idx) => (
              <div
                key={item.id}
                data-testid={`notification-item-${item.id}`}
                onClick={() => handleOpenDetail(item)}
                style={{ animationDelay: `${idx * 45}ms` }}
                className={`animate-dropdown-item cursor-pointer p-2.5 transition-colors ${
                  !item.isRead
                    ? "bg-primary/5 hover:bg-primary/10"
                    : "hover:bg-bg-subtle/70"
                }`}
              >
                <div className="flex items-start gap-2">
                  <div className="mt-0.5 shrink-0">{getTypeIcon(item.type)}</div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <h4 className="truncate text-2xs font-semibold text-fg transition-colors group-hover:text-primary">
                        {item.title}
                      </h4>
                      {!item.isRead ? (
                        <span
                          className="size-1.5 shrink-0 rounded-full bg-primary ring-2 ring-primary/20"
                          title="Unread"
                        />
                      ) : null}
                    </div>

                    <p className="mt-0.5 line-clamp-2 text-2xs leading-snug text-muted-fg">
                      {item.message}
                    </p>

                    <div className="mt-1 flex items-center justify-between gap-2">
                      <ClientDate
                        stamp={item.createdAt}
                        className="text-3xs tabular-nums text-muted-fg/80"
                      />

                      <div className="flex shrink-0 items-center gap-1" onClick={(e) => e.stopPropagation()}>
                        <Button variant="ghost"
                          type="button"
                          onClick={() => handleOpenDetail(item)}
                          className="size-6 rounded p-0 text-muted-fg transition-colors hover:bg-bg-subtle hover:text-fg"
                          aria-label={`View notification: ${item.title}`}
                          data-testid={`link-view-notification-${item.id}`}
                          title="View notification details"
                        >
                          <Eye size={11} />
                        </Button>

                        {!item.isRead ? (
                          <Button variant="ghost"
                            type="button"
                            disabled={isPending}
                            onClick={() => handleMarkRead(item.id)}
                            className="size-6 rounded p-0 text-muted-fg transition-colors hover:bg-bg-subtle hover:text-fg"
                            aria-label={`Mark as read: ${item.title}`}
                            title="Mark as read"
                          >
                            <Check size={11} />
                          </Button>
                        ) : null}

                        <Button variant="ghost"
                          type="button"
                          disabled={isPending}
                          onClick={() => handleClear(item.id)}
                          className="size-6 rounded p-0 text-muted-fg transition-colors hover:bg-bad/10 hover:text-bad"
                          aria-label={`Clear notification: ${item.title}`}
                          title="Clear notification"
                          data-testid={`btn-clear-notification-${item.id}`}
                        >
                          <Trash2 size={10} />
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="p-6 text-center">
              <Bell size={22} className="mx-auto text-muted-fg/40" />
              <p className="mt-2 text-2xs font-medium text-muted-fg">
                No notifications right now
              </p>
            </div>
          )}
        </div>

        {/* Popover Footer */}
        <div className="flex items-center justify-between border-t border-border/80 bg-bg-subtle/50 px-3 py-2 text-2xs text-muted-fg">
          <Link
            href="/notifications"
            onClick={() => setOpen(false)}
            className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
            data-testid="link-view-all-footer"
          >
            <span>View all</span>
            <ArrowRight size={11} />
          </Link>
        </div>
      </PopoverContent>

      {/* Detailed Notification Modal */}
      {detailedItem && (
        <Dialog
          open={Boolean(detailedItem)}
          onOpenChange={(open) => !open && setDetailedItem(null)}
        >
          <DialogContent
            showCloseButton={false}
            className="sm:max-w-lg border border-border bg-card/95 backdrop-blur-xl p-6 shadow-2xl"
          >
            <DialogHeader className="space-y-2 border-b border-border/70 pb-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-md border border-primary/20 bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
                  {getTypeIcon(detailedItem.type)}
                  <span className="capitalize">{detailedItem.type.replace(/_/g, " ")}</span>
                </span>
                {detailedItem.version && (
                  <span className="rounded-md border border-border bg-bg-subtle px-2 py-0.5 text-2xs font-mono text-muted-fg">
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
              <div className="text-sm leading-relaxed text-fg/90 whitespace-pre-wrap break-words rounded-xl bg-bg-subtle/50 p-4 border border-border/50 max-h-[300px] overflow-y-auto">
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
                {detailedItem.link && !detailedItem.link.startsWith("/logs") ? (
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
    </Popover>
  );
}
