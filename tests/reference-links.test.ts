import { describe, expect, it } from "vite-plus/test";
import { buildContent, USED_IN_LIMIT } from "../script/content/build.mjs";
import {
  brokenReferenceLinks,
  codeOnly,
  linkInlineCode,
  linkNote,
  referenceForSnippet,
  referenceIndex,
  referencesInCode,
} from "../script/content/reference-links.mjs";

const entry = (id: string, name: string, signature: string) => ({ id, name, signature });
const reference = [
  { category: "builtin", entries: [entry("builtin-print", "print()", "print(*objects)"), entry("builtin-range", "range()", "range(stop)"), entry("builtin-len", "len()", "len(s)"), entry("builtin-sum", "sum()", "sum(iterable)")] },
  { category: "list", entries: [entry("list-append", "append()", "list.append(item)"), entry("list-count", "count()", "list.count(x)"), entry("list-pop", "pop()", "list.pop()")] },
  { category: "string", entries: [entry("str-split", "split()", "str.split(sep)"), entry("str-count", "count()", "str.count(sub)"), entry("str-join", "join()", "str.join(items)")] },
  { category: "dict", entries: [entry("dict-get", "get()", "dict.get(key)"), entry("dict-pop", "pop()", "dict.pop(key)")] },
  { category: "file", entries: [entry("file-close", "close()", "file.close()")] },
];
const index = referenceIndex(reference);
const ids = (code: string) => referencesInCode(code, index).map((target: { id: string }) => target.id);

describe("reference matcher", () => {
  it("matches whole names in code, never a longer name that contains one", () => {
    expect(ids("sprint(1)\nreprint = 2\nprint(3)")).toEqual(["builtin-print"]);
    expect(ids("my_len(x)")).toEqual([]);
    expect(ids("def print(x):\n    pass")).toEqual([]);
  });

  it("matches typed methods such as str.split, and ignores module functions with the same name", () => {
    expect(ids('str.split("a b")')).toEqual(["str-split"]);
    expect(ids('import re\nre.split(",", text)')).toEqual([]);
    expect(ids("os.path.join(a, b)")).toEqual([]);
  });

  it("skips names inside strings and comments, but reads f-string expressions", () => {
    expect(ids('# print(1)\nmessage = "use len() here"')).toEqual([]);
    expect(ids('print(f"{len(items)} items")')).toEqual(["builtin-print", "builtin-len"]);
    expect(codeOnly('x = "a # b"  # note')).toBe('x = ""  ');
  });

  it("links a shared or generic method only with evidence of the type", () => {
    expect(ids("names = []\nnames.append(1)")).toEqual(["list-append"]);
    expect(ids("items.count(3)")).toEqual([]);
    expect(ids('words = ["a"]\nwords.count("a")')).toEqual(["list-count"]);
    expect(ids('"hello".count("l")')).toEqual(["str-count"]);
    expect(ids('", ".join(names)')).toEqual(["str-join"]);
    expect(ids("conn.close()")).toEqual([]);
    expect(ids('with open("a.txt") as f:\n    f.close()')).toEqual(["file-close"]);
    expect(ids("settings = {}\nsettings.get('a')")).toEqual(["dict-get"]);
    expect(ids("queue = deque()\nqueue.append(1)")).toEqual([]);
  });

  it("names an entry for call-shaped inline code only", () => {
    const name = (snippet: string) => referenceForSnippet(snippet, index)?.id;
    expect(name("range()")).toBe("builtin-range");
    expect(name("range(5)")).toBe("builtin-range");
    expect(name("str.split")).toBe("str-split");
    expect(name(".append()")).toBe("list-append");
    expect(name("print(len(x))")).toBe("builtin-print");
    expect(name("range")).toBeUndefined();
    expect(name("count")).toBeUndefined();
    expect(name(".count()")).toBeUndefined();
    expect(name("sprint()")).toBeUndefined();
  });
});

