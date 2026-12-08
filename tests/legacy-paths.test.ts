/**
 * Guard for the section-first URLs of 2026-12-07: no app code may link to a
 * pre-2026-12-07 singular path again. Old addresses are answered only by the
 * 308 handlers in their old folders (src/lib/legacy-routes.ts) and the few
 * next.config.ts redirects. Comments are ignored; string and template
 * literals are not.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vite-plus/test";

const ROOT = join(__dirname, "..");
const SRC = join(ROOT, "src");

/** Old singular sections: their literals may appear only in the legacy handlers. */
const OLD = /["'`]\/(?:lesson|module|quiz|exam|lab|course|cheatsheet|docs)(?:[/"'`?#$]|\$\{)/;
/** `/certificate` itself and its course pages moved; only /certificate/verify stays. */
const OLD_CERTIFICATE = /["'`]\/certificate(?:["'`?#]|\/(?!verify\b))/;

/** The old folders, which now hold only 308 route handlers. */
const LEGACY_DIRS = ["lesson", "module", "quiz", "exam", "lab", "course", "cheatsheet", "certificate"].map((name) => `src/app/${name}/`);

/** Deliberate uses: the nav keeps /certificate/verify in the Certificates section, and the old prefix stays noindex. */
const ALLOWED = new Set([
  'src/components/shell/nav-items.ts:match: ["/certificates", "/certificate"]',
  'src/lib/seo.ts:"/certificate",',
]);

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) return files(full);
    return /\.(?:ts|tsx|mjs)$/.test(entry) ? [full] : [];
  });
}

/** Drops comments so a note about an old URL is not a link to it. */
function code(text: string): string[] {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, (block) => block.replace(/[^\n]/g, ""))
    .split("\n")
    .map((line) => line.replace(/(^|[^:"'`])\/\/.*$/, "$1"));
}

describe("section-first URLs", () => {
  it("leaves no link to an old singular path in app code", () => {
    const found: string[] = [];
    for (const full of files(SRC)) {
      const name = relative(ROOT, full).split(sep).join("/");
      if (LEGACY_DIRS.some((dir) => name.startsWith(dir) && name.endsWith("/route.ts"))) continue;
      code(readFileSync(full, "utf8")).forEach((line, index) => {
        if (!OLD.test(line) && !OLD_CERTIFICATE.test(line)) return;
        const trimmed = line.trim();
        if ([...ALLOWED].some((entry) => entry.startsWith(`${name}:`) && trimmed.includes(entry.slice(name.length + 1)))) return;
        found.push(`${name}:${index + 1}: ${trimmed}`);
      });
    }
    expect(found).toEqual([]);
  });

  it("keeps only route handlers, and the verify pages, in the old folders", () => {
    for (const dir of LEGACY_DIRS) {
      for (const full of files(join(ROOT, dir))) {
        const name = relative(ROOT, full).split(sep).join("/");
        if (name.startsWith("src/app/certificate/verify/")) continue;
        expect(name.endsWith("/route.ts"), name).toBe(true);
      }
    }
  });
});
