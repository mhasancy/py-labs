/**
 * Coarse device labels from a User-Agent (and optional Client Hints), for the
 * Active Logins & Sessions list and feedback telemetry. Only these labels are
 * stored, never the raw header. Everything is bounded and falls back to a
 * plain word, so a forged header can at worst show a wrong label.
 */
export type DeviceType = "Desktop" | "Mobile" | "Tablet";

export type DeviceInfo = {
  /** A readable device name, for example "iPhone", "Pixel 8" or "Windows PC". */
  name: string;
  type: DeviceType;
  /** Operating system, with a major version when the header gives one: "Android 14". */
  os: string;
  browser: string;
};

const MAX_UA = 512;
const MAX_LABEL = 40;

/** Keeps printable ASCII only and bounds the length. */
function clean(value: string): string {
  return value.replace(/[^\x20-\x7e]/g, "").replace(/\s+/g, " ").trim().slice(0, MAX_LABEL);
}

/** A Client Hint value is a quoted string, such as `"Windows"`. */
function hint(value: string | null | undefined): string {
  return clean((value ?? "").replace(/^"|"$/g, ""));
}

export function osFamily(userAgent: string, platformHint?: string | null): string {
  const ua = userAgent.slice(0, MAX_UA);
  if (/windows phone/i.test(ua)) return "Windows Phone";
  if (/windows/i.test(ua)) return "Windows";
  if (/android/i.test(ua)) return "Android";
  if (/iphone|ipad|ipod/i.test(ua)) return /ipad/i.test(ua) ? "iPadOS" : "iOS";
  if (/cros/i.test(ua)) return "ChromeOS";
  if (/macintosh|mac os x/i.test(ua)) return "macOS";
  if (/linux/i.test(ua)) return "Linux";
  const platform = hint(platformHint);
  if (/^windows$/i.test(platform)) return "Windows";
  if (/^macos$/i.test(platform)) return "macOS";
  if (/^android$/i.test(platform)) return "Android";
  if (/^(ios|ipados)$/i.test(platform)) return "iOS";
  if (/^chrome ?os$/i.test(platform)) return "ChromeOS";
  if (/^linux$/i.test(platform)) return "Linux";
  return "Other";
}

function osWithVersion(ua: string, family: string): string {
  if (family === "Android") {
    const version = /android (\d{1,2})/i.exec(ua)?.[1];
    return version ? `Android ${version}` : "Android";
  }
  if (family === "iOS" || family === "iPadOS") {
    const version = /os (\d{1,2})[_.](\d{1,2})/i.exec(ua);
    return version ? `${family} ${version[1]}.${version[2]}` : family;
  }
  return family;
}

export function browserName(userAgent: string): string {
  const ua = userAgent.slice(0, MAX_UA);
  if (/edg(e|a|ios)?\//i.test(ua)) return "Edge";
  if (/opr\/|opera/i.test(ua)) return "Opera";
  if (/samsungbrowser/i.test(ua)) return "Samsung Internet";
  if (/firefox|fxios/i.test(ua)) return "Firefox";
  if (/chrome|crios|chromium/i.test(ua)) return "Chrome";
  if (/safari/i.test(ua)) return "Safari";
  return "Other";
}

export function deviceType(userAgent: string, mobileHint?: string | null): DeviceType {
  const ua = userAgent.slice(0, MAX_UA);
  if (/ipad|tablet|kindle|silk/i.test(ua) || (/android/i.test(ua) && !/mobile/i.test(ua))) return "Tablet";
  if (/mobi|iphone|ipod|android/i.test(ua) || mobileHint === "?1") return "Mobile";
  return "Desktop";
}

/** The Android model from `Android 14; Pixel 8)`; Chrome's reduced "K" is no model. */
function androidModel(ua: string, modelHint?: string | null): string | undefined {
  const fromHint = hint(modelHint);
  if (fromHint) return fromHint;
  const model = /android [\d.]+; (?:[a-z]{2}[-_][a-z]{2}; )?([^;)]+?)(?: build\/[^;)]*)?\)/i.exec(ua)?.[1];
  const cleaned = model ? clean(model) : "";
  return cleaned && cleaned !== "K" && !/^(mobile|tablet|linux)$/i.test(cleaned) ? cleaned : undefined;
}

function deviceName(ua: string, os: string, type: DeviceType, modelHint?: string | null): string {
  if (/iphone/i.test(ua)) return "iPhone";
  if (/ipad/i.test(ua)) return "iPad";
  if (/ipod/i.test(ua)) return "iPod";
  if (os === "Android") return androidModel(ua, modelHint) ?? (type === "Tablet" ? "Android tablet" : "Android phone");
  if (os === "macOS") return "Mac";
  if (os === "Windows") return "Windows PC";
  if (os === "ChromeOS") return "Chromebook";
  if (os === "Linux") return "Linux PC";
  return type === "Desktop" ? "Computer" : type === "Tablet" ? "Tablet" : "Phone";
}

/** Device labels for one request. Every field is a short, printable label. */
export function describeDevice(
  userAgent: string | null | undefined,
  hints: { platform?: string | null; mobile?: string | null; model?: string | null } = {},
): DeviceInfo {
  const ua = (userAgent ?? "").slice(0, MAX_UA);
  const family = osFamily(ua, hints.platform);
  const type = deviceType(ua, hints.mobile);
  return {
    name: clean(deviceName(ua, family, type, hints.model)) || "Unknown device",
    type,
    os: clean(osWithVersion(ua, family)) || "Other",
    browser: browserName(ua),
  };
}
