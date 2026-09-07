import type { Metadata } from "next";
import { currentUser } from "@/lib/session";
import {
  getUserNotificationFeed,
  getPublicNotifications,
  ensureVersionNotification,
} from "@/lib/queries";
import { getLatestRelease } from "@/lib/version";
import { NotificationsPageClient } from "@/components/notifications-page-client";

export const metadata: Metadata = {
  title: "Notifications · PyLabs",
  description:
    "View all system updates, version release logs, alerts, and feedback solutions.",
};

export default async function NotificationsPage({
  searchParams,
}: {
  searchParams?: Promise<{ id?: string }>;
}) {
  const user = await currentUser();
  const params = searchParams ? await searchParams : undefined;
  const rawId = params?.id ? Number(params.id) : undefined;
  const selectedId = rawId && Number.isInteger(rawId) ? rawId : undefined;

  let notifications = [];
  let unreadCount = 0;

  if (user) {
    try {
      await ensureVersionNotification(getLatestRelease());
      const feed = await getUserNotificationFeed(user.id, 100);
      notifications = feed.notifications;
      unreadCount = feed.unreadCount;
    } catch {
      const feed = await getUserNotificationFeed(user.id, 100).catch(() => ({
        notifications: [],
        unreadCount: 0,
      }));
      notifications = feed.notifications;
      unreadCount = feed.unreadCount;
    }
  } else {
    notifications = await getPublicNotifications(50).catch(() => []);
  }

  return (
    <NotificationsPageClient
      initialNotifications={notifications}
      initialUnreadCount={unreadCount}
      selectedId={selectedId}
      isSignedIn={Boolean(user)}
    />
  );
}
