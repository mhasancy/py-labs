"use client";

import { useSyncExternalStore } from "react";
import { formatDateTime, formatDateOnly, formatTimeOnly } from "@/lib/date";
import { cn } from "@/lib/utils";

export { formatDateTime, formatDateOnly, formatTimeOnly };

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
  twoLine?: boolean;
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

function formatBrowserDateOnly(
  stamp: number | null | undefined,
  fallback = "Never",
): string {
  if (!stamp) return fallback;
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(new Date(stamp));
  } catch {
    return new Date(stamp).toLocaleDateString();
  }
}

function formatBrowserTimeOnly(
  stamp: number | null | undefined,
): string {
  if (!stamp) return "";
  try {
    return new Intl.DateTimeFormat(undefined, {
      hour: "numeric",
      minute: "2-digit",
      timeZoneName: "short",
    }).format(new Date(stamp));
  } catch {
    return new Date(stamp).toLocaleTimeString();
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
  twoLine = false,
  className,
}: ClientDateProps) {
  const isClient = useIsClient();

  if (!stamp) {
    return <span className={className}>{fallback}</span>;
  }

  if (twoLine) {
    const datePart = isClient
      ? formatBrowserDateOnly(stamp, fallback)
      : formatDateOnly(stamp, fallback);
    const rawTime = isClient
      ? formatBrowserTimeOnly(stamp)
      : formatTimeOnly(stamp);
    const timePart = rawTime
      ? rawTime
          .replace(/GMT([+-]\d+)/, (_, offset) => offset)
          .replace(/\bam\b/g, "AM")
          .replace(/\bpm\b/g, "PM")
          .trim()
      : "";

    return (
      <time
        dateTime={new Date(stamp).toISOString()}
        suppressHydrationWarning
        className={cn("inline-flex flex-col text-left leading-tight", className)}
      >
        {timePart ? (
          <span className="font-medium text-fg/90">
            {prefix}
            {timePart}
          </span>
        ) : null}
        <span className="text-[11px] text-muted-fg">
          {datePart}
          {suffix}
        </span>
      </time>
    );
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

