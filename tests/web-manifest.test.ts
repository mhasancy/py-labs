import { describe, expect, it } from "vite-plus/test";
import { readFileSync } from "node:fs";
import manifest from "@/app/manifest";

describe("web app manifest (WI-13 step 1)", () => {
  const value = manifest();
  it("installs as PyLabs, full screen at the home page", () => {
    expect(value).toMatchObject({ name: "PyLabs", short_name: "PyLabs", start_url: "/", scope: "/", display: "standalone" });
    expect(value.icons?.[0]).toMatchObject({ src: "/icon.svg", type: "image/svg+xml" });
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
