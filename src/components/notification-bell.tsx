"use client";

import { useState, useEffect, useTransition } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Bell,
  Check,
  CheckCheck,
  ExternalLink,
  Eye,
  Info,
  MessageSquare,
  Rocket,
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
        return <Rocket size={16} aria-hidden="true" className="text-primary-text shrink-0" />;
      case "alert":
        return <AlertTriangle size={16} aria-hidden="true" className="text-warning-text shrink-0" />;
      case "feedback_reply":
        return <MessageSquare size={16} aria-hidden="true" className="text-success-text shrink-0" />;
      default:
        return <Info size={16} aria-hidden="true" className="text-muted-foreground shrink-0" />;
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <p role="status" aria-live="polite" className="sr-only">{status}</p>
      {/* Bell Trigger Button, same Radix dismissal behavior as the other
          header menus: closes when another menu opens, on outside pointer
          press, and on Escape. */}
      <PopoverTrigger
        type="button"
        aria-label={`Notifications (${unreadCount} unread)`}
        data-testid="button-notification-bell"
        className={cn(
          "press relative inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground select-none hover:bg-muted hover:text-foreground",
          unreadCount > 0 && "text-foreground",
          open && "bg-muted text-foreground",
        )}
      >
        <Bell size={18} aria-hidden="true" />

        {/* Compact unread count, no pulse, tucked into the button corner so
            the trigger keeps its shape when a new notification arrives. */}
        {unreadCount > 0 ? (
          <span
            data-testid="badge-notification-count"
            className="absolute -top-0.5 -right-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-sm bg-danger px-1 text-2xs font-bold text-danger-foreground tabular-nums"
          >
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        ) : null}
      </PopoverTrigger>

      {/* Notification Popover, matches the header dropdown design language.
          Panel open/close transition comes from the shared
          dropdown-menu-in/out keyframes keyed on data-slot="popover-content";
          the rows arrive with it. */}
      <PopoverContent
        align="end"
        sideOffset={8}
        aria-label="Notifications"
        data-testid="popover-notifications"
        className="z-50 w-96 max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-lg border border-border bg-popover p-0 shadow-card"
      >
        {/* Popover Header, icon-only actions keep one row at any width */}
        <div className="flex items-center justify-between gap-2 border-b border-border py-2 pr-2 pl-4">
          <h3 className="text-base font-bold">
            Notifications
            {unreadCount > 0 ? (
              <span className="ml-2 text-sm font-medium text-muted-foreground tabular-nums">{unreadCount} new</span>
            ) : null}
          </h3>

          <div className="flex shrink-0 items-center">
            {unreadCount > 0 ? (
              <Button variant="ghost"
                type="button"
                size="icon-sm"
                onClick={handleMarkAllRead}
                disabled={isPending}
                title="Mark all as read"
                aria-label="Mark all notifications as read"
                data-testid="button-mark-all-read"
              >
                <CheckCheck aria-hidden="true" />
              </Button>
            ) : null}

            {notifications.length > 0 ? (
              <Button variant="ghost"
                type="button"
                size="icon-sm"
                onClick={handleClearAll}
                disabled={isPending}
                title="Clear all notifications"
                aria-label="Clear all notifications"
                data-testid="button-clear-all-notifications"
              >
                <Trash2 aria-hidden="true" />
              </Button>
            ) : null}

            <Button variant="ghost"
              type="button"
              size="icon-sm"
              onClick={() => setOpen(false)}
              aria-label="Close notifications"
            >
              <X aria-hidden="true" />
            </Button>
          </div>
        </div>

        {mutationError ? (
          <p role="alert" className="border-b border-border bg-danger-subtle px-4 py-2 text-sm font-medium text-danger-text">
            {mutationError}
          </p>
        ) : null}

        {/* Notifications List */}
        <div className="max-h-96 divide-y divide-border-subtle overflow-y-auto">
          {notifications.length > 0 ? (
            notifications.map((item) => (
              <div
                key={item.id}
                data-testid={`notification-item-${item.id}`}
                onClick={() => handleOpenDetail(item)}
                className="cursor-pointer py-3 pr-2 pl-4 hover:bg-muted"
              >
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <h4 className={cn("flex items-center gap-2 text-base leading-snug", item.isRead ? "font-medium" : "font-bold")}>
                      {!item.isRead ? <span className="pointer shrink-0 text-primary-text" title="Unread" /> : null}
                      <span className="truncate">{item.title}</span>
                    </h4>
                    <p className="mt-0.5 line-clamp-2 text-sm leading-snug text-muted-foreground">{item.message}</p>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground tabular-nums">
                      {getTypeIcon(item.type)}
                      <ClientDate stamp={item.createdAt} />
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center" onClick={(e) => e.stopPropagation()}>
                    <Button variant="ghost"
                      type="button"
                      size="icon-sm"
                      onClick={() => handleOpenDetail(item)}
                      aria-label={`View notification: ${item.title}`}
                      data-testid={`link-view-notification-${item.id}`}
                      title="View notification details"
                    >
                      <Eye aria-hidden="true" />
                    </Button>

                    {!item.isRead ? (
                      <Button variant="ghost"
                        type="button"
                        size="icon-sm"
                        disabled={isPending}
                        onClick={() => handleMarkRead(item.id)}
                        aria-label={`Mark as read: ${item.title}`}
                        title="Mark as read"
                      >
                        <Check aria-hidden="true" />
                      </Button>
                    ) : null}

                    <Button variant="ghost"
                      type="button"
                      size="icon-sm"
                      disabled={isPending}
                      onClick={() => handleClear(item.id)}
                      aria-label={`Clear notification: ${item.title}`}
                      title="Clear notification"
                      data-testid={`btn-clear-notification-${item.id}`}
                    >
                      <Trash2 aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <p className="px-4 py-8 text-base text-muted-foreground">No notifications right now</p>
          )}
        </div>

        {/* Popover Footer */}
        <Link
          href="/notifications"
          onClick={() => setOpen(false)}
          className="flex min-h-11 items-center border-t border-border px-4 text-sm font-semibold hover:bg-muted"
          data-testid="link-view-all-footer"
        >
          View all notifications
        </Link>
      </PopoverContent>

      {/* Detailed Notification Modal */}
      {detailedItem && (
        <Dialog
          open={Boolean(detailedItem)}
          onOpenChange={(open) => !open && setDetailedItem(null)}
        >
          <DialogContent
            showCloseButton={false}
            className="sm:max-w-lg"
          >
            <DialogHeader>
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  {getTypeIcon(detailedItem.type)}
                  <span className="capitalize">{detailedItem.type.replace(/_/g, " ")}</span>
                </span>
                {detailedItem.version ? <span className="tabular-nums">{detailedItem.version}</span> : null}
                <ClientDate stamp={detailedItem.createdAt} />
              </p>
              <DialogTitle>{detailedItem.title}</DialogTitle>
            </DialogHeader>

            <div className="max-h-[50dvh] overflow-y-auto text-base leading-relaxed break-words whitespace-pre-wrap">
              {detailedItem.message}
            </div>

            <DialogFooter className="flex flex-wrap items-center justify-between gap-2 sm:justify-between">
              <Link
                href={`/notifications?id=${detailedItem.id}`}
                onClick={() => setDetailedItem(null)}
                className="inline-flex min-h-9 items-center text-sm font-semibold text-primary-text hover:underline hover:underline-offset-4"
                data-testid="link-view-in-full-page"
              >
                Open in Notifications page
              </Link>

              <div className="flex items-center gap-2">
                {detailedItem.link && !detailedItem.link.startsWith("/logs") ? (
                  <ButtonLink
                    href={detailedItem.link}
                    size="sm"
                    variant="outline"
                    onClick={() => setDetailedItem(null)}
                  >
                    <span>Open the related page</span>
                    <ExternalLink aria-hidden="true" />
                  </ButtonLink>
                ) : null}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setDetailedItem(null)}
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
