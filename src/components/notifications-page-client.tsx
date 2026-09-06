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
import { ClientDate } from "@/components/client-date";
import {
  markNotificationReadAction,
  markAllNotificationsReadAction,
  clearNotificationAction,
  clearAllNotificationsAction,
} from "@/app/actions/notifications";
import type { NotificationItem } from "@/lib/queries";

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
  const [readIds, setReadIds] = useState<number[]>(() =>
    selectedId && isSignedIn ? [selectedId] : [],
  );
  const [clearedIds, setClearedIds] = useState<number[]>([]);
  const [markedAllRead, setMarkedAllRead] = useState(false);
  const [clearedAll, setClearedAll] = useState(false);
  const [isPending, startTransition] = useTransition();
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

  const localUnreadCount = notifications.filter((n) => !n.isRead).length;
  const unreadCount = markedAllRead || clearedAll
    ? 0
    : Math.min(localUnreadCount, Math.max(0, initialUnreadCount));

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
      void markNotificationReadAction(selectedId);
    }
  }, [selectedId, isSignedIn]);

  const handleMarkRead = (id: number) => {
    setReadIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    startTransition(async () => {
      await markNotificationReadAction(id);
    });
  };

  const handleMarkAllRead = () => {
    setMarkedAllRead(true);
    startTransition(async () => {
      await markAllNotificationsReadAction();
    });
  };

  const handleClear = (id: number) => {
    setClearedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    startTransition(async () => {
      await clearNotificationAction(id);
    });
  };

  const handleClearAll = () => {
    setClearedAll(true);
    startTransition(async () => {
      await clearAllNotificationsAction();
    });
  };

  const getTypeBadge = (type: string) => {
    switch (type) {
      case "update":
      case "feature":
        return {
          icon: <Sparkles size={14} className="text-primary" />,
          label: type === "feature" ? "New Feature" : "System Update",
          badgeClass: "bg-primary/10 text-primary border-primary/25",
        };
      case "alert":
        return {
          icon: <AlertTriangle size={14} className="text-warn" />,
          label: "Notice",
          badgeClass: "bg-warn/10 text-warn border-warn/25",
        };
      case "feedback_reply":
        return {
          icon: <MessageSquare size={14} className="text-good" />,
          label: "Feedback Solution",
          badgeClass: "bg-good/10 text-good border-good/25",
        };
      default:
        return {
          icon: <Info size={14} className="text-muted-fg" />,
          label: "Announcement",
          badgeClass: "bg-muted text-muted-fg border-border",
        };
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Back Link & Header */}
      <div className="mb-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-fg hover:text-fg transition-colors mb-3"
        >
          <ArrowLeft size={14} />
          <span>Back to Home</span>
        </Link>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-bold text-primary mb-2">
              <Bell size={13} />
              <span>Notification Center</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-fg">
              All Notifications
            </h1>
            <p className="mt-1 text-sm text-muted-fg">
              Full log of updates, new features, system notices, and feedback solutions.
            </p>
          </div>

          {/* Quick Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            {unreadCount > 0 && isSignedIn ? (
              <button
                type="button"
                onClick={handleMarkAllRead}
                disabled={isPending}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold text-fg transition-all hover:bg-bg-subtle hover:border-border/80 shadow-sm"
                data-testid="button-mark-all-read-page"
              >
                <CheckCheck size={14} className="text-primary" />
                <span>Mark all as read</span>
              </button>
            ) : null}

            {notifications.length > 0 && isSignedIn ? (
              <button
                type="button"
                onClick={handleClearAll}
                disabled={isPending}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold text-muted-fg transition-all hover:bg-bad/10 hover:text-bad hover:border-bad/30 shadow-sm"
                data-testid="button-clear-all-page"
              >
                <Trash2 size={13} />
                <span>Clear all</span>
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {/* Guest Banner */}
      {!isSignedIn ? (
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-primary/20 bg-primary/5 p-4 text-xs text-muted-fg">
          <div>
            <span className="font-semibold text-fg">Browsing public announcements.</span>{" "}
            Sign in to receive personalized alerts and notifications about your feedback solutions.
          </div>
          <Link
            href="/signin?next=/notifications"
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-fg hover:opacity-90 transition-opacity shrink-0"
          >
            <LogIn size={13} />
            <span>Sign in</span>
          </Link>
        </div>
      ) : null}

      {/* Filter Tabs */}
      <div className="mb-6 flex items-center justify-between border-b border-border/80 pb-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
              filter === "all"
                ? "bg-primary text-primary-fg shadow-sm"
                : "text-muted-fg hover:bg-bg-subtle hover:text-fg"
            }`}
            data-testid="tab-filter-all"
          >
            <span>All</span>
            <span
              className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                filter === "all" ? "bg-primary-fg/20 text-primary-fg font-bold" : "bg-muted text-muted-fg"
              }`}
            >
              {notifications.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setFilter("unread")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
              filter === "unread"
                ? "bg-primary text-primary-fg shadow-sm"
                : "text-muted-fg hover:bg-bg-subtle hover:text-fg"
            }`}
            data-testid="tab-filter-unread"
          >
            <span>Unread</span>
            {unreadCount > 0 ? (
              <span
                className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                  filter === "unread" ? "bg-primary-fg/20 text-primary-fg font-bold" : "bg-primary/20 text-primary"
                }`}
              >
                {unreadCount}
              </span>
            ) : null}
          </button>
        </div>

        <div className="text-xs text-muted-fg">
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
                    ? "border-primary bg-primary/5 ring-2 ring-primary/40 shadow-lg"
                    : !item.isRead
                    ? "border-border/90 bg-card shadow-sm hover:border-border"
                    : "border-border/60 bg-card/60 opacity-90 hover:opacity-100 hover:border-border"
                }`}
              >
                {/* Highlight banner if opened via link */}
                {isHighlighted ? (
                  <div className="mb-3 inline-flex items-center gap-1.5 rounded-md bg-primary/20 px-2.5 py-1 text-[11px] font-bold text-primary">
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
                      <span className="rounded-md border border-border bg-bg-subtle px-2 py-0.5 text-[11px] font-mono text-muted-fg">
                        {item.version}
                      </span>
                    ) : null}

                    {!item.isRead ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-bold text-primary">
                        <span className="size-1.5 rounded-full bg-primary animate-pulse" />
                        Unread
                      </span>
                    ) : null}
                  </div>

                  <ClientDate
                    stamp={item.createdAt}
                    className="text-xs text-muted-fg tabular-nums"
                  />
                </div>

                {/* Title */}
                <h2 className="text-base sm:text-lg font-bold text-fg mb-2">
                  {item.title}
                </h2>

                {/* Full Message Body */}
                <div className="text-sm text-fg/90 leading-relaxed whitespace-pre-wrap mb-4">
                  {item.message}
                </div>

                {/* Card Footer Actions */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-border/60">
                  <div className="flex items-center gap-2">
                    {item.link ? (
                      <Link
                        href={item.link}
                        onClick={() => {
                          if (!item.isRead && isSignedIn) handleMarkRead(item.id);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-fg hover:opacity-95 shadow-sm transition-all"
                        data-testid={`link-card-action-${item.id}`}
                      >
                        <span>
                          {item.link === "/logs" ? "View Release Logs" : "Open Link"}
                        </span>
                        <ExternalLink size={12} />
                      </Link>
                    ) : null}
                  </div>

                  {isSignedIn ? (
                    <div className="flex items-center gap-2 ml-auto">
                      {!item.isRead ? (
                        <button
                          type="button"
                          onClick={() => handleMarkRead(item.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-border/80 bg-card px-2.5 py-1.5 text-xs font-medium text-muted-fg hover:bg-bg-subtle hover:text-fg transition-colors"
                          title="Mark as read"
                          data-testid={`btn-mark-read-${item.id}`}
                        >
                          <Check size={12} />
                          <span>Mark read</span>
                        </button>
                      ) : null}

                      <button
                        type="button"
                        onClick={() => handleClear(item.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-border/80 bg-card px-2.5 py-1.5 text-xs font-medium text-muted-fg hover:bg-bad/10 hover:text-bad hover:border-bad/30 transition-colors"
                        title="Clear notification"
                        data-testid={`btn-clear-${item.id}`}
                      >
                        <Trash2 size={12} />
                        <span>Clear</span>
                      </button>
                    </div>
                  ) : null}
                </div>
              </div>
            );
          })
        ) : (
          <div className="rounded-2xl border border-dashed border-border p-12 text-center">
            <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-bg-subtle text-muted-fg">
              <Bell size={24} />
            </div>
            <h3 className="mt-4 text-base font-semibold text-fg">
              {filter === "unread"
                ? "No unread notifications"
                : "No notifications found"}
            </h3>
            <p className="mt-1 text-sm text-muted-fg">
              {filter === "unread"
                ? "You are completely caught up!"
                : "You don't have any notifications at the moment."}
            </p>
            {filter === "unread" && notifications.length > 0 ? (
              <button
                type="button"
                onClick={() => setFilter("all")}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary/5 transition-colors"
              >
                <Filter size={13} />
                <span>Show all notifications</span>
              </button>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
