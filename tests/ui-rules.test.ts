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
    const heavy = new Set(["zod", "content/index.ts", "lib/version.ts", "lib/assessment-contract.ts"]);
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
    const shell = ["app/layout.tsx", "components/shell/site-header.tsx", "components/shell/menus.tsx",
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

describe("type and space", () => {
  // Home, the shell around it and the parts it shares stand as the owner approved them; the scale is taken from them.
  const home = /^(?:app\/page|components\/(?:shell|home|flow)\/.*|components\/(?:home-logo-link|nav-xp-badge|nav-tooltip|ui\/dropdown-menu|search-typewriter|menu-triggers|dock-triggers|signup-benefits|python-code)|components\/run-it\/(?:section-head|code-window|minimap)|components\/ui\/button)\.tsx$/;
  const pages = code.filter(file => !home.test(file.name)).filter(file => /^(?:app|components)\//.test(file.name) && file.name.endsWith(".tsx"));
  /** Every class written in a string of a component, with its variants cut off. */
  const classes = (file: { text: string }) => [...file.text.matchAll(/["`]([^"`\n]*)["`]/g)]
    .flatMap(match => match[1].split(/[\s${}]+/))
    .map(name => name.replace(/^(?:[a-z0-9*-]+(?:\[[^\]]*\])?(?:\/[a-z]+)?:|\[[^\]]*\]:)+/, ""));
  const offenders = (wrong: (name: string) => boolean, allowed: string[] = []) =>
    pages.flatMap(file => classes(file).filter(name => wrong(name) && !allowed.includes(`${file.name} ${name}`)).map(name => `${file.name} ${name}`));
  const system = styles.find(file => file.name === "app/system.css")!.text;

  it("sets every text in a role of the scale", () => {
    // The Lab's sign-in callout keeps its staging title (owner, 2026-12-01).
    expect(offenders(name => /^text-(?:[23]xs|md|lg|[2-9]?xl|work|hero|close)$/.test(name), ["components/lab/lab-hub.tsx text-xl", "components/lab/lab-hub.tsx text-lg", "app/cheatsheets/(index)/page.tsx text-xl", "app/search/page.tsx text-lg", "app/account/page.tsx text-xl"])).toEqual([]);
    // A chip of code inside a sentence follows the sentence's size.
    expect(offenders(name => /^text-\[[\d.]/.test(name), ["components/python-code.tsx text-[0.9em]"])).toEqual([]);
  });
  it("leaves line height and tracking to the role", () => {
    // Courses keeps the staging "Not sure where to start?" rows (owner, 2026-12-01).
    expect(offenders(name => /^leading-(?!none$|loose$)/.test(name), ["app/courses/page.tsx leading-relaxed", "components/lab/lab-hub.tsx leading-relaxed", "components/lab/lab-hub.tsx leading-snug", "app/cheatsheets/(index)/page.tsx leading-snug"])).toEqual([]);
    // A one-time code is read digit by digit.
    expect(offenders(name => /^tracking-/.test(name), ["components/forgot-form.tsx tracking-[0.4em]", "components/phone-form.tsx tracking-[0.35em]", "components/lab/lab-hub.tsx tracking-tight", "app/cheatsheets/(index)/page.tsx tracking-tight", "app/account/page.tsx tracking-tight"])).toEqual([]);
  });
  it("uses one emphasis weight: a title brings its own, everything else is semibold", () => {
    expect(offenders(name => /^font-(?:bold|extrabold|black)$/.test(name), ["app/courses/page.tsx font-bold", "components/lab/lab-hub.tsx font-bold", "app/cheatsheets/(index)/page.tsx font-bold", "app/account/page.tsx font-bold"])).toEqual([]);
  });
  it("takes every space from the scale: 2 to 16px inside a component, a named step between things", () => {
    const space = /^(?:gap|gap-x|gap-y|space-x|space-y|p[xytblrse]?|m[xytblrse]?)-(.+)$/;
    const inside = new Set(["0", "px", "0.5", "1", "1.5", "2", "3", "4", "auto"]);
    const between = new Set(["panel", "block", "group", "section", "band", "column", "affix", "gutter"]);
    // The course card keeps the staging spacing by the owner's decision (2026-12-01).
    const stagingCard = [
      ...["gap-x-16", "gap-y-10", "py-12", "py-16", "sm:py-16", "gap-5", "gap-x-8"].map(name => `components/course-card.tsx ${name}`),
      ...["gap-x-16", "gap-y-10", "gap-x-8", "py-5"].map(name => `app/courses/page.tsx ${name}`),
      ...["p-5", "sm:p-6", "p-6", "gap-x-16", "py-8", "py-2.5", "space-y-10"].map(name => `components/lab/lab-hub.tsx ${name}`),
      ...["space-y-10", "gap-x-16", "pl-12"].map(name => `app/search/page.tsx ${name}`),
      "app/account/page.tsx gap-x-5",
      // The lesson keeps its staging section rhythm (owner, 2026-12-01).
      "components/lesson/lesson-body.tsx space-y-16",
      "components/lesson/lesson-body.tsx pt-6",
      "components/lesson/lesson-body.tsx sm:space-y-20",
      "components/lesson/lesson-body.tsx space-y-20",
      "components/lesson/lesson-body.tsx xl:pt-10",
      "components/lesson/lesson-body.tsx pt-10",
      // The certificate pages keep their staging spacing (owner, 2026-12-01).
      "app/certificates/[course]/page.tsx space-y-10",
      "app/certificates/[course]/page.tsx gap-x-16",
      "app/certificates/[course]/page.tsx gap-y-8",
      "app/certificates/[course]/page.tsx mt-5",
      "app/certificates/[course]/page.tsx gap-2.5",
      "app/certificates/[course]/page.tsx space-y-8",
      "app/certificates/[course]/page.tsx gap-10",
      "app/certificates/[course]/page.tsx p-6",
      "app/certificates/[course]/page.tsx sm:p-12",
      "app/certificates/[course]/page.tsx p-12",
      "app/certificates/[course]/page.tsx gap-6",
      "app/certificates/[course]/page.tsx gap-x-10",
      "app/certificates/[course]/page.tsx gap-y-6",
      "app/certificates/page.tsx space-y-8",
      "app/certificates/page.tsx gap-6",
      "app/certificate/verify/page.tsx space-y-5",
      "app/certificate/verify/page.tsx gap-10",
    ];
    expect(offenders(name => {
      const step = name.match(space)?.[1];
      return step !== undefined && /^[\d[]|^[a-z]+$/.test(step) && !inside.has(step) && !between.has(step) && !/^\[(?:calc|var|env)/.test(step);
    }, stagingCard)).toEqual([]);
  });
  it("takes every corner and shadow from the scale", () => {
    // The Lab keeps its staging task ticks (owner, 2026-12-01).
    expect(offenders(name => /^rounded(?:-[trblse]{1,2})?(?:-(?:xl|2xl|3xl|4xl)|-\[.*\])?$/.test(name) && !/^rounded-[trblse]{1,2}$/.test(name), ["components/lab/lab-hub.tsx rounded-[1px]"])).toEqual([]);
    expect(offenders(name => /^shadow-(?!card$|none$|xs$)[a-z0-9]+$/.test(name))).toEqual([]);
  });
  it("sizes icons from the scale, so they grow with the reader's text size", () => {
    // A lucide icon, or one held in a variable named Icon, takes size-3, -3.5, -4, -5 or -6: never a pixel prop.
    const pixelIcons = pages.flatMap(file => {
      const names = [...file.text.matchAll(/import \{([^}]*)\} from "lucide-react"/g)]
        .flatMap(match => match[1].split(",").map(name => name.trim().split(" as ").pop() ?? ""))
        .filter(name => /^[A-Z]\w*$/.test(name));
      const tag = new RegExp(`<(?:${[...names, "Icon"].join("|")})\\b[^<>]*?\\bsize=\\{`, "g");
      return [...file.text.matchAll(tag)].map(match => `${file.name} ${match[0].slice(0, 60)}`);
    });
    expect(pixelIcons).toEqual([]);
    // A square is one class, size-N, never an h-N w-N pair.
    const pairs = pages.flatMap(file => [...file.text.matchAll(/["`]([^"`\n]*)["`]/g)].flatMap(match => {
      const names = match[1].split(/[\s${}]+/);
      return names.filter(name => /^w-\d+(?:\.5)?$/.test(name) && names.includes(`h-${name.slice(2)}`)).map(name => `${file.name} ${name}`);
    }));
    expect(pairs).toEqual([]);
  });
  it("times motion with the motion tokens, so pausing motion stops all of it", () => {
    // A duration is duration-(--motion-*) or duration-0; easing is ease-crisp, ease-settle or ease-exit.
    const classes = code.flatMap(file => [...file.text.matchAll(/(?<![-\w])(?:[\w-]+:)*(?:duration-(?!\(--motion-[a-z]+\)|0(?![\w.]))[\w[\]().-]+|ease-(?:in|out|in-out|linear)(?![\w-])|transition-all(?![\w-]))/g)].map(match => `${file.name} ${match[0]}`));
    expect(classes).toEqual([]);
    // Style sheet transitions read the tokens too. The header's hide-on-scroll slide belongs to Home's shell (owner).
    const header = ["app/globals.css transform 260ms cubic-bezier(0.22, 1, 0.36, 1)", "app/globals.css transform 380ms cubic-bezier(0.4, 0, 0.2, 1)"];
    const sheets = styles.flatMap(file => [...file.text.matchAll(/(?<![-\w])transition(?:-duration)?:\s*([^;]+);/g)]
      .filter(match => /(?<![-\w.])\d*\.?\d+m?s\b/.test(match[1].replace(/var\([^)]*\)/g, "")))
      .map(match => `${file.name} ${match[1].trim()}`))
      .filter(found => !header.includes(found));
    expect(sheets).toEqual([]);
  });
  it("stacks what sits above the page on the named layers", () => {
    // z-(--layer-*) in a class; a small z-index inside one component's own stacking context stays local.
    expect(code.flatMap(file => [...file.text.matchAll(/(?<![-\w])(?:[\w-]+:)*-?z-(?:\[[^\]]*\]|[1-9]\d*)(?![\w-])/g)].map(match => `${file.name} ${match[0]}`))).toEqual([]);
    expect(find(code, /\bzIndex\s*:/)).toEqual([]);
    const sheets = styles.flatMap(file => [...file.text.matchAll(/(?<![-\w])z-index:\s*(-?\d+)\s*;/g)].filter(match => Math.abs(Number(match[1])) >= 10).map(match => `${file.name} ${match[1]}`));
    expect(sheets).toEqual([]);
  });
  it("switches Tailwind's own sizes off, so one off the scale cannot compile", () => {
    for (const off of ["--text-*: initial", "--leading-*: initial", "--tracking-*: initial"]) expect(system).toContain(off);
    const elsewhere = styles.filter(file => file.name !== "app/system.css");
    expect(find(elsewhere, /@theme[^{]*\{[^}]*--(?:text-(?:\w+):|spacing-)/)).toEqual([]);
    // Style sheets read the roles too. em follows the text around it; the wordmark fills its box.
    const sizes = elsewhere.flatMap(file => [...file.text.matchAll(/(?<![-\w])font-size: ([^;]+);/g)].map(match => `${file.name} ${match[1]}`));
    expect(sizes.filter(size => !size.startsWith("app/flow.css")).filter(size => !/var\(--text-[a-z]+\)$|em$|inherit$|cqi$|var\(--font-scale, 1\)\)$|var\(--editor-font-size, [^)]*\)+$/.test(size) || /[\d.]rem$/.test(size))).toEqual([]);
  });
  /** A token's size in px at a screen width, from its value in system.css (a length or a clamp). */
  const at = (token: string, width: number) => {
    const value = system.match(new RegExp(`--${token}: ([^;]+);`))![1];
    const rem = (text: string) => text.split("+").reduce((sum, part) => sum + (part.includes("vw") ? (parseFloat(part) * width) / 100 : parseFloat(part) * 16), 0);
    const clamp = value.match(/^clamp\(([^,]+), ([^,]+), ([^)]+)\)$/);
    return clamp ? Math.min(Math.max(rem(clamp[1]), rem(clamp[2])), rem(clamp[3])) : rem(value);
  };
  it("keeps each step clearly above the one under it, on a phone and on a desktop", () => {
    const ladder = (names: string[], width: number, ratio: number) => {
      for (let index = 1; index < names.length; index += 1)
        expect(at(names[index], width) / at(names[index - 1], width), `${names[index]} over ${names[index - 1]} at ${width}`).toBeGreaterThanOrEqual(ratio);
    };
    for (const width of [390, 1366]) {
      // Code is its own face, not a step of the prose ladder: it sits at the small size (owner, 2026-12-21).
      ladder(["text-sm", "text-item", "text-subtitle", "text-title", "text-page", "text-headline", "text-display"], width, 1.05);
      ladder(["spacing-panel", "spacing-block", "spacing-group", "spacing-section", "spacing-band"], width, 1.19);
    }
  });
  it("sets nothing that is read under 14px, code included, on a phone or a desktop", () => {
    // Home's own 11 and 12px sizes (`text-2xs`, `text-3xs`) serve its search typewriter alone.
    for (const width of [390, 1366]) for (const token of ["text-xs", "text-code", "text-sm"]) expect(at(token, width), `${token} at ${width}`).toBeGreaterThanOrEqual(14);
    expect(system).not.toMatch(/@media[^{]*\{\s*:root\s*\{\s*--text-(?:xs|code|sm):/);
  });
});

describe("hierarchy", () => {
  const step = /(?<![\w:-])text-(display|page|headline|title|subtitle|item|figure|lede|base|sm|xs|code)(?![\w-])/;
  /** What each level may be. An unclassed heading takes its own step from system.css. */
  const LEVELS: Record<number, string[]> = { 1: ["page", "headline", "display"], 2: ["title", "headline", "subtitle", "item"], 3: ["subtitle", "item"], 4: ["item"] };
  const ONE_OFF = [
    "app/page.tsx h2 display", // the closing line of Home
    "app/page.tsx h3 headline", // a course on its own sheet
    "app/dashboard/page.tsx h2 page", // the next lesson on its field, larger than a section (owner, 2026-12-01)
    "components/quiz-runner.tsx h1 item", // the thin bar over a running quiz: the question is the page
  ];
  it("gives each heading level its own steps", () => {
    const wrong: string[] = [];
    for (const file of code) for (const match of file.text.matchAll(/<h([1-4])\b[^>]*className="([^"]*)"/g)) {
      const size = match[2].match(step)?.[1];
      const name = `${file.name} h${match[1]} ${size}`;
      if (size && !LEVELS[Number(match[1])].includes(size) && !ONE_OFF.includes(name)) wrong.push(name);
    }
    expect(wrong).toEqual([]);
  });
  it("keeps display for the pages that open on a field", () => {
    expect(find(code, /text-display/, ["app/page.tsx", "lib/utils.ts"])).toEqual([]);
  });
  it("stacks every page with one space between its sections", () => {
    const own = /page-stack|page-full|page-gate|page-center|bench-wide|bench-fit|frame-xl|LegalPage|GuideClient|LabHub|QuizHub|LessonView|LessonPage|<article/;
    expect(code.filter(file => /^app\/(?:.*\/)?page\.tsx$/.test(file.name) && !own.test(file.text)).map(file => file.name)).toEqual([]);
  });
});

