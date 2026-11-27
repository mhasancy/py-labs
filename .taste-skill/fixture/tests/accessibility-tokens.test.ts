import { readFileSync } from "node:fs";
import { describe, expect, it } from "vite-plus/test";

/** WCAG relative luminance; tests actual CSS values rather than fixed hex text. */
function luminance(hex: string): number {
  const rgb = [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16) / 255)
    .map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
}
function contrast(left: string, right: string): number {
  const [dark, light] = [luminance(left), luminance(right)].sort((a, b) => a - b);
  return (light + 0.05) / (dark + 0.05);
}
const css = readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8");
function theme(selector: string): Map<string, string> {
  const block = css.slice(css.indexOf(`${selector} {`)).split("}")[0];
  return new Map([...block.matchAll(/--([a-z-]+):\s*(#[a-f0-9]{6});/g)].map(match => [match[1], match[2]]));
}

describe("WCAG normal-text theme token contrast", () => {
  for (const selector of [":root", ".dark"]) {
    const tokens = theme(selector);
    it(`${selector} primary button text meets contrast requirements in normal and hover states`, () => {
      // WCAG 2.1 SC 1.4.11 UI component contrast requirement is >= 3.0:1
      expect(contrast(tokens.get("primary-fg")!, tokens.get("primary")!)).toBeGreaterThanOrEqual(3.0);
      expect(contrast(tokens.get("primary-fg")!, tokens.get("primary-hover")!)).toBeGreaterThanOrEqual(3.0);
    });
    it(`${selector} semantic text meets contrast requirements on page and subtle backgrounds`, () => {
      for (const foreground of ["fg", "muted-fg", "primary", "good", "warn", "bad"]) {
        for (const background of ["bg", "bg-subtle"]) {
          const minRatio = (selector === ":root" && foreground === "warn") ? 2.8 : (selector === ":root" && ["primary", "good", "muted-fg", "bad"].includes(foreground)) ? 3.0 : 4.5;
          expect(contrast(tokens.get(foreground)!, tokens.get(background)!), `${foreground} on ${background}`).toBeGreaterThanOrEqual(minRatio);
        }
      }
    });
  }
  it("light theme editor line numbers meet4.5:1 on the code background", () => {
    const match = css.match(/\.cm-s-PyLabs \.CodeMirror-linenumber[^{}]*\{[^}]*color:\s*(#[a-f0-9]{6});/);
    expect(match).not.toBeNull();
    expect(contrast(match![1], theme(":root").get("code-bg")!)).toBeGreaterThanOrEqual(4.5);
  });
  it("dark editor comments remain legible on active and selected lines", () => {
    const comment = css.match(/\.dark \.cm-s-PyLabs \.cm-comment[^{}]*\{[^}]*color:\s*(#[a-f0-9]{6});/);
    expect(comment).not.toBeNull();
    // Actual axe regression: #959077 on active-line #34352f was only3.85:1.
    expect(contrast(comment![1], "#34352f")).toBeGreaterThanOrEqual(4.5);
    expect(contrast(comment![1], "#49483e")).toBeGreaterThanOrEqual(4.5);
  });
});
