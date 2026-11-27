import { describe, expect, it } from "vite-plus/test";
import { describeDevice } from "../src/lib/device";

const UA = {
  windowsChrome: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  macSafari: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15",
  iphone: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1",
  ipad: "Mozilla/5.0 (iPad; CPU OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Mobile/15E148 Safari/604.1",
  pixel: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  reduced: "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  samsungTablet: "Mozilla/5.0 (Linux; Android 13; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/23.0 Chrome/115.0.0.0 Safari/537.36",
  linuxFirefox: "Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0",
  chromebook: "Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  edge: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
};

describe("describeDevice", () => {
  it.each([
    [UA.windowsChrome, { name: "Windows PC", type: "Desktop", os: "Windows", browser: "Chrome" }],
    [UA.edge, { name: "Windows PC", type: "Desktop", os: "Windows", browser: "Edge" }],
    [UA.macSafari, { name: "Mac", type: "Desktop", os: "macOS", browser: "Safari" }],
    [UA.iphone, { name: "iPhone", type: "Mobile", os: "iOS 17.4", browser: "Safari" }],
    [UA.ipad, { name: "iPad", type: "Tablet", os: "iPadOS 16.6", browser: "Safari" }],
    [UA.pixel, { name: "Pixel 8", type: "Mobile", os: "Android 14", browser: "Chrome" }],
    [UA.reduced, { name: "Android phone", type: "Mobile", os: "Android 10", browser: "Chrome" }],
    [UA.samsungTablet, { name: "SM-X710", type: "Tablet", os: "Android 13", browser: "Samsung Internet" }],
    [UA.linuxFirefox, { name: "Linux PC", type: "Desktop", os: "Linux", browser: "Firefox" }],
    [UA.chromebook, { name: "Chromebook", type: "Desktop", os: "ChromeOS", browser: "Chrome" }],
  ])("labels %s", (ua, expected) => {
    expect(describeDevice(ua)).toEqual(expected);
  });

  it("uses Client Hints when the User-Agent is reduced", () => {
    expect(describeDevice(UA.reduced, { model: '"Pixel 9"' }).name).toBe("Pixel 9");
    expect(describeDevice("", { platform: '"Windows"' })).toMatchObject({ os: "Windows", name: "Windows PC" });
  });

  it("falls back to plain words and bounds what a forged header can show", () => {
    expect(describeDevice(null)).toEqual({ name: "Computer", type: "Desktop", os: "Other", browser: "Other" });
    const forged = describeDevice(`Mozilla/5.0 (Linux; Android 14; ${"<script>".repeat(20)}) Mobile`);
    expect(forged.name.length).toBeLessThanOrEqual(40);
    expect(forged.name).not.toMatch(/[^\x20-\x7e]/);
  });
});