describe("inline links", () => {
  it("links the first mention per section, never inside code blocks, headings or links", () => {
    const html = [
      "<h2>The <code>range()</code> function</h2>",
      "<p>Use <code>range()</code> and again <code>range(3)</code>.</p>",
      '<pre><code class="language-python">range()</code></pre>',
      '<p><a href="/x"><code>len()</code></a> then <code>len()</code></p>',
      "<h3>Next</h3>",
      "<p><code>range(2)</code></p>",
    ].join("");
    const out = linkInlineCode(html, index);
    expect(out.match(/href="\/reference\/builtin\/builtin-range"/g)).toHaveLength(2);
    expect(out).toContain('<h2>The <code>range()</code> function</h2>');
    expect(out).toContain('<pre><code class="language-python">range()</code></pre>');
    expect(out).toContain('<a href="/reference/builtin/builtin-len" class="reference-link"><code>len()</code></a></p>');
    expect(out).toContain("again <code>range(3)</code>");
  });

  it("never links code inside a glossary term button, and links the next mention instead", () => {
    const term = '<button type="button" class="term" data-term="builtin-range" aria-haspopup="dialog"><code>range()</code></button>';
    const out = linkInlineCode(`<p>Loop over ${term}. Then <code>range(5)</code>.</p>`, index);
    expect(out).toContain(term);
    expect(out).not.toMatch(/<button[^>]*>(?:(?!<\/button>)[\s\S])*<a /);
    expect(out).toContain('<a href="/reference/builtin/builtin-range" class="reference-link"><code>range(5)</code></a>');
  });

  it("turns plain call forms in a cheat sheet note into linked code, once per section", () => {
    const linked = new Set<string>();
    expect(linkNote("Let sum() start from 0.", index, linked)).toBe(
      'Let <a href="/reference/builtin/builtin-sum" class="reference-link"><code>sum()</code></a> start from 0.',
    );
    expect(linkNote("Call sum() again or groupdict().", index, linked)).toBe("Call <code>sum()</code> again or groupdict().");
  });

  it("finds reference links that point at no entry", () => {
    expect(brokenReferenceLinks('<a href="/reference/builtin/builtin-len">', index)).toEqual([]);
    expect(brokenReferenceLinks('{"html":"<a href=\\"/reference/list\\">"}', index)).toEqual([]);
    expect(brokenReferenceLinks('<a href="/reference/builtin/nope">', index)).toEqual(["/reference/builtin/nope"]);
  });
});

describe("the committed course", () => {
  const { files } = buildContent("content");
  const bundle = JSON.parse(files.get("bundle.json")!);
  const entries = bundle.reference.flatMap((group: { entries: { id: string; usedIn?: { lessonId: string }[] }[] }) => group.entries);

  it("has no reference link to a missing entry in any generated file", () => {
    const all = referenceIndex(bundle.reference);
    expect([...files].flatMap(([path, text]) => brokenReferenceLinks(text, all).map((url: string) => `${path}: ${url}`))).toEqual([]);
  });

  it("lists lessons under entries, at most six each, and links range() in the for loop lesson", () => {
    expect(entries.filter((item: { usedIn?: unknown[] }) => item.usedIn?.length).length).toBeGreaterThan(60);
    expect(Math.max(...entries.map((item: { usedIn?: unknown[] }) => item.usedIn?.length ?? 0))).toBeLessThanOrEqual(USED_IN_LIMIT);
    const range = entries.find((item: { id: string }) => item.id === "builtin-range");
    expect(range.usedIn.map((lesson: { lessonId: string }) => lesson.lessonId)).toContain("for-loop");
    const forLoop = JSON.parse(files.get("lessons/for-loop.json")!);
    // Any call form: with WI-3a's term buttons, the first `range()` is a term and a later mention links.
    expect(forLoop.enriched.concept_html).toMatch(/<a href="\/reference\/builtin\/builtin-range" class="reference-link"><code>range\([^<]*\)<\/code><\/a>/);
  });
});
