/** Feedback is diagnostic data, not a general upload endpoint. */
export const FEEDBACK_RETENTION_DAYS = 30;
export const FEEDBACK_MAX_SCREENSHOT_BYTES = 384 * 1024;
export const FEEDBACK_MAX_MESSAGE_CHARS = 2_000;

export type FeedbackClientMeta = { url?: string; screen?: string; viewport?: string; language?: string; timezone?: string; platform?: string };
export type FeedbackTelemetry = {
  os: string;
  browser: string;
  device: string;
  viewport?: string;
  url?: string;
  language?: string;
  ip?: string;
};

/** Keep a route shape only: never persist origin, search, hash, IDs or user slugs. */
export function feedbackRoute(value: unknown): string | undefined {
  if (typeof value !== "string" || value.length > 4096) return undefined;
  try {
    const url = new URL(value, "https://feedback.invalid");
    if (!/^https?:$/.test(url.protocol)) return undefined;
    const safeSegments = new Set([
      "learn", "lesson", "quiz", "practice", "review", "playground", "files",
      "dashboard", "account", "settings", "notifications", "certificate", "privacy",
      "signin", "signup", "recover", "admin", "users", "feedback", "logs",
      "reference", "cheatsheets", "exam", "course", "profile", "help", "terms"
    ]);
    return "/" + url.pathname.split("/").filter(Boolean).slice(0, 5).map((segment) => safeSegments.has(segment) ? segment : ":item").join("/");
  } catch { return undefined; }
}

export function feedbackTelemetry(ua: string | null, value: unknown, ip?: string | null): FeedbackTelemetry {
  const userAgent = (ua ?? "").slice(0, 512);
  const meta = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const os = /android/i.test(userAgent) ? "Android" : /iphone|ipad/i.test(userAgent) ? "iOS" : /windows/i.test(userAgent) ? "Windows" : /macintosh/i.test(userAgent) ? "macOS" : /linux/i.test(userAgent) ? "Linux" : "Other";
  const browser = /edg/i.test(userAgent) ? "Edge" : /firefox|fxios/i.test(userAgent) ? "Firefox" : /chrome|crios/i.test(userAgent) ? "Chrome" : /safari/i.test(userAgent) ? "Safari" : "Other";
  const device = /ipad|tablet/i.test(userAgent) ? "Tablet" : /mobile/i.test(userAgent) ? "Mobile" : "Desktop";
  const viewport = typeof meta.viewport === "string" && /^\d{1,4}x\d{1,4}$/.test(meta.viewport) ? meta.viewport : undefined;
  const language = typeof meta.language === "string" && /^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8}){0,2}$/.test(meta.language) ? meta.language : undefined;
  const route = feedbackRoute(meta.url);
  const safeIp = ip && typeof ip === "string" && ip.trim() ? ip.trim().slice(0, 50) : undefined;
  const result: FeedbackTelemetry = {
    os,
    browser,
    device,
    ...(viewport ? { viewport } : {}),
    ...(language ? { language } : {}),
    ...(route ? { url: route } : {}),
    ...(safeIp ? { ip: safeIp } : {}),
  };
  return result;
}

/**
 * Accept only bounded JPEGs and discard every APP/COM segment (EXIF, GPS,
 * thumbnails, ICC, comments), plus trailing data. No SVG/HTML data URLs.
 * Canvas export on the client removes metadata too, but is not trusted.
 */
export function sanitizeFeedbackScreenshot(value: unknown): string | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value !== "string" || value.length > Math.ceil(FEEDBACK_MAX_SCREENSHOT_BYTES / 3) * 4 + 23 || !/^data:image\/jpeg;base64,[A-Za-z0-9+/]*={0,2}$/.test(value)) throw new Error("Invalid screenshot");
  let bytes: Uint8Array;
  try { bytes = Uint8Array.from(atob(value.slice(23)), c => c.charCodeAt(0)); } catch { throw new Error("Invalid screenshot"); }
  if (bytes.length > FEEDBACK_MAX_SCREENSHOT_BYTES || bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new Error("Invalid screenshot");
  const chunks: Uint8Array[] = [bytes.subarray(0, 2)];
  let offset = 2;
  let dimensions = false;
  let scanned = false;
  let complete = false;
  while (offset < bytes.length) {
    const start = offset;
    if (bytes[offset++] !== 0xff) throw new Error("Invalid screenshot");
    while (bytes[offset] === 0xff) offset++;
    const marker = bytes[offset++];
    if (marker === 0xd9) { chunks.push(bytes.subarray(start, offset)); complete = true; break; }
    if (marker === undefined || marker === 0x00 || marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7)) throw new Error("Invalid screenshot");
    const length = (bytes[offset] << 8) | bytes[offset + 1];
    const end = offset + length;
    if (length < 2 || end > bytes.length) throw new Error("Invalid screenshot");
    if ([0xc0, 0xc1, 0xc2].includes(marker)) {
      if (length < 8) throw new Error("Invalid screenshot");
      const height = (bytes[offset + 3] << 8) | bytes[offset + 4];
      const width = (bytes[offset + 5] << 8) | bytes[offset + 6];
      if (!width || !height || width > 1600 || height > 1600 || width * height > 2_560_000) throw new Error("Screenshot dimensions too large");
      dimensions = true;
    }
    if (!(marker >= 0xe0 && marker <= 0xef) && marker !== 0xfe) chunks.push(bytes.subarray(start, end));
    offset = end;
    if (marker === 0xda) {
      if (!dimensions) throw new Error("Invalid screenshot");
      scanned = true;
      const scanStart = offset;
      while (offset < bytes.length) {
        if (bytes[offset] === 0xff && bytes[offset + 1] !== 0x00 && !(bytes[offset + 1] >= 0xd0 && bytes[offset + 1] <= 0xd7)) break;
        offset += bytes[offset] === 0xff ? 2 : 1;
      }
      chunks.push(bytes.subarray(scanStart, offset));
    }
  }
  if (!complete || !dimensions || !scanned) throw new Error("Invalid screenshot");
  let binary = "";
  for (const chunk of chunks) for (const byte of chunk) binary += String.fromCharCode(byte);
  return `data:image/jpeg;base64,${btoa(binary)}`;
}

export function normalizeFeedbackMessage(value: unknown): string {
  if (typeof value !== "string") throw new Error("Invalid feedback");
  const message = value.trim();
  if (!message || message.length > FEEDBACK_MAX_MESSAGE_CHARS || /<!--[\s\S]*?(?:CLIENT_META|SCREENSHOT)/i.test(message)) throw new Error("Invalid feedback");
  return message;
}
