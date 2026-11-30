"use client";

import { useEffect, useState } from "react";
import { BellTrigger } from "@/components/notification-bell-trigger";
import { OnIntent } from "@/components/on-intent";
import type { NotificationBellProps } from "@/components/notification-panel";

const load = () => import("./notification-panel").then((module) => module.NotificationPanel);

/**
 * The header's bell. Its popover loads when it is reached for, or when another
 * tab says the notifications changed.
 */
export function NotificationBell(props: NotificationBellProps) {
  const [stale, setStale] = useState(false);

  useEffect(() => {
    let channel: BroadcastChannel | null = null;
    try {
      channel = new BroadcastChannel("pylabs_notifications");
      channel.onmessage = (event) => {
        if (event.data === "sync") setStale(true);
      };
    } catch {
      // BroadcastChannel unavailable
    }
    return () => channel?.close();
  }, []);

  return (
    <OnIntent load={load} props={{ ...props, stale }} when={stale}>
      <BellTrigger unread={props.initialUnreadCount} />
    </OnIntent>
  );
}
