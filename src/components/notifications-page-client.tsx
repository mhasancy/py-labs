"use client";

import { useState, useTransition, useEffect, useRef } from "react";
import Link from "next/link";
import {
  Bell,
  Check,
  CheckCheck,
  ExternalLink,
  Sparkles,
  Info,
  AlertTriangle,
  MessageSquare,
  Trash2,
  ArrowLeft,
  Filter,
  Eye,
  LogIn,
} from "lucide-react";
import { Button, ButtonLink } from "@/components/ui";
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
      case "feature":
        return {
          icon: <Sparkles size={14} className="text-primary-text" />,
          label: type === "feature" ? "New Feature" : "System Update",
          badgeClass: "bg-primary-subtle text-primary-text border-primary-border",
        };
      case "alert":
        return {
          icon: <AlertTriangle size={14} className="text-warning-text" />,
          label: "Notice",
          badgeClass: "bg-warning-subtle text-warning-text border-warning-border",
        };
      case "feedback_reply":
        return {
          icon: <MessageSquare size={14} className="text-success-text" />,
          label: "Feedback Solution",
          badgeClass: "bg-success-subtle text-success-text border-success-border",
        };
      default:
        return {
          icon: <Info size={14} className="text-muted-foreground" />,
          label: "Announcement",
          badgeClass: "bg-muted text-muted-foreground border-border",
        };
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <p role="status" aria-live="polite" className="sr-only">{status}</p>
      <p role="alert" className="mb-3 text-sm text-danger-text">{mutationError}</p>
      {/* Back Link & Header */}
      <div className="mb-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors mb-3"
        >
          <ArrowLeft size={14} />
          <span>Back to Home</span>
        </Link>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-primary-border bg-primary-subtle px-3 py-1 text-xs font-bold text-primary-text mb-2">
              <Bell size={13} />
              <span>Notification Center</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
              All Notifications
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Full log of updates, new features, system notices, and feedback solutions.
            </p>
          </div>

          {/* Quick Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            {unreadCount > 0 && isSignedIn ? (
              <Button
                variant="outline"
                type="button"
                onClick={handleMarkAllRead}
                disabled={isPending}
                data-testid="button-mark-all-read-page"
              >
                <CheckCheck size={14} className="text-primary-text" />
                <span>Mark all as read</span>
              </Button>
            ) : null}

            {notifications.length > 0 && isSignedIn ? (
              <Button
                variant="danger-outline"
                type="button"
                onClick={handleClearAll}
                disabled={isPending}
                data-testid="button-clear-all-page"
              >
                <Trash2 size={13} />
                <span>Clear all</span>
              </Button>
            ) : null}
          </div>
        </div>
      </div>

      {/* Guest Banner */}
      {!isSignedIn ? (
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-primary-border bg-primary-subtle p-4 text-xs text-muted-foreground">
          <div>
            <span className="font-semibold text-foreground">Browsing public announcements.</span>{" "}
            Sign in to receive personalized alerts and notifications about your feedback solutions.
          </div>
          <ButtonLink
            href="/signin?next=/notifications"
            size="sm"
            className="shrink-0"
          >
            <LogIn size={13} />
            <span>Sign in</span>
          </ButtonLink>
        </div>
      ) : null}

      {/* Filter Tabs */}
      <div className="mb-6 flex items-center justify-between border-b border-border pb-3">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            aria-pressed={filter === "all"}
            onClick={() => setFilter("all")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
              filter === "all"
                ? "border border-primary bg-primary text-primary-foreground shadow-xs"
                : "border border-border bg-card text-muted-foreground hover:border-primary-border hover:bg-accent hover:text-foreground shadow-2xs"
            }`}
            data-testid="tab-filter-all"
          >
            <span>All</span>
            <span
              className={`rounded-full px-1.5 text-3xs ${
                filter === "all" ? "bg-primary-foreground text-primary-foreground font-bold" : "bg-muted text-muted-foreground"
              }`}
            >
              {notifications.length}
            </span>
          </Button>

          <Button
            type="button"
            aria-pressed={filter === "unread"}
            onClick={() => setFilter("unread")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
              filter === "unread"
                ? "border border-primary bg-primary text-primary-foreground shadow-xs"
                : "border border-border bg-card text-muted-foreground hover:border-primary-border hover:bg-accent hover:text-foreground shadow-2xs"
            }`}
            data-testid="tab-filter-unread"
          >
            <span>Unread</span>
            {unreadCount > 0 ? (
              <span
                className={`rounded-full px-1.5 text-3xs ${
                  filter === "unread" ? "bg-primary-foreground text-primary-foreground font-bold" : "bg-primary-subtle text-primary-text"
                }`}
              >
                {unreadCount}
              </span>
            ) : null}
          </Button>
        </div>

        <div className="text-xs text-muted-foreground">
          Showing {filteredNotifications.length} notification
          {filteredNotifications.length === 1 ? "" : "s"}
        </div>
      </div>

      {/* Notifications List */}
      <div className="space-y-4">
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
                className={`group relative overflow-hidden rounded-2xl border p-5 sm:p-6 transition-all duration-200 ${
                  isHighlighted
                    ? "border-primary bg-primary-subtle ring-2 ring-primary-border shadow-lg"
                    : !item.isRead
                    ? "border-border bg-card shadow-sm hover:border-border"
                    : "border-border-subtle bg-card opacity-90 hover:opacity-100 hover:border-border"
                }`}
              >
                {/* Highlight banner if opened via link */}
                {isHighlighted ? (
                  <div className="mb-3 inline-flex items-center gap-1.5 rounded-md bg-primary-subtle px-2.5 py-1 text-2xs font-bold text-primary-text">
                    <Eye size={13} />
                    <span>Selected Notification</span>
                  </div>
                ) : null}

                {/* Card Header */}
                <div className="flex flex-wrap items-start justify-between gap-2.5 mb-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-semibold ${badge.badgeClass}`}
                    >
                      {badge.icon}
                      <span>{badge.label}</span>
                    </span>

                    {item.version ? (
                      <span className="rounded-md border border-border bg-muted px-2 py-0.5 text-2xs font-mono text-muted-foreground">
                        {item.version}
                      </span>
                    ) : null}

                    {!item.isRead ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-primary-subtle px-2 py-0.5 text-3xs font-bold text-primary-text">
                        <span className="size-1.5 rounded-full bg-primary animate-pulse" />
                        Unread
                      </span>
                    ) : null}
                  </div>

                  <ClientDate
                    stamp={item.createdAt}
                    className="text-xs text-muted-foreground tabular-nums"
                  />
                </div>

                {/* Title */}
                <h2 className="text-base sm:text-lg font-bold text-foreground mb-2">
                  {item.title}
                </h2>

                {/* Full Message Body */}
                <div className="text-sm text-foreground leading-relaxed whitespace-pre-wrap break-words mb-4">
                  {item.message}
                </div>

                {/* Card Footer Actions */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-border-subtle">
                  <div className="flex items-center gap-2">
                    {item.link && !item.link.startsWith("/logs") ? (
                      <ButtonLink
                        href={item.link}
                        size="sm"
                        onClick={() => {
                          if (!item.isRead && isSignedIn) handleMarkRead(item.id);
                        }}
                        data-testid={`link-card-action-${item.id}`}
                      >
                        <span>Open Link</span>
                        <ExternalLink size={12} />
                      </ButtonLink>
                    ) : null}
                  </div>

                  {isSignedIn ? (
                    <div className="flex items-center gap-2 ml-auto">
                      {!item.isRead ? (
                        <Button
                          variant="outline"
                          size="sm"
                          type="button"
                          disabled={isPending}
                          onClick={() => handleMarkRead(item.id)}
                          title="Mark as read"
                          data-testid={`btn-mark-read-${item.id}`}
                        >
                          <Check size={12} />
                          <span>Mark read</span>
                        </Button>
                      ) : null}

                      <Button
                        variant="danger-outline"
                        size="sm"
                        type="button"
                        disabled={isPending}
                        onClick={() => handleClear(item.id)}
                        title="Clear notification"
                        data-testid={`btn-clear-${item.id}`}
                      >
                        <Trash2 size={12} />
                        <span>Clear</span>
                      </Button>
                    </div>
                  ) : null}
                </div>
              </div>
            );
          })
        ) : (
          <div className="rounded-2xl border border-dashed border-border p-12 text-center">
            <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
              <Bell size={24} />
            </div>
            <h3 className="mt-4 text-base font-semibold text-foreground">
              {filter === "unread"
                ? "No unread notifications"
                : "No notifications found"}
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {filter === "unread"
                ? (unreadCount > 0 ? "Older unread notifications remain outside this page. Use Mark all as read to acknowledge them." : "You are caught up.")
                : "You don't have any notifications at the moment."}
            </p>
            {filter === "unread" && notifications.length > 0 ? (
              <Button
                variant="outline"
                size="sm"
                type="button"
                onClick={() => setFilter("all")}
                className="mt-4"
              >
                <Filter size={13} />
                <span>Show all notifications</span>
              </Button>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
