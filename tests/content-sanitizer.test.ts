import { readdirSync, readFileSync } from "node:fs";
import { marked } from "marked";
import { describe, expect, it } from "vite-plus/test";

// The index plus every lazily loaded lesson body: splitting must not shrink what this guard scans.
const contentDir = new URL("../src/content/", import.meta.url);
const bundle = [
  readFileSync(new URL("bundle.json", contentDir), "utf8"),
  ...readdirSync(new URL("lessons/", contentDir)).map((file) => readFileSync(new URL(`lessons/${file}`, contentDir), "utf8")),
].join("\n");
// The build (script/content/html.mjs) is the single place lesson HTML is sanitized.
const builder = readFileSync(new URL("../script/content/html.mjs", import.meta.url), "utf8");
const lessonBuilder = readFileSync(new URL("../script/content/lesson-body.mjs", import.meta.url), "utf8");

/** A complete ladder text carries all three tier headings. */
function isLadderText(text: string): boolean {
  return text.includes("🟢 Foundation") && text.includes("🟡 Building Up") && text.includes("🔴 Mastery");
}

describe("lesson content sanitization", () => {
  it("ships no active content in rendered lesson HTML", () => {
    expect(bundle).not.toMatch(/<script[\s>]/i);
    expect(bundle).not.toMatch(/ on[a-z]+\s*=/i);
    expect(bundle).not.toMatch(/javascript:/i);
    expect(bundle).not.toMatch(/data:text\/html/i);
    expect(bundle).not.toContain("<iframe");
    expect(bundle).not.toContain("<form");
    expect(bundle).not.toContain("<object");
    expect(bundle).not.toContain("<embed");
  });

  it("keeps the authored diagram styling the sanitizer must preserve", async () => {
    // The 2.0 lessons author no gradient diagrams today, so check the allowlist
    // itself instead of searching the bundle for a sample.
    const { sanitize } = await import("../script/content/html.mjs");
    const svg = sanitize('<svg viewBox="0 0 10 10"><defs><linearGradient id="g"><stop offset="0" stop-color="red" stop-opacity="0.5"/></linearGradient></defs>'
      + '<line x1="0" y1="0" x2="10" y2="10" stroke="red" stroke-dasharray="2 2"/></svg>');
    expect(svg).toContain('stop-opacity="0.5"');
    expect(svg).toContain('stroke-dasharray="2 2"');
  });

  it("sanitizes at a single build-time choke point without import side effects", () => {
    expect(builder).toContain("allowVulnerableTags: false");
    // Lesson HTML reaches the bundle only through html.mjs helpers, never raw marked output.
    expect(lessonBuilder).not.toMatch(/from "marked"|sanitize-html/);
  });

  it("strips active content from authored HTML at build time", async () => {
    const { sanitize, markdownHtml } = await import("../script/content/html.mjs");
    const html = sanitize('<p onclick="x()">a</p><script>alert(1)</script><a href="javascript:alert(1)">b</a><iframe src="//e"></iframe>');
    expect(html).toBe("<p>a</p><a>b</a>");
    expect(markdownHtml("**ok** <img src=x onerror=alert(1)>")).toBe("<p><strong>ok</strong> </p>\n");
    expect(sanitize("")).toBe("");
  });
});

