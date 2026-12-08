import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, relative, sep } from "node:path";
import { describe, expect, it } from "vite-plus/test";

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
  const normalize = (raw: string) => {
    const segs = raw
      .split(/[?#]/)[0]
      .replace(/\/+$/, "")
      .replace(/\$\{[^}]*\}/g, ":param")
      .split("/")
      .filter(Boolean)
      .map((seg) => (seg.startsWith(":") || seg.startsWith("[") ? ":param" : seg));
    return `/${segs.join("/")}`;
  };
  const patterns = [
    /(?:href|action)=["'](\/[^"'${}]*?)["']/g,
    /(?:redirect|permanentRedirect)\(\s*["'](\/[^"'${}]*?)["']/g,
    // Dynamic template literals: /lesson/${id}/quiz -> /lesson/:param/quiz.
    /(?:href|action)=\{`(\/[^`]*?)`\}/g,
  ];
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
      for (const pattern of patterns) {
        for (const match of text.matchAll(pattern)) {
          const raw = match[1];
          if (!raw) continue;
          found.push({ file: relative(ROOT, full).split(sep).join("/"), href: normalize(raw) });
        }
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
    expect(routes).toContain("/courses");
    expect(routes).toContain("/courses/:param");
    expect(routes).toContain("/courses/:param/:param/:param");
    expect(routes).toContain("/labs");
    expect(routes).toContain("/labs/:param/:param");
    expect(routes).toContain("/quizzes");
    expect(routes).toContain("/guide");
    // Renamed in P4: only next.config.ts redirects serve these now.
    expect(routes).not.toContain("/course");
    expect(routes).not.toContain("/practice");
    const broken = collectLinks().filter(({ href }) => !matchesRoute(href, routes));
    expect(
      broken,
      broken.map(({ file, href }) => `${file} -> ${href}`).join("\n"),
    ).toEqual([]);
  });
});
