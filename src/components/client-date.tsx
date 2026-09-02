"use client";

import { useSyncExternalStore } from "react";
import { formatDateTime } from "@/lib/date";

export { formatDateTime };

const emptySubscribe = () => () => {};
function useIsClient() {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
}

export type ClientDateProps = {
  stamp: number | null | undefined;
  fallback?: string;
  prefix?: string;
  suffix?: string;
  showTime?: boolean;
  className?: string;
};

/**
 * Formats a UNIX timestamp using browser's local timezone.
 */
function formatBrowserDateTime(
  stamp: number | null | undefined,
  fallback = "Never",
  showTime = true,
): string {
  if (!stamp) return fallback;
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
      ...(showTime
        ? {
            hour: "numeric",
            minute: "2-digit",
            timeZoneName: "short",
          }
        : {}),
    }).format(new Date(stamp));
  } catch {
    return new Date(stamp).toLocaleString();
  }
}

/**
 * Client-rendered time component that guarantees timestamps always reflect
 * the visitor's browser timezone (e.g., GMT+6) without hydration warnings.
 */
export function ClientDate({
  stamp,
  fallback = "Never",
  prefix = "",
  suffix = "",
  showTime = true,
  className,
}: ClientDateProps) {
  const isClient = useIsClient();

  if (!stamp) {
    return <span className={className}>{fallback}</span>;
  }

  // Server render uses Asia/Dhaka (GMT+6), client render uses browser timezone
  const displayText = isClient
    ? `${prefix}${formatBrowserDateTime(stamp, fallback, showTime)}${suffix}`
    : `${prefix}${formatDateTime(stamp, fallback, showTime)}${suffix}`;

  return (
    <time
      dateTime={new Date(stamp).toISOString()}
      suppressHydrationWarning
      className={className}
    >
      {displayText}
    </time>
  );
}
