import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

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
const css = readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8").replace(/\r\n/g, "\n");
const block = (selector: string) => css.slice(css.indexOf(`${selector} {`)).split("}")[0];
/** Role -> palette name, from the shared `:root, .dark` block. */
const roles = new Map([...block(":root,\n.dark").matchAll(/--([a-z-]+):\s*var\(--ctp-([a-z0-9]+)\);/g)].map(match => [match[1], match[2]]));
/** A flavour's palette, with roles resolved against it. */
function theme(selector: string): Map<string, string> {
  const palette = new Map([...block(selector).matchAll(/--ctp-([a-z0-9]+):\s*(#[a-f0-9]{6});/g)].map(match => [match[1], match[2]]));
  return new Map([...roles].map(([role, name]) => [role, palette.get(name)!]));
}

/*
 * Roles follow the Catppuccin style guide literally (ADR 0001). That was chosen
 * over WCAG AA for Latte: Green, Yellow, Blue and Subtext 0 do not reach 4.5:1
 * on Latte backgrounds. The floors below are the measured Latte ratios, kept so
 * a palette or role change cannot make text any fainter without failing here.
 */
const LATTE_FLOOR: Record<string, number> = { "muted-fg": 4.0, primary: 4.0, bad: 4.4, good: 2.7, warn: 2.1 };

describe("theme token contrast", () => {
  it("resolves every measured role to a palette colour in both flavours", () => {
    for (const selector of [":root", ".dark"]) {
      for (const role of ["bg", "bg-subtle", "fg", "muted-fg", "primary", "primary-fg", "good", "warn", "bad"]) {
        expect(theme(selector).get(role), `${selector} ${role}`).toMatch(/^#[a-f0-9]{6}$/);
      }
    }
  });
  for (const selector of [":root", ".dark"]) {
    const tokens = theme(selector);
    it(`${selector} primary button text meets the 3:1 UI component requirement`, () => {
      expect(contrast(tokens.get("primary-fg")!, tokens.get("primary")!)).toBeGreaterThanOrEqual(3.0);
    });
    it(`${selector} semantic text keeps its documented contrast on page and subtle backgrounds`, () => {
      for (const foreground of ["fg", "muted-fg", "primary", "good", "warn", "bad"]) {
        for (const background of ["bg", "bg-subtle"]) {
          const minRatio = selector === ":root" ? LATTE_FLOOR[foreground] ?? 4.5 : 4.5;
          expect(contrast(tokens.get(foreground)!, tokens.get(background)!), `${foreground} on ${background}`).toBeGreaterThanOrEqual(minRatio);
        }
      }
    });
  }
});
