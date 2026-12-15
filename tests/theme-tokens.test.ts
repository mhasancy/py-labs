import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Colour comes from one token set (docs/DESIGN_SYSTEM.md, docs/adr/0003):
 * values live in globals.css and components use only the named utilities.
 * These checks fail when a colour is hardcoded or drifts off the set.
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
const hits = (pattern: RegExp, skip?: Set<string>) => files
  .filter(file => !skip?.has(file.name))
  .flatMap(file => (file.text.match(pattern) ?? []).map(match => `${file.name}: ${match}`));

/** Values that cannot come from a CSS variable, or belong to someone else's brand. */
const LITERAL_ALLOWED = new Set([
  "components/google-mark.tsx", // Google brand mark
  "components/shell/whatsapp-mark.tsx", // WhatsApp brand mark
  "app/global-error.tsx", // renders without the stylesheet; light values inline
  "app/layout.tsx", // <meta name="theme-color">: --background, light and dark
]);

const UTIL = "(?:bg|text|border(?:-[trblxyse])?|ring|from|to|via|fill|stroke|outline|decoration|divide|caret|placeholder)";
const VARIANTS = "(?<![\\w-])(?:[\\w\\[\\]&>*=.\\-]+:)*";
const FAMILIES = "primary|success|warning|danger|highlight|info";
/** Every colour name a class may use, including the shadcn aliases its primitives need. */
const TOKEN = `(?:${FAMILIES})(?:-foreground|-text|-subtle|-border)?|background|muted-foreground|muted|card-foreground|card|popover-foreground|popover|border-subtle|border|foreground|scrim|syn-[a-z]+|code-(?:ground|line|focus|error)|secondary-foreground|secondary|accent-foreground|accent|destructive-foreground|destructive|input|ring|sidebar[a-z-]*|chart-\\d`;

describe("token-only theme", () => {
  it("uses no Tailwind default-palette or retired colour names", () => {
    const retired = new RegExp(`${VARIANTS}${UTIL}-(?:(?:red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone)-\\d{2,3}|white|black|ctp-[a-z0-9]+|good|warn|bad|fg|muted-fg|bg-subtle|bg|primary-fg|primary-hover|code-bg|input-bg|panel-bg|terminal-bg)(?:\\/[\\w.\\[\\]]+)?(?![\\w-])`, "g");
    expect(hits(retired)).toEqual([]);
  });

  it("puts no opacity modifier on a colour token (scrim excepted)", () => {
    // A new strength is a named step in globals.css, never bg-primary/15.
    const faded = new RegExp(`${VARIANTS}${UTIL}-(?!scrim)(?:${TOKEN})\\/(?:\\d+|\\[[^\\]]+\\])`, "g");
    expect(hits(faded)).toEqual([]);
  });

  it("keeps the shadcn alias names inside the primitives", () => {
    // secondary, accent, destructive, ring, sidebar and chart exist for src/components/ui/; app code names the family.
    const alias = new RegExp(`${VARIANTS}${UTIL}-(?:secondary|accent|destructive|ring|sidebar|chart)(?:-[\\w-]+)?(?![\\w-])`, "g");
    const primitives = new Set(files.filter(file => file.name.startsWith("components/ui/")).map(file => file.name));
    expect(hits(alias, primitives)).toEqual([]);
  });

  it("uses no dark: colour utilities", () => {
    const dark = new RegExp(`(?<![\\w-])(?:[\\w\\[\\]&>*=.\\-]+:)*dark:(?:[\\w\\[\\]&>*=.\\-]+:)*${UTIL}-(?:${TOKEN})(?![\\w-])`, "g");
    expect(hits(dark)).toEqual([]);
  });

  it("has no colour literals outside the allowlist", () => {
    const literal = /["'`\[(]#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})["'`\])]|\b(?:rgba?|hsla?|oklch|oklab)\(\s*[\d.]/g;
    expect(hits(literal, LITERAL_ALLOWED)).toEqual([]);
  });

  it("uses no pixel text sizes (they ignore the reader font-size setting)", () => {
    expect(hits(/(?<![\w-])(?:[\w-]+:)*text-\[[\d.]+px\]/g)).toEqual([]);
  });

  it("writes colour values in globals.css only as token declarations", () => {
    const css = readFileSync(new URL("app/globals.css", root), "utf8");
    const stray = css.split(/\r?\n/).filter(line =>
      /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?)\(|oklch\(\s*\d/.test(line)
      && !/^\s*--[a-z-]+: #(?:[0-9a-f]{6}|[0-9a-f]{8});$/.test(line)
      // Alpha masks for the spinning gradient border, not a painted colour.
      && !/mask: linear-gradient\(#fff 0 0\)/.test(line));
    expect(stray).toEqual([]);
    // Tailwind's default palette stays removed.
    expect(css).toContain("--color-*: initial;");
  });
});
