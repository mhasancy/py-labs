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
const css = readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8").replace(/\r\n/g, "\n");
/** A theme's token values, from its first declaration block. Translucent values keep their RGB. */
function theme(selector: ":root" | ".dark"): Map<string, string> {
  const block = css.slice(css.indexOf(`${selector} {`)).split("}")[0];
  return new Map([...block.matchAll(/--([a-z-]+):\s*(#[a-f0-9]{6})(?:[a-f0-9]{2})?;/g)].map(match => [match[1], match[2]]));
}
const FAMILIES = ["primary", "success", "warning", "danger", "highlight", "info"];

describe("WCAG theme token contrast", () => {
  for (const selector of [":root", ".dark"] as const) {
    const tokens = theme(selector);
    // card is translucent in dark; measured against the opaque popover that shares its colour role.
    const surfaces = ["background", "muted", "popover"];
    it(`${selector} text tokens meet 4.5:1 on every surface`, () => {
      for (const text of ["foreground", "muted-foreground", ...FAMILIES.map(family => `${family}-text`)]) {
        for (const surface of surfaces) {
          expect(tokens.get(text), text).toBeDefined();
          expect(contrast(tokens.get(text)!, tokens.get(surface)!), `${text} on ${surface}`).toBeGreaterThanOrEqual(4.5);
        }
      }
    });
    it(`${selector} the edge of a field or an outline button meets 3:1 on every ground it stands on`, () => {
      for (const surface of [...surfaces, "card"]) expect(contrast(tokens.get("input")!, tokens.get(surface)!), surface).toBeGreaterThanOrEqual(3.0);
    });
    it(`${selector} text on a solid family fill meets the 3:1 component requirement`, () => {
      for (const family of FAMILIES) {
        expect(contrast(tokens.get("on-solid")!, tokens.get(family)!), family).toBeGreaterThanOrEqual(3.0);
      }
    });
  }
});
