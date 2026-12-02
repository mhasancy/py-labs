"use client";

import { useState, useTransition, useEffect, useRef } from "react";
import { Check, CheckCheck, ExternalLink, Trash2 } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui";
import { PageHero } from "@/components/run-it/page-hero";
import { Pointer } from "@/components/run-it/section-head";
import { cn } from "@/lib/utils";
import { ClientDate } from "@/components/client-date";
import {
  markNotificationReadAction,
  markAllNotificationsReadAction,
  clearNotificationAction,
  clearAllNotificationsAction,
} from "@/app/actions/notifications";
import type { NotificationItem } from "@/db/queries/notifications";
import { remainingUnread } from "@/lib/notification-unread";

/** Tells the header bell (and other tabs) to refetch; the server no longer re-renders the layout after a change. */
function announceChange() {
  try {
    const channel = new BroadcastChannel("pylabs_notifications");
    channel.postMessage("sync");
    channel.close();
  } catch {
    // BroadcastChannel unavailable: the bell catches up on the next page load.
  }
}

type NotificationsPageClientProps = {
  initialNotifications: NotificationItem[];
  initialUnreadCount: number;
  selectedId?: number;
  isSignedIn: boolean;
};

export function NotificationsPageClient({
  initialNotifications,
  initialUnreadCount,
  selectedId,
  isSignedIn,
}: NotificationsPageClientProps) {
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [readIds, setReadIds] = useState<number[]>([]);
  const [clearedIds, setClearedIds] = useState<number[]>([]);
  const [markedAllRead, setMarkedAllRead] = useState(false);
  const [clearedAll, setClearedAll] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [mutationError, setMutationError] = useState("");
  const [status, setStatus] = useState("");
  const highlightedRef = useRef<HTMLDivElement>(null);

  const readIdSet = new Set(readIds);
  const clearedIdSet = new Set(clearedIds);

  const activeNotifications = clearedAll
    ? []
    : initialNotifications.filter((n) => !clearedIdSet.has(n.id));

  const notifications = activeNotifications.map((n) => ({
    ...n,
    isRead: n.isRead || markedAllRead || readIdSet.has(n.id),
  }));

  const unreadCount = remainingUnread(initialUnreadCount, initialNotifications, readIds, clearedIds, markedAllRead, clearedAll);

  const filteredNotifications =
    filter === "unread"
      ? notifications.filter((n) => !n.isRead)
      : notifications;

  // Auto-scroll to selected notification if passed in URL
  useEffect(() => {
    if (selectedId && highlightedRef.current) {
      highlightedRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    if (selectedId && isSignedIn) {
      void markNotificationReadAction(selectedId).then(result => {
        if (result.ok) {
          setReadIds(prev => prev.includes(selectedId) ? prev : [...prev, selectedId]);
          announceChange();
        } else setMutationError("The selected notification could not be marked as read.");
      }).catch(() => setMutationError("The selected notification could not be marked as read."));
    }
  }, [selectedId, isSignedIn]);

  const runMutation = (action: () => Promise<{ ok: boolean; error?: string }>, commit: () => void, message: string) => {
    if (isPending) return;
    setMutationError("");
    startTransition(async () => {
      try {
        const result = await action();
        if (!result.ok) { setMutationError(result.error || "The update failed. Please try again."); return; }
        commit();
        announceChange();
        setStatus(message);
      } catch { setMutationError("The update failed. Your notifications have not been changed here; try again."); }
    });
  };
  const handleMarkRead = (id: number) => runMutation(() => markNotificationReadAction(id), () => setReadIds(prev => prev.includes(id) ? prev : [...prev, id]), "Notification marked as read.");
  const handleMarkAllRead = () => runMutation(markAllNotificationsReadAction, () => setMarkedAllRead(true), "All notifications marked as read.");
  const handleClear = (id: number) => runMutation(() => clearNotificationAction(id), () => setClearedIds(prev => prev.includes(id) ? prev : [...prev, id]), "Notification cleared.");
  const handleClearAll = () => runMutation(clearAllNotificationsAction, () => setClearedAll(true), "All notifications cleared.");

  const getTypeBadge = (type: string) => {
    switch (type) {
      case "update":
        return { label: "System update" };
      case "feature":
        return { label: "New feature" };
      case "alert":
        return { label: "Notice" };
      case "feedback_reply":
        return { label: "Feedback answer" };
      default:
        return { label: "Announcement" };
    }
  };

  return (
    <div className="page-stack">
      <p role="status" aria-live="polite" className="sr-only">{status}</p>
      <p role="alert" className={cn("text-base text-danger-text", mutationError ? null : "sr-only")}>{mutationError}</p>

      <PageHero
        id="notifications-title"
        title="Notifications"
        lede={
          isSignedIn
            ? `${notifications.length > 0 ? `${unreadCount} unread of ${notifications.length}. ` : ""}Updates, new features, notices, and answers to your feedback.`
            : "Browsing public announcements. Sign in to receive personalized alerts and notifications about your feedback solutions."
        }
        actions={
          !isSignedIn ? (
            <ButtonLink href="/signin?next=/notifications">
              <Pointer />
              <span>Sign in</span>
            </ButtonLink>
          ) : null
        }
      />

      <div className="flex flex-wrap items-end justify-between gap-x-block gap-y-2">
      <div className="tabs flex-1 max-sm:basis-full" role="group" aria-label="Filter notifications">
        {(
          [
            { key: "all", label: "All", count: notifications.length, showCount: notifications.length > 0 },
            { key: "unread", label: "Unread", count: unreadCount, showCount: unreadCount > 0 },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            aria-pressed={filter === tab.key}
            onClick={() => setFilter(tab.key)}
            className="tab"
            data-testid={`tab-filter-${tab.key}`}
          >
            <span>{tab.label}</span>
            {tab.showCount ? <span className="tabular-nums text-muted-foreground">{tab.count}</span> : null}
          </button>
        ))}
      </div>
      {isSignedIn && (unreadCount > 0 || notifications.length > 0) ? (
        <div className="flex flex-wrap gap-2">
          {unreadCount > 0 ? (
            <Button variant="outline" size="sm" type="button" onClick={handleMarkAllRead} disabled={isPending} data-testid="button-mark-all-read-page">
              <CheckCheck aria-hidden="true" />
              <span>Mark all as read</span>
            </Button>
          ) : null}
          {notifications.length > 0 ? (
            <Button variant="danger-outline" size="sm" type="button" onClick={handleClearAll} disabled={isPending} data-testid="button-clear-all-page">
              <Trash2 aria-hidden="true" />
              <span>Clear all</span>
            </Button>
          ) : null}
        </div>
      ) : null}
      </div>

      <div className="border-b border-border">
        {filteredNotifications.length > 0 ? (
          filteredNotifications.map((item) => {
            const badge = getTypeBadge(item.type);
            const isHighlighted = selectedId === item.id;

            return (
              <div
                key={item.id}
                ref={isHighlighted ? highlightedRef : null}
                id={`notification-${item.id}`}
                data-testid={`notification-card-${item.id}`}
                className={cn(
                  "grid scroll-mt-24 gap-y-0.5 border-t border-border py-3 first:border-t-0",
                  isHighlighted ? "bg-primary-subtle px-4" : null,
                )}
              >
                {/* One line for what it is and when, one for what it says and what can be done. */}
                <div className="flex flex-wrap items-baseline justify-between gap-x-block">
                  <h2 className="flex items-baseline gap-2 text-item">
                    {!item.isRead ? <Pointer className="text-sm text-primary-text" /> : null}
                    {item.title}
                    {!item.isRead ? <span className="sr-only">, unread</span> : null}
                  </h2>
                  <p className="flex flex-wrap gap-x-3 text-sm text-muted-foreground">
                    {isHighlighted ? <span>Selected</span> : null}
                    {item.version ? <span className="font-mono text-xs">{item.version}</span> : null}
                    <span>{badge.label}</span>
                    <ClientDate stamp={item.createdAt} className="tabular-nums" />
                  </p>
                </div>

                <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-block gap-y-1">
                  <div className="measure text-base break-words whitespace-pre-wrap">{item.message}</div>

                  <div className="ml-auto flex flex-wrap items-center gap-2">
                    {item.link && !item.link.startsWith("/logs") ? (
                      <ButtonLink
                        href={item.link}
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          if (!item.isRead && isSignedIn) handleMarkRead(item.id);
                        }}
                        data-testid={`link-card-action-${item.id}`}
                      >
                        <span>Open link</span>
                        <ExternalLink aria-hidden="true" />
                      </ButtonLink>
                    ) : null}
                    {isSignedIn ? (
                      <>
                        {!item.isRead ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            type="button"
                            disabled={isPending}
                            onClick={() => handleMarkRead(item.id)}
                            title="Mark as read"
                            data-testid={`btn-mark-read-${item.id}`}
                          >
                            <Check aria-hidden="true" />
                            <span>Mark read</span>
                          </Button>
                        ) : null}
                        <Button
                          variant="ghost"
                          size="sm"
                          type="button"
                          disabled={isPending}
                          onClick={() => handleClear(item.id)}
                          title="Clear notification"
                          data-testid={`btn-clear-${item.id}`}
                        >
                          <Trash2 aria-hidden="true" />
                          <span>Clear</span>
                        </Button>
                      </>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })
        ) : (
          <div className="my-block space-y-2 py-1">
            <h2 className="text-subtitle">
              {filter === "unread" ? "No unread notifications" : "No notifications yet"}
            </h2>
            <p className="text-base text-muted-foreground">
              {filter === "unread"
                ? (unreadCount > 0 ? "Older unread notifications remain outside this page. Use Mark all as read to acknowledge them." : "You are caught up.")
                : "You don't have any notifications at the moment."}
            </p>
            {filter === "unread" && notifications.length > 0 ? (
              <Button variant="outline" size="sm" type="button" onClick={() => setFilter("all")}>
                <span>Show all notifications</span>
              </Button>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
