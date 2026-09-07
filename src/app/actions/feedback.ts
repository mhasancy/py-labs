"use server";

import { getDb } from "@/db/client";
import { feedback } from "@/db/schema";
import { currentUser, requireAdmin } from "@/lib/session";
import { deleteFeedbackItem } from "@/lib/queries";
import { revalidatePath } from "next/cache";

import { headers } from "next/headers";

export type FeedbackClientMeta = {
  url?: string;
  screen?: string;
  viewport?: string;
  language?: string;
  timezone?: string;
  platform?: string;
};

export type FeedbackTelemetry = {
  ip: string;
  country?: string;
  city?: string;
  region?: string;
  timezone?: string;
  os: string;
  browser: string;
  device: string;
  screen?: string;
  viewport?: string;
  url?: string;
  language?: string;
  platform?: string;
  userAgent?: string;
};

function parseUserAgent(ua: string | undefined): { os: string; browser: string; device: string } {
  if (!ua) return { os: "Unknown OS", browser: "Unknown Browser", device: "Desktop" };

  let os = "Unknown OS";
  if (/windows phone/i.test(ua)) os = "Windows Phone";
  else if (/windows nt 10/i.test(ua)) os = "Windows 10/11";
  else if (/windows nt 6\.3/i.test(ua)) os = "Windows 8.1";
  else if (/windows nt 6\.2/i.test(ua)) os = "Windows 8";
  else if (/windows nt 6\.1/i.test(ua)) os = "Windows 7";
  else if (/win/i.test(ua)) os = "Windows";
  else if (/android/i.test(ua)) {
    const v = ua.match(/android\s+([\d.]+)/i);
    os = v ? `Android ${v[1]}` : "Android";
  } else if (/iphone/i.test(ua)) {
    const v = ua.match(/os\s+([\d_]+)/i);
    os = v ? `iOS ${v[1].replace(/_/g, ".")}` : "iOS";
  } else if (/ipad/i.test(ua)) {
    const v = ua.match(/os\s+([\d_]+)/i);
    os = v ? `iPadOS ${v[1].replace(/_/g, ".")}` : "iPadOS";
  } else if (/macintosh|mac os x/i.test(ua)) {
    const v = ua.match(/mac os x\s+([\d_]+)/i);
    os = v ? `macOS ${v[1].replace(/_/g, ".")}` : "macOS";
  } else if (/cros/i.test(ua)) os = "ChromeOS";
  else if (/linux/i.test(ua)) os = "Linux";

  let browser = "Unknown Browser";
  if (/edg([ea]|ios)?\/([\d.]+)/i.test(ua)) {
    const v = ua.match(/edg([ea]|ios)?\/([\d.]+)/i);
    browser = v ? `Edge ${v[2].split(".")[0]}` : "Edge";
  } else if (/opr\/([\d.]+)|opera/i.test(ua)) {
    const v = ua.match(/opr\/([\d.]+)/i);
    browser = v ? `Opera ${v[1].split(".")[0]}` : "Opera";
  } else if (/chrome|crios/i.test(ua) && !/edg/i.test(ua)) {
    const v = ua.match(/(?:chrome|crios)\/([\d.]+)/i);
    browser = v ? `Chrome ${v[1].split(".")[0]}` : "Chrome";
  } else if (/safari/i.test(ua) && !/chrome|crios/i.test(ua)) {
    const v = ua.match(/version\/([\d.]+)/i);
    browser = v ? `Safari ${v[1].split(".")[0]}` : "Safari";
  } else if (/firefox|fxios/i.test(ua)) {
    const v = ua.match(/(?:firefox|fxios)\/([\d.]+)/i);
    browser = v ? `Firefox ${v[1].split(".")[0]}` : "Firefox";
  }

  let device = "Desktop";
  if (/mobile/i.test(ua) || /iphone|ipod|android.*mobile/i.test(ua)) device = "Mobile";
  else if (/ipad|tablet|android(?!.*mobile)/i.test(ua)) device = "Tablet";

  return { os, browser, device };
}

import { checkFeedbackRateLimit } from "@/lib/rate-limit";

export async function submitFeedback(
  message: string,
  screenshot?: string,
  clientMeta?: FeedbackClientMeta,
): Promise<void> {
  const trimmed = message.trim();
  if (!trimmed || trimmed.length > 2000) return;

  const user = await currentUser();
  const headerList = await headers();

  const ip =
    headerList.get("cf-connecting-ip") ||
    headerList.get("x-real-ip") ||
    headerList.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "127.0.0.1";

  const feedbackRate = checkFeedbackRateLimit(user ? `user:${user.id}` : `ip:${ip}`);
  if (!feedbackRate.allowed) return;

  const country = headerList.get("cf-ipcountry") || undefined;
  const city = headerList.get("cf-ipcity") || undefined;
  const region = headerList.get("cf-region") || undefined;
  const userAgent = headerList.get("user-agent") || undefined;

  const { os, browser, device } = parseUserAgent(userAgent);

  const telemetry: FeedbackTelemetry = {
    ip,
    country: country && country !== "XX" ? country : undefined,
    city: city ? decodeURIComponent(city) : undefined,
    region: region ? decodeURIComponent(region) : undefined,
    timezone: clientMeta?.timezone || headerList.get("cf-timezone") || undefined,
    os,
    browser,
    device,
    screen: clientMeta?.screen,
    viewport: clientMeta?.viewport,
    url: clientMeta?.url,
    language: clientMeta?.language,
    platform: clientMeta?.platform,
    userAgent,
  };

  let finalMessage = trimmed;
  finalMessage += `\n\n<!--CLIENT_META-->\n${JSON.stringify(telemetry)}\n<!--/CLIENT_META-->`;

  if (screenshot && screenshot.startsWith("data:image/")) {
    // Keep screenshot payload under 600KB
    if (screenshot.length <= 600000) {
      finalMessage += `\n\n<!--SCREENSHOT-->\n${screenshot}`;
    }
  }

  await (await getDb()).insert(feedback)
    .values({
      userId: user?.id ?? null,
      message: finalMessage,
      createdAt: Date.now(),
    })
    .run();
}

export async function removeFeedback(id: number): Promise<{ ok: boolean }> {
  try {
    await requireAdmin();
    await deleteFeedbackItem(id);
    revalidatePath("/admin");
    revalidatePath("/admin/feedback");
    return { ok: true };
  } catch {
    return { ok: false };
  }
}