// ---------------------------------------------------------------------------
// Ladder content-integrity guards
//
// The fixed-offset slicing that used to live in script/apply-ladder-learning.ts
// (`existingConcept.slice(800, 2200)` etc.) shipped mangled ladder text: doubled
// tier headings, unbalanced code fences, mid-word fragments such as
// "sername = username", and markdown headings parsed inside code blocks. The
// same predicate set flagged 52/72 lessons at the pre-repair commit and 0/72
// after script/repair-ladder-content.mjs rebuilt (52 lessons) and synced (20
// lessons) the three source mirrors. Keep this predicate set identical to the
// repair tool's so the guard keeps failing for the same damage it repaired.
// ---------------------------------------------------------------------------
const countOccurrences = (text: string, re: RegExp) => (text.match(re) || []).length;
const hasBalancedFences = (text: string) => countOccurrences(text, /^[ \t]*```/gm) % 2 === 0;
const hasDuplicateLadderSections = (text: string) =>
  countOccurrences(text, /🟡 Building Up/g) > 1 ||
  countOccurrences(text, /🔴 Mastery/g) > 1 ||
  countOccurrences(text, /Enterprise Scale Context/g) > 1 ||
  countOccurrences(text, /Simple Foundation Example/g) > 1;
const hasMarkdownInsideFences = (text: string) => {
  const fenced = (text.match(/```[\s\S]*?```/g) || []).join("\n");
  return (
    /(^|\n)#{2,6}\s+\S/.test(fenced) ||
    /(^|\n)\s*#{1,6}\s*[🟢🟡🔴]/.test(fenced) ||
    /<\/(?:p|li|ul|ol|h[1-6]|strong|em|code|pre|table)>/.test(fenced)
  );
};
const hasMidWordProbe = (text: string) => {
  const outsideCode = text.replace(/```[\s\S]*?```/g, "\n").replace(/<pre[\s\S]*?<\/pre>/gi, "\n");
  return /(^|\n)#{1,6} [^\n]*\n[a-z]{1,4}(\s|$)/.test(outsideCode);
};
const slicingFragments = (text: string) => {
  const hits: string[] = [];
  if (/(?<![A-Za-z_])sername\s*=\s*username/.test(text)) hits.push("sername");
  if (/(^|\n)ndation Example:/.test(text)) hits.push("ndation");
  if (/(?<![A-Za-z])de> are often/.test(text)) hits.push("de>");
  if (/dynamic obje(?=[^a-z]|$)/m.test(text)) hits.push("dynamic obje");
  if (/└── PermissionError<\/p>/.test(text)) hits.push("tree</p>");
  if (/(?<![A-Za-z])ct-cr/.test(text)) hits.push("ct-cr");
  return hits;
};
const corruptionProblems = (text: string) => {
  const problems: string[] = [];
  if (!hasBalancedFences(text)) problems.push("unbalanced code fences");
  if (isLadderText(text) && hasDuplicateLadderSections(text)) problems.push("duplicated ladder sections");
  if (hasMarkdownInsideFences(text)) problems.push("markdown/HTML inside a code fence");
  if (hasMidWordProbe(text)) problems.push("mid-word fragment after heading");
  const fragments = slicingFragments(text);
  if (fragments.length > 0) problems.push(`slicing fragments: ${fragments.join(",")}`);
  return problems;
};

describe("lesson ladder content integrity", () => {
  it("ships no corrupted ladder text in any source mirror slot", () => {
    const failures: string[] = [];
    let scanned = 0;
    const check = (label: string, text: unknown) => {
      if (typeof text !== "string" || text.length === 0) return;
      scanned += 1;
      const problems = corruptionProblems(text);
      if (problems.length > 0) failures.push(`${label}: ${problems.join("; ")}`);
    };

    for (const file of readdirSync(new URL("../content/lessons/", import.meta.url))) {
      if (!file.endsWith(".json")) continue;
      const lesson = JSON.parse(readFileSync(new URL(`../content/lessons/${file}`, import.meta.url), "utf8"));
      check(`content/lessons/${file}#TL`, lesson.concept_explanation);
      check(`content/lessons/${file}#EC`, lesson.enriched_content?.concept_explanation);
    }
    // Guards against a silently empty scan (one concept_explanation per lesson, 72 lessons).
    expect(scanned).toBeGreaterThanOrEqual(72);
    expect(failures).toEqual([]);
  });

  it("renders concept_html without duplicated ladder sections or headings inside code", () => {
    const failures: string[] = [];
    let scanned = 0;
    const renderedDir = new URL("../src/content/lessons/", import.meta.url);
    for (const file of readdirSync(renderedDir)) {
      if (!file.endsWith(".json")) continue;
      const doc = JSON.parse(readFileSync(new URL(`lessons/${file}`, new URL("../src/content/", import.meta.url)), "utf8"));
      const html: unknown = doc.enriched?.concept_html;
      if (typeof html !== "string" || html.length === 0) continue;
      scanned += 1;
      const problems: string[] = [];
      if (countOccurrences(html, /<pre[\s>]/g) !== countOccurrences(html, /<\/pre>/g)) {
        problems.push("unbalanced <pre> tags");
      }
      for (const region of html.match(/<pre[\s\S]*?<\/pre>/g) ?? []) {
        if (/<h[1-6][\s>]/i.test(region)) {
          problems.push("heading parsed inside <pre>");
          break;
        }
        if (region.includes("```")) {
          problems.push("code fence inside <pre>");
          break;
        }
      }
      if (countOccurrences(html, /🟡 Building Up/g) > 1) problems.push("duplicated Building Up section");
      if (countOccurrences(html, /🔴 Mastery/g) > 1) problems.push("duplicated Mastery section");
      if (problems.length > 0) failures.push(`src/content/lessons/${file}: ${problems.join("; ")}`);
    }
    expect(scanned).toBeGreaterThanOrEqual(10);
    expect(failures).toEqual([]);
  });

});
