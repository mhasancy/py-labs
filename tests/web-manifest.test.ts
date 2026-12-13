import { describe, expect, it } from "vite-plus/test";
import { existsSync, readFileSync } from "node:fs";

type Manifest = { name: string; short_name: string; start_url: string; scope: string; display: string; background_color: string; theme_color: string; icons?: { src: string; sizes: string; type: string }[] };

describe("web app manifest (WI-13 step 1)", () => {
  const value = JSON.parse(readFileSync("public/manifest.webmanifest", "utf8")) as Manifest;
  it("is a static file the Worker never renders, linked from the root layout", () => {
    expect(existsSync("src/app/manifest.ts")).toBe(false);
    expect(readFileSync("src/app/layout.tsx", "utf8")).toContain('manifest: "/manifest.webmanifest"');
  });
  it("installs as PyLabs, full screen at the home page", () => {
    expect(value).toMatchObject({ name: "PyLabs", short_name: "PyLabs", start_url: "/", scope: "/", display: "standalone" });
    expect(value.icons?.[0]).toMatchObject({ src: "/icon.svg", type: "image/svg+xml" });
  });
  it("lists 192 and 512 PNG icons that exist in public/ with the stated size", () => {
    for (const size of [192, 512]) {
      const icon = value.icons?.find((entry) => entry.src === `/icon-${size}.png`);
      expect(icon).toMatchObject({ sizes: `${size}x${size}`, type: "image/png" });
      const file = `public/icon-${size}.png`;
      expect(existsSync(file)).toBe(true);
      const bytes = readFileSync(file);
      expect(bytes.subarray(1, 4).toString("ascii")).toBe("PNG");
      expect(bytes.readUInt32BE(16)).toBe(size);
      expect(bytes.readUInt32BE(20)).toBe(size);
    }
  });
  it("uses the --background token value, the same as the theme-color meta tag", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    const light = /:root\s*{[^}]*--background:\s*(#[0-9a-f]{6})/i.exec(css)?.[1];
    expect(value.background_color).toBe(light);
    expect(value.theme_color).toBe(light);
  });
  it("adds no service worker yet", () => {
    expect(JSON.stringify(value)).not.toContain("serviceworker");
  });
});
