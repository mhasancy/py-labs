import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, relative, sep } from "node:path";
import { describe, expect, it } from "vite-plus/test";

/**
 * The speed and hierarchy rules of docs/DESIGN_SYSTEM.md (Speed, Code, Headings)
 * that a machine can hold. Each one is here because breaking it once made a page
 * slow or wrong (docs/TASTE_AUDIT.md). When a rule fails, change the code; change
 * the rule only together with the document, with the owner's agreement.
 */
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const srcDir = join(root, "src");

function sources(dir: string, pattern: RegExp): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return sources(full, pattern);
    return pattern.test(entry.name) ? [full] : [];
  });
}
const read = (file: string) => ({ name: relative(srcDir, file).split(sep).join("/"), text: readFileSync(file, "utf8").replace(/\r\n/g, "\n") });
const code = sources(srcDir, /\.tsx?$/).map(read);
const styles = sources(join(srcDir, "app"), /\.css$/).map(read);
const client = code.filter(file => /^["']use client["']/.test(file.text));
const find = (files: typeof code, pattern: RegExp, allowed: string[] = []) =>
  files.filter(file => !allowed.includes(file.name) && pattern.test(file.text)).map(file => file.name);

describe("what a page downloads", () => {
  it("links through components/link.tsx, which prefetches on intent", () => {
    expect(find(code, /from ["']next\/link["']/, ["components/link.tsx"])).toEqual([]);
  });

  it("uses no animation or 3D library", () => {
    expect(find(code, /from ["'](?:motion|framer-motion|three|gsap|@react-three)(?:\/|["'])|import\(["'](?:motion|three|gsap)/)).toEqual([]);
  });

  it("keeps server-sized modules out of client components, however deep the import", () => {
    const byName = new Map(code.map(file => [file.name, file]));
    const heavy = new Set(["zod", "content/index.ts", "lib/version.ts", "lib/assessment-contract.ts", "lib/notification-validation.ts"]);
    const resolve = (from: string, target: string) => {
      const base = target.startsWith("@/") ? target.slice(2) : target.startsWith(".") ? join(dirname(from), target).split(sep).join("/") : null;
      if (base === null) return target;
      return [`${base}.ts`, `${base}.tsx`, `${base}/index.ts`].find(name => byName.has(name)) ?? target;
    };
    /** Static value imports only: types are erased, and an action's client side is a stub. */
    const imports = (name: string) => {
      const file = byName.get(name);
      if (!file || /^["']use server["']/.test(file.text)) return [];
      return [...file.text.matchAll(/^(?:import|export) (?!type )(?:[^;"']*? from )?["']([^"']+)["']/gm)]
        .filter(match => !/^(?:import|export) \{(?:\s*type [^,}]+,?)+\s*\}/.test(match[0]))
        .map(match => resolve(name, match[1]));
    };
    const offenders: string[] = [];
    for (const file of client) {
      const seen = new Set<string>([file.name]);
      const queue: string[][] = [[file.name]];
      while (queue.length) {
        const path = queue.shift()!;
        const last = path[path.length - 1];
        if (heavy.has(last)) {
          offenders.push(path.join(" > "));
          continue;
        }
        for (const next of imports(last)) if (!seen.has(next)) { seen.add(next); queue.push([...path, next]); }
      }
    }
    expect(offenders).toEqual([]);
  });

  it("loads menus, popovers and dialogs of the shell on demand", () => {
    const shell = ["app/layout.tsx", "components/shell/site-header.tsx", "components/shell/menus.tsx", "components/notification-bell.tsx",
      "components/feedback-button.tsx", "components/font-size-control.tsx", "components/nav-tooltip.tsx", "components/ui.tsx"];
    const files = code.filter(file => shell.includes(file.name));
    expect(files.map(file => file.name).sort()).toEqual([...shell].sort());
    expect(find(files, /components\/ui\/(?:dropdown-menu|popover|dialog|select|toast|toaster|tooltip)["']/)).toEqual([]);
  });
});

describe("what a page does while it scrolls and rests", () => {
  it("never makes body or html the subject of :has()", () => {
    expect(find(styles, /(?:^|[\s,{}])(?:html|body|:root)(?:\[[^\]]*\]|\.[\w-]+)*:has\(/)).toEqual([]);
  });

  it("listens to scrolling through useScrollFrame, so a frame lays the page out once", () => {
    const listens = /addEventListener\(\s*["']scroll["']/;
    expect(find(code, listens, [
      "components/flow/use-scroll-frame.ts", // the one shared listener
      "components/flow/lesson-field.tsx", // the canvas: reads scrollY only
      "components/nav-scroll-hide.tsx", // reads scrollY only
      "components/back-to-top.tsx", // reads scrollY only
      "components/nav-tooltip.tsx", // closes the label
    ])).toEqual([]);
  });

  it("builds snippet editors one at a time, near the screen", () => {
    const editor = code.find(file => file.name === "components/code.tsx")!.text;
    expect(editor).toContain("buildWhenNear(");
    expect(editor.indexOf("CodeMirror(host")).toBeGreaterThan(editor.indexOf("buildWhenNear(host"));
  });
});

describe("hierarchy", () => {
  const heading = (level: number, sizes: string) => new RegExp(`<h${level}\\b[^>]*className="[^"]*(?<![\\w:-])(?:${sizes})(?![\\w-])`);
  it("gives each heading level its own step", () => {
    expect(find(code, heading(1, "text-title|text-subtitle")), "h1").toEqual([]);
    expect(find(code, heading(2, "text-page|text-work|text-display|text-hero")), "h2").toEqual([]);
    // The course sheets of Home are the one h3 set large (flow.css sizes it under its h2).
    expect(find(code, heading(3, "text-title|text-page|text-work|text-headline|text-display|text-close"), ["app/page.tsx"]), "h3").toEqual([]);
  });
});

describe("frame", () => {
  it("puts every page on one grid with three inner lines", () => {
    // The page grid is `frame` (trace.css): 3 / 9, 6 / 6 and 8 / 4, with a 2rem gap.
    expect(find(code, /lg:grid-cols-12|xl:grid-cols-12/)).toEqual([]);
    // Two grids of their own, two columns wide, inside a panel and the footer.
    expect(find(code, /(?:lg|xl):col-span-(?:1|2|5|7|10|11)(?!\d)/, ["components/lesson/activities/turtle-draw.tsx", "components/shell/site-footer.tsx"])).toEqual([]);
  });
  it("sets the head of a page with PageHero, so its rhythm is one", () => {
    expect(find(code, /className="[^"]*(?<![\w-])page-head(?![\w-])/, ["components/run-it/page-hero.tsx"])).toEqual([]);
  });
});

describe("code", () => {
  const css = styles.find(file => file.name === "app/globals.css")!.text;
  function luminance(hex: string): number {
    const [r, g, b] = [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16) / 255).map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return r * 0.2126 + g * 0.7152 + b * 0.0722;
  }
  const contrast = (a: string, b: string) => {
    const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
    return (high + 0.05) / (low + 0.05);
  };
  /** One colour laid over another: a marked line on the code ground. */
  const over = (ink: string, ground: string, share: number) =>
    "#" + [1, 3, 5].map(at => Math.round(parseInt(ink.slice(at, at + 2), 16) * share + parseInt(ground.slice(at, at + 2), 16) * (1 - share)).toString(16).padStart(2, "0")).join("");
  const hue = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16) / 255);
    const high = Math.max(r, g, b), span = high - Math.min(r, g, b);
    if (span < 0.12) return null; // a grey has no hue to speak of
    const raw = high === r ? ((g - b) / span) % 6 : high === g ? (b - r) / span + 2 : (r - g) / span + 4;
    return (raw * 60 + 360) % 360;
  };
  const ROLES = ["fg", "keyword", "string", "number", "comment", "operator", "def", "builtin", "meta"];
  for (const selector of [":root", ".dark"] as const) {
    const block = css.slice(css.indexOf(`${selector} {`)).split("\n}")[0];
    const token = (name: string): string => {
      const [, hex, alias] = block.match(new RegExp(`--${name}: (?:(#[0-9a-f]{6})|var\\(--([a-z-]+)\\))`))!;
      return hex ?? token(alias);
    };
    // Code stands on the code ground, its active line and its marked lines, and code fields on the page,
    // a card or a popover. Light keeps AA on them (owner, 2026-12-01, Option 1), dark a step more.
    const floor = selector === ".dark" ? 5.8 : 4.5;
    it(`${selector}: every role of code text is read easily on every code ground`, () => {
      for (const ground of ["code-ground", "background", "card", "popover"]) {
        for (const role of ROLES) expect(contrast(token(`syn-${role}`), token(ground)), `${role} on ${ground}`).toBeGreaterThanOrEqual(floor);
        expect(contrast(token("syn-line-number"), token(ground)), `line number on ${ground}`).toBeGreaterThanOrEqual(4.5);
      }
    });
    it(`${selector}: every role of code text is read on a marked line`, () => {
      const share = Number(block.match(/--code-mark: (\d+)%/)![1]) / 100;
      for (const mark of ["primary", "highlight", "danger"]) for (const role of ROLES)
        expect(contrast(token(`syn-${role}`), over(token(mark), token("code-ground"), share)), `${role} on ${mark}`).toBeGreaterThanOrEqual(4.5);
    });
    it(`${selector}: code stands on the ground the owner chose`, () => {
      expect(token("code-ground")).toBe(selector === ".dark" ? token("background") : "#ffffff");
      // Text of code on the page's grey well would fall under AA in light.
      expect(find(code, /bg-muted[^"`]*text-syn-(?!fg)|cm-s-PyLabs[^"`]*bg-muted|<PythonCode\b[^>]*className="[^"]*bg-/)).toEqual([]);
    });
    it(`${selector}: no role is violet`, () => {
      for (const role of ROLES) {
        const at = hue(token(`syn-${role}`));
        if (at !== null) expect(at > 245 && at < 320, `${role} at ${at}`).toBe(false);
      }
    });
  }
  it("sets all code in one face and one weight", () => {
    expect(css).toContain("--font-mono: var(--font-jetbrains-mono)");
    expect(css).toMatch(/--code-weight: 500;/);
    // Outside the stylesheet: the page that renders without it, and the canvas that measures the wordmark.
    expect(find(code, /font-family|fontFamily/, ["app/global-error.tsx", "components/flow/wordmark-lines.tsx"])).toEqual([]);
  });
});
