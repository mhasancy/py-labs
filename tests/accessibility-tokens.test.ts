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
/** The declaration block that starts at the first `{` after `marker`. */
const block = (marker: string) => css.slice(css.indexOf(marker)).split("}")[0];
const pairs = (text: string, pattern: RegExp) => [...text.matchAll(pattern)].map(match => [match[1], match[2]] as const);
const ROLE = /--([a-z-]+):\s*var\(--ctp-([a-z0-9]+)\);/g;
const SLOT = /--ctp-([a-z0-9]+):\s*(#[a-f0-9]{6});/g;

/** Role -> colour for one flavour: shared roles, dark overrides, then the flavour's palette. */
function theme(selector: ":root" | ".dark"): Map<string, string> {
  const roles = new Map(pairs(block(":root,\n.dark {"), ROLE));
  if (selector === ".dark") for (const [role, slot] of pairs(block("/* Dark role overrides"), ROLE)) roles.set(role, slot);
  const palette = new Map(pairs(block(`${selector} {`), SLOT));
  return new Map([...roles].map(([role, slot]) => [role, palette.get(slot)!]));
}

describe("WCAG normal-text theme token contrast", () => {
  for (const selector of [":root", ".dark"] as const) {
    const tokens = theme(selector);
    it(`${selector} resolves every measured role to a palette colour`, () => {
      for (const role of ["bg", "bg-subtle", "fg", "muted-fg", "primary", "primary-fg", "good", "warn", "bad"]) {
        expect(tokens.get(role), role).toMatch(/^#[a-f0-9]{6}$/);
      }
    });
    it(`${selector} primary button text meets 4.5:1`, () => {
      expect(contrast(tokens.get("primary-fg")!, tokens.get("primary")!)).toBeGreaterThanOrEqual(4.5);
    });
    it(`${selector} semantic text meets 4.5:1 on page and subtle backgrounds`, () => {
      for (const foreground of ["fg", "muted-fg", "primary", "good", "warn", "bad"]) {
        for (const background of ["bg", "bg-subtle"]) {
          expect(contrast(tokens.get(foreground)!, tokens.get(background)!), `${foreground} on ${background}`).toBeGreaterThanOrEqual(4.5);
        }
      }
    });
    it(`${selector} editor line numbers and comments meet 4.5:1 on the editor background`, () => {
      const syn = new Map(pairs(block(`${selector} {`), /--syn-([a-z-]+):\s*(#[a-f0-9]{6});/g));
      for (const token of ["line-number", "comment"]) {
        expect(contrast(syn.get(token)!, syn.get("bg")!), token).toBeGreaterThanOrEqual(4.5);
      }
    });
  }
});