describe("links", () => {
  // docs/DESIGN_SYSTEM.md, Links: a link in the content is `text-link` (green, underlined), a link in a
  // list that is already navigation is `text-link-quiet` (grey, underlined). Each brings its own colour,
  // underline, hover and focus, so a class list adds neither, and a page cannot grow a third look.
  const strings = (file: { text: string }) => [...file.text.matchAll(/["`]([^"`\n]*)["`]/g)].map(match => match[1]);
  const linkClass = /(?<![\w-])text-link(?:-quiet)?(?![\w-])/;
  const ownLook = /(?<![\w-])(?:[\w-]+:)*(?:text-(?:foreground|muted-foreground|current|primary(?:-text)?|(?:success|warning|danger|highlight|info)-text)|underline(?:-offset-\S+)?|no-underline|decoration-\S+)(?![\w-])/;
  it("gives a link no colour or underline of its own beside text-link", () => {
    expect(code.flatMap(file => strings(file).filter(list => linkClass.test(list) && ownLook.test(list)).map(list => `${file.name} ${list}`))).toEqual([]);
  });
  it("underlines with the link classes, never with Tailwind's underline utilities", () => {
    // Home's feature index underlines a row's title on hover beside its chevron (owner, PR 180); the shadcn copies keep their own.
    const allowed = ["components/home/feature-map.tsx"];
    const underline = /^(?:[\w-]+:)*(?:underline|no-underline|underline-offset-\S+|decoration-\S+)$/;
    expect(code.filter(file => !file.name.startsWith("components/ui/") && !allowed.includes(file.name))
      .flatMap(file => strings(file).flatMap(list => list.split(/[\s${}]+/)).filter(name => underline.test(name)).map(name => `${file.name} ${name}`))).toEqual([]);
  });
  it("draws lesson text links and the kit's link button with text-link", () => {
    const css = styles.find(file => file.name === "app/globals.css")!.text;
    expect(css).toMatch(/\.prose-lesson a \{\s*@apply text-link;/);
    expect(code.find(file => file.name === "components/ui/button.tsx")!.text).toContain('link: "text-link"');
  });
  it("hands a link on a coloured field the field's ink", () => {
    const trace = styles.find(file => file.name === "app/trace.css")!.text;
    expect(trace).toMatch(/@utility field \{[^}]*--link-ink: currentColor;/);
    const flow = styles.find(file => file.name === "app/flow.css")!.text;
    expect(flow).toMatch(/@utility text-link \{\s*color: var\(--link-ink, var\(--primary-text\)\);/);
    expect(flow).toMatch(/@utility text-link-quiet \{\s*color: var\(--link-ink, var\(--muted-foreground\)\);/);
  });
  it("answers the keyboard as it answers the mouse", () => {
    // docs/DESIGN_SYSTEM.md, Links: link text, the wedge in a press, the Guide's compass and the
    // arrow of a link out answer hover and keyboard focus alike, also inside a larger link.
    const flow = styles.find(file => file.name === "app/flow.css")!.text;
    const trace = styles.find(file => file.name === "app/trace.css")!.text;
    expect(flow.match(/&:is\(:hover, :focus-visible\),\s*:is\(a:hover, a:focus-visible\) & \{/g)).toHaveLength(2);
    expect(trace).toMatch(/:where\(a:hover, a:focus-visible, button:hover, button:focus-visible\) > & \{\s*translate:/);
    expect(flow).toMatch(/\.guide-link:is\(:hover, :focus-visible\) > svg \{/);
    expect(flow).toMatch(/:is\(a:hover, a:focus-visible\) \.link-out \{/);
    expect(code.find(file => file.name === "components/guide-link.tsx")!.text).toMatch(/className="guide-link /);
  });
  it("holds the sign-in form in its own column from the first paint", () => {
    // The brand side follows the form in the HTML; a page painted before it arrives must not move the form.
    const trace = styles.find(file => file.name === "app/trace.css")!.text;
    expect(trace).toMatch(/@media \(width >= 64rem\) \{[^@]*\.gate-form \{\s*grid-row: 1;\s*grid-column: 2;/);
    expect(trace).toMatch(/\.gate-side \{[^}]*grid-row: 1;\s*grid-column: 1;/);
  });
  it("says and shows that a link opens a new tab", () => {
    // New tab is written in sr-only and shown by the ExternalLink arrow, which carries link-out. The app's
    // own pages; the embed route is a bare page for other sites, where every link has to leave the frame.
    const uncommented = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    const opens = code.filter(file => file.name.endsWith(".tsx") && /target="_blank"/.test(uncommented(file.text)));
    expect(opens.length).toBeGreaterThan(0);
    for (const file of opens) {
      expect(file.text, file.name).toContain("(opens in a new tab)");
      expect(file.text, file.name).toMatch(/<ExternalLink [^>]*className="link-out[ "]/);
    }
    expect(code.flatMap(file => [...file.text.matchAll(/<ExternalLink [^>]*\/>/g)].filter(match => !/className="link-out[ "]/.test(match[0])).map(match => `${file.name} ${match[0]}`))).toEqual([]);
  });
});

describe("frame", () => {
  it("puts every page on one grid with three inner lines", () => {
    // The page grid is `frame` (trace.css): 3 / 9, 6 / 6 and 8 / 4, with a 2rem gap.
    // The course card keeps the staging 5 / 7 card by the owner's decision (2026-12-01).
    expect(find(code, /lg:grid-cols-12|xl:grid-cols-12/, ["components/course-card.tsx", "app/courses/page.tsx", "components/lab/lab-hub.tsx"])).toEqual([]);
    // Two grids of their own, two columns wide, inside a panel and the footer.
    expect(find(code, /(?:lg|xl):col-span-(?:1|2|5|7|10|11)(?!\d)/, ["components/lesson/activities/turtle-draw.tsx", "components/shell/site-footer.tsx", "components/course-card.tsx", "app/courses/page.tsx", "app/courses/[course]/page.tsx"])).toEqual([]);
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
  const ROLES = ["fg", "keyword", "string", "number", "comment", "operator", "def", "builtin", "meta", "round", "square", "curly"];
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
    // Outside the stylesheet: the pages that render without it (the error page and the public code embed), and the canvas that measures the wordmark.
    expect(find(code, /font-family|fontFamily/, ["app/global-error.tsx", "app/p/[id]/embed/route.ts", "components/flow/wordmark-lines.tsx"])).toEqual([]);
  });
});
