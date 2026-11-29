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
import { remainingUnread } from "@/lib/notification-validation";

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
        if (result.ok) setReadIds(prev => prev.includes(selectedId) ? prev : [...prev, selectedId]);
        else setMutationError("The selected notification could not be marked as read.");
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
        return { label: "System Update" };
      case "feature":
        return { label: "New Feature" };
      case "alert":
        return { label: "Notice" };
      case "feedback_reply":
        return { label: "Feedback Solution" };
      default:
        return { label: "Announcement" };
    }
  };

  return (
    <div className="space-y-8">
      <p role="status" aria-live="polite" className="sr-only">{status}</p>
      <p role="alert" className={cn("text-base text-danger-text", mutationError ? null : "sr-only")}>{mutationError}</p>

      <PageHero
        id="notifications-title"
        size="compact"
        title="All Notifications"
        lede={
          isSignedIn
            ? `${unreadCount} unread of ${notifications.length}. Updates, new features, notices, and answers to your feedback.`
            : "Browsing public announcements. Sign in to receive personalized alerts and notifications about your feedback solutions."
        }
        actions={
          isSignedIn && (unreadCount > 0 || notifications.length > 0) ? (
            <>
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
            </>
          ) : !isSignedIn ? (
            <ButtonLink href="/signin?next=/notifications">
              <Pointer />
              <span>Sign in</span>
            </ButtonLink>
          ) : null
        }
      />

      <div className="tabs" role="group" aria-label="Filter notifications">
        {(
          [
            { key: "all", label: "All", count: notifications.length, showCount: true },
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
        <p className="ml-auto flex items-center text-sm whitespace-nowrap text-muted-foreground">
          Showing {filteredNotifications.length} notification
          {filteredNotifications.length === 1 ? "" : "s"}
        </p>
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
                  "grid scroll-mt-24 gap-x-10 gap-y-2 border-t border-border py-6 first:border-t-0 lg:grid-cols-[13rem_minmax(0,1fr)]",
                  isHighlighted ? "bg-primary-subtle px-4" : null,
                )}
              >
                <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm lg:flex-col">
                  <span className="flex items-center gap-2 font-semibold">
                    {!item.isRead ? <Pointer className="text-primary-text" /> : null}
                    {badge.label}
                  </span>
                  <ClientDate stamp={item.createdAt} className="tabular-nums text-muted-foreground" />
                  <span className="flex gap-3 text-muted-foreground">
                    {item.version ? <span className="font-mono text-xs">{item.version}</span> : null}
                    {!item.isRead ? <span className="font-semibold text-primary-text">Unread</span> : null}
                    {isHighlighted ? <span>Selected Notification</span> : null}
                  </span>
                </div>

                <div className="min-w-0">
                  <h2 className="text-xl leading-snug font-bold tracking-tight">{item.title}</h2>
                  <div className="measure mt-1.5 text-base leading-relaxed break-words whitespace-pre-wrap">{item.message}</div>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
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
                        <span>Open Link</span>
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
          <div className="scope my-6 space-y-2 py-1">
            <h3 className="text-xl font-bold tracking-tight">
              {filter === "unread" ? "No unread notifications" : "No notifications found"}
            </h3>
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
