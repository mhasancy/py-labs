import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const APP_DIR = join(ROOT, "src", "app");
const SRC_DIR = join(ROOT, "src");
const PUBLIC_DIR = join(ROOT, "public");

/** Route patterns from the filesystem, e.g. /lesson/:id. Private `_x` folders never route. */
function collectRoutes(): string[] {
  const routes: string[] = [];
  const walk = (dir: string, segments: string[]) => {
    for (const entry of readdirSync(dir)) {
      const full = join(dir, entry);
      if (!statSync(full).isDirectory()) continue;
      if (entry.startsWith("_")) continue;
      const segs = entry.startsWith("(") && entry.endsWith(")")
        ? segments
        : [...segments, entry.startsWith("[") ? ":param" : entry];
      if (
        existsSync(join(full, "page.tsx")) ||
        existsSync(join(full, "route.ts"))
      ) {
        routes.push(`/${segs.join("/")}`);
      }
      walk(full, segs);
    }
  };
  if (existsSync(join(APP_DIR, "page.tsx"))) routes.push("/");
  walk(APP_DIR, []);
  return routes;
}

/** Static in-app link targets from href/action/redirect attributes. */
function collectLinks(): { file: string; href: string }[] {
  const found: { file: string; href: string }[] = [];
  const pattern =
    /(?:href|action)=["'](\/[^"'${}]*?)["']|(?:redirect|permanentRedirect)\(\s*["'](\/[^"'${}]*?)["']/g;
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir)) {
      const full = join(dir, entry);
      const stat = statSync(full);
      if (stat.isDirectory()) {
        if (entry === "content") continue;
        walk(full);
        continue;
      }
      if (!/\.(tsx?|mdx?)$/.test(entry)) continue;
      const text = readFileSync(full, "utf8");
      for (const match of text.matchAll(pattern)) {
        const href = (match[1] ?? match[2]).split(/[?#]/)[0].replace(/\/+$/, "") || "/";
        found.push({ file: relative(ROOT, full).split(sep).join("/"), href });
      }
    }
  };
  walk(SRC_DIR);
  return found;
}

function matchesRoute(href: string, routes: string[]): boolean {
  if (href === "/") return routes.includes("/");
  // Exact public asset (icons, llms.txt, runner-mapped stdlib aside).
  if (existsSync(join(PUBLIC_DIR, href.slice(1)))) return true;
  const parts = href.split("/").slice(1);
  return routes.some((route) => {
    const segs = route.split("/").slice(1);
    if (segs.length !== parts.length) return false;
    return segs.every((seg, i) => seg === ":param" || seg === parts[i]);
  });
}

describe("internal link integrity", () => {
  it("resolves every static in-app link to a real route or public asset", () => {
    const routes = collectRoutes();
    expect(routes).toContain("/");
    expect(routes).toContain("/course");
    const broken = collectLinks().filter(({ href }) => !matchesRoute(href, routes));
    expect(
      broken,
      broken.map(({ file, href }) => `${file} -> ${href}`).join("\n"),
    ).toEqual([]);
  });
});
