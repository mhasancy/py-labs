/**
 * Shared date/time formatting utilities.
 * Pure TypeScript functions safe to import in both Server and Client Components.
 */

/**
 * Formats a UNIX timestamp (milliseconds) into date + time with timezone.
 * Defaults to Asia/Dhaka (GMT+6) on the server so SSR output immediately matches
 * Bangladesh time (GMT+6), while client rendering can adapt to local browser time.
 */
export function formatDateTime(
  stamp: number | null | undefined,
  fallback = "Never",
  showTime = true,
  timeZone = "Asia/Dhaka",
): string {
  if (!stamp) return fallback;
  try {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      ...(showTime
        ? {
            hour: "numeric",
            minute: "2-digit",
            timeZone,
            timeZoneName: "short",
          }
        : {}),
    }).format(new Date(stamp));
  } catch {
    return new Date(stamp).toLocaleString();
  }
}

export function formatDateOnly(
  stamp: number | null | undefined,
  fallback = "Never",
  timeZone = "Asia/Dhaka",
): string {
  if (!stamp) return fallback;
  try {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone,
    }).format(new Date(stamp));
  } catch {
    return new Date(stamp).toLocaleDateString();
  }
}

export function formatTimeOnly(
  stamp: number | null | undefined,
  timeZone = "Asia/Dhaka",
): string {
  if (!stamp) return "";
  try {
    return new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
      timeZone,
      timeZoneName: "short",
    }).format(new Date(stamp));
  } catch {
    return new Date(stamp).toLocaleTimeString();
  }
}
