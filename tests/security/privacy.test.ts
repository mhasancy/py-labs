import { describe, expect, it, vi } from "vite-plus/test";
import { feedbackRoute, feedbackTelemetry, normalizeFeedbackMessage, sanitizeFeedbackScreenshot } from "../../src/lib/feedback-validation";
import { remainingUnread, safeNotificationLink } from "../../src/lib/notification-validation";
vi.mock("server-only", () => ({}));

function jpeg(metadata = "GPS secret"): string {
  // Minimal structurally valid JPEG stream; parser tests use marker boundaries.
  const bytes = [0xff, 0xd8, 0xff, 0xe1, 0, metadata.length + 2, ...Array.from(metadata).map(c => c.charCodeAt(0)), 0xff, 0xc0, 0, 11, 8, 0, 1, 0, 1, 1, 1, 0x11, 0, 0xff, 0xda, 0, 8, 1, 1, 0, 0, 63, 0, 0, 0xff, 0xd9];
  return `data:image/jpeg;base64,${btoa(String.fromCharCode(...bytes))}`;
}

describe("feedback privacy boundary", () => {
  it("redacts identifiers, location and secrets even when the metadata object forges them", () => {
    const meta = feedbackTelemetry("Mozilla Windows Chrome/100 token=private", { url: "https://pylabs.example/admin/users/alice@example.com?token=secret#recovery", ip: "1.2.3.4", city: "City", timezone: "Asia/Dhaka", userAgent: "secret", viewport: "1280x800", language: "en-GB", screen: "1920x1080" });
    expect(meta).toEqual({ os: "Windows", browser: "Chrome", device: "Desktop", url: "/admin/users/:item", viewport: "1280x800", language: "en-GB" });
    expect(feedbackRoute("javascript:alert(1)")).toBeUndefined();
    expect(feedbackRoute("/learn/private-project/solution?code=secret")).toBe("/learn/:item/:item");
  });
  it("rejects malformed messages and reserved metadata injection", () => {
    for (const value of [null, {}, " ", "a".repeat(2001), "issue<!--SCREENSHOT-->payload", "<!--CLIENT_META--> {} "]) expect(() => normalizeFeedbackMessage(value)).toThrow();
    expect(normalizeFeedbackMessage(" ordinary feedback ")).toBe("ordinary feedback");
  });
  it("strips EXIF/comment metadata and rejects non-JPEG or oversized images", () => {
    const cleaned = sanitizeFeedbackScreenshot(jpeg())!;
    expect(atob(cleaned.slice(23))).not.toContain("GPS secret");
    expect(sanitizeFeedbackScreenshot(cleaned)).toBe(cleaned);
    for (const image of ["data:image/svg+xml;base64,PHN2Zz4=", "data:image/jpeg;base64,/9g=", "data:image/jpeg;base64," + "A".repeat(600000), { image: "no" }]) expect(() => sanitizeFeedbackScreenshot(image)).toThrow();
  });
  it("rejects truncated scans, huge dimensions, and malformed segment lengths", () => {
    const bytes = Uint8Array.from(atob(jpeg("").slice(23)), c => c.charCodeAt(0));
    const dataUrl = (data: Uint8Array) => `data:image/jpeg;base64,${btoa(String.fromCharCode(...data))}`;
    expect(() => sanitizeFeedbackScreenshot(dataUrl(bytes.slice(0, -2)))).toThrow();
    const oversized = bytes.slice(); oversized[11] = 255; oversized[12] = 255;
    expect(() => sanitizeFeedbackScreenshot(dataUrl(oversized))).toThrow();
    const badLength = bytes.slice(); badLength[4] = 255;
    expect(() => sanitizeFeedbackScreenshot(dataUrl(badLength))).toThrow();
  });
});

describe("notification boundary", () => {
  it("rejects executable and credential-bearing links", () => {
    for (const link of ["javascript:alert(1)", "//evil.example", "/\\evil.example", "https://user:password@evil.example", "data:text/html,hi", "https://example.test/\nsecret"]) expect(() => safeNotificationLink(link)).toThrow();
    expect(safeNotificationLink("/dashboard?tab=course")).toBe("/dashboard?tab=course");
    expect(safeNotificationLink("https://docs.example.test/learn")).toBe("https://docs.example.test/learn");
  });
  it("keeps older unread notices counted and deducts each acknowledged item once", () => {
    const items = [{ id: 1, isRead: false }, { id: 2, isRead: true }];
    expect(remainingUnread(101, items, [], [], false, false)).toBe(101);
    expect(remainingUnread(101, items, [1], [1, 2], false, false)).toBe(100);
    expect(remainingUnread(101, items, [], [], true, false)).toBe(0);
  });
});
