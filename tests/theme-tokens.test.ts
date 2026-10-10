import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Colour is tokenised (docs/DESIGN_SYSTEM.md, docs/adr/0002): values live in the
 * --ctp-* palette slots and --syn-* editor tokens in globals.css and everything
 * else references them. These checks fail when a colour is hardcoded elsewhere.
 */
const root = new URL("../src/", import.meta.url);
const srcDir = decodeURIComponent(root.pathname).replace(/^\/([A-Za-z]:)/, "$1");

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return sources(full);
    return /\.tsx?$/.test(entry.name) && !/\.(test|spec)\./.test(entry.name) ? [full] : [];
  });
}
const files = sources(srcDir).map(file => ({
  name: relative(srcDir, file).split(sep).join("/"),
  text: readFileSync(file, "utf8"),
}));

/** Values that cannot come from a CSS variable, or belong to someone else's brand. */
const LITERAL_ALLOWED = new Set([
  "components/google-mark.tsx", // Google brand mark
  "components/nav.tsx", // WhatsApp brand mark
  "app/global-error.tsx", // renders without the stylesheet; light values inline
  "app/layout.tsx", // <meta name="theme-color">: --ctp-base, light and dark
]);

describe("token-only theme", () => {
  it("uses no Tailwind default-palette colour classes", () => {
    const palette = /(?<![\w-])(?:[\w\[\]&>*=.\-]+:)*(?:bg|text|border(?:-[trblxyse])?|ring(?:-offset)?|from|to|via|fill|stroke|shadow|outline|decoration|divide|accent|caret|placeholder)-(?:red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone|white|black)(?:-\d{2,3})?(?:\/[\w.\[\]]+)?(?![\w-])/g;
    const found = files.flatMap(file => (file.text.match(palette) ?? []).map(match => `${file.name}: ${match}`));
    expect(found).toEqual([]);
  });

  it("has no colour literals outside the allowlist", () => {
    const literal = /["'`\[(]#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})["'`\])]|\b(?:rgba?|hsla?|oklch|oklab)\(\s*[\d.]/g;
    const found = files
      .filter(file => !LITERAL_ALLOWED.has(file.name))
      .flatMap(file => (file.text.match(literal) ?? []).map(match => `${file.name}: ${match}`));
    expect(found).toEqual([]);
  });

  it("writes colour values in globals.css only as --ctp-* palette entries", () => {
    const css = readFileSync(new URL("app/globals.css", root), "utf8");
    const stray = css.split(/\r?\n/).filter(line =>
      /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?)\(|oklch\(\s*\d/.test(line)
      // Palette slots and editor tokens: the only places a value is written.
      && !/^\s*--(?:ctp|syn)-[a-z0-9-]+: #(?:[0-9a-f]{6}|[0-9a-f]{8});$/.test(line)
      // Alpha masks for the spinning gradient border, not a painted colour.
      && !/mask: linear-gradient\(#fff 0 0\)/.test(line));
    expect(stray).toEqual([]);
    // Tailwind's default palette stays removed.
    expect(css).toContain("--color-*: initial;");
  });
});
