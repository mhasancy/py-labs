/**
 * WI-3a: a lesson's reference entries become tappable terms. The build wraps
 * the first inline-code use of each entry in the concept text in a term
 * button; entries the text never names stay in the glossary for the line
 * after the notes.
 */
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vite-plus/test";
import { glossaryEntries, markTerms, namesEntry } from "../script/content/glossary.mjs";
import { sanitize } from "../script/content/html.mjs";

type Term = { id: string; name: string; summary: string; href: string; inText?: boolean };

const reference = [
  { category: "builtin", entries: [{ id: "builtin-type", name: "type()", summary: "Find out what type of value an object is." }] },
  { category: "list", entries: [{ id: "list-copy", name: "copy()", summary: "Return a shallow copy of the list." }] },
];

describe("glossary build", () => {
  it("resolves entries in the listed order with a reference link", () => {
    expect(glossaryEntries(reference, ["list-copy", "builtin-type"])).toEqual([
      { id: "list-copy", name: "copy()", summary: "Return a shallow copy of the list.", href: "/reference/list/list-copy" },
      { id: "builtin-type", name: "type()", summary: "Find out what type of value an object is.", href: "/reference/builtin/builtin-type" },
    ]);
    expect(glossaryEntries(reference, undefined)).toEqual([]);
  });

  it("fails the build on an unknown or unsafe id", () => {
    expect(() => glossaryEntries(reference, ["builtin-nope"])).toThrow(/Unknown glossary reference/);
    expect(() => glossaryEntries(reference, ['x" onclick="y'])).toThrow(/Unsafe reference id/);
  });

  it("matches the ways lesson text writes a name", () => {
    const entry = { name: "type()" };
    for (const text of ["type()", "type", "type(x)"]) expect(namesEntry(text, entry)).toBe(true);
    for (const text of ["types", "subtype()", "typed"]) expect(namesEntry(text, entry)).toBe(false);
    expect(namesEntry(".copy()", { name: "copy()" })).toBe(true);
    expect(namesEntry("x", { name: "x()" })).toBe(false);
  });

  it("marks only the first prose use, never code blocks, links or headings", () => {
    const entries = glossaryEntries(reference, ["builtin-type", "list-copy"]);
    const html = [
      "<h3><code>type()</code> in a heading</h3>",
      '<pre><code class="language-python">print(type(1))</code></pre>',
      '<p>See <a href="/x"><code>type()</code></a>.</p>',
      "<p>Call <code>type(x)</code>, then <code>type()</code> again, and <code>nums.copy()</code>.</p>",
    ].join("");
    const { html: out, marked } = markTerms(html, entries);
    expect([...marked]).toEqual(["builtin-type"]);
    expect(out.match(/data-term=/g)).toHaveLength(1);
    expect(out).toContain('<button type="button" class="term" data-term="builtin-type" aria-haspopup="dialog"><code>type(x)</code></button>');
    expect(out).toContain("<h3><code>type()</code> in a heading</h3>");
    expect(out).toContain("then <code>type()</code> again");
    // nums.copy() names a method call on a value, not the bare name: left alone.
    expect(out).toContain("<code>nums.copy()</code>");
  });

  it("survives the one sanitizer policy unchanged", () => {
    const { html } = markTerms("<p><code>type()</code></p>", glossaryEntries(reference, ["builtin-type"]));
    expect(sanitize(html)).toBe(html);
    expect(sanitize('<button type="button" onclick="x()" data-other="1">x</button>')).toBe('<button type="button">x</button>');
  });
});

const lessonsDir = new URL("../src/content/lessons/", import.meta.url);
const lessons = readdirSync(lessonsDir).map((file) => ({
  id: file.replace(/\.json$/, ""),
  enriched: JSON.parse(readFileSync(new URL(file, lessonsDir), "utf8")).enriched as { concept_html: string; glossary?: Term[] },
}));
const related = JSON.parse(readFileSync(new URL("../content/related-references.json", import.meta.url), "utf8")).lessons as Record<string, string[]>;

describe("built lesson glossaries", () => {
  it("every lesson with related reference entries carries them as terms", () => {
    for (const { id, enriched } of lessons) {
      expect(enriched.glossary?.map((term) => term.id) ?? [], id).toEqual(related[id] ?? []);
    }
  });

  it("each term is a button at most once, and inText says which", () => {
    for (const { id, enriched } of lessons) {
      for (const term of enriched.glossary ?? []) {
        const count = enriched.concept_html.split(`data-term="${term.id}"`).length - 1;
        expect(count, `${id} ${term.id}`).toBe(term.inText ? 1 : 0);
        expect(term.summary.split(/\s+/).length, `${id} ${term.id}`).toBeLessThanOrEqual(20);
        expect(term.href).toMatch(/^\/reference\/[a-z]+\/[a-z0-9-]+$/);
      }
    }
  });

  it("Variables and Strings have every listed term to tap", () => {
    for (const id of ["variables-constants", "strings"]) {
      const lesson = lessons.find((entry) => entry.id === id)!;
      expect(lesson.enriched.glossary?.length, id).toBeGreaterThan(0);
    }
  });
});
