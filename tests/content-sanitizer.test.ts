import { readdirSync, readFileSync } from "node:fs";
import { marked } from "marked";
import { describe, expect, it } from "vite-plus/test";
import {
  buildLadderConceptExplanation,
  isLadderText,
} from "../script/apply-ladder-learning";

// The index plus every lazily loaded lesson body: splitting must not shrink what this guard scans.
const contentDir = new URL("../src/content/", import.meta.url);
const bundle = [
  readFileSync(new URL("bundle.json", contentDir), "utf8"),
  ...readdirSync(new URL("lessons/", contentDir)).map((file) => readFileSync(new URL(`lessons/${file}`, contentDir), "utf8")),
].join("\n");
const converter = readFileSync(
  new URL("../script/convert-enriched-to-blocks.ts", import.meta.url),
  "utf8",
);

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

  it("keeps the authored diagram styling the sanitizer must preserve", () => {
    expect(bundle).toContain("stop-opacity");
    expect(bundle).toContain("stroke-dasharray");
  });

  it("sanitizes at a single build-time choke point without import side effects", () => {
    expect(converter).toContain("sanitizeLessonHtml");
    expect(converter).toContain("allowVulnerableTags: false");
    expect(converter).toContain("pathToFileURL(process.argv[1]");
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

const generatorSource = readFileSync(
  new URL("../script/apply-ladder-learning.ts", import.meta.url),
  "utf8",
);
const syntheticMeta = {
  shortConcept: "Synthetic Concept",
  analogy: "A synthetic analogy for testing.",
  introSnippet: 'print("synthetic")',
  productionContext: "Synthetic enterprises run synthetic workloads at scale.",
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
    for (const file of readdirSync(new URL("../content/enriched/", import.meta.url))) {
      if (!file.endsWith(".json")) continue;
      const doc = JSON.parse(readFileSync(new URL(`../content/enriched/${file}`, import.meta.url), "utf8"));
      check(`content/enriched/${file}#TL`, doc.concept_explanation);
      check(`content/enriched/${file}#EC`, doc.enriched_content?.concept_explanation);
    }
    for (const file of readdirSync(new URL("../data/curriculum/enriched/", import.meta.url))) {
      if (!file.endsWith(".json")) continue;
      const doc = JSON.parse(readFileSync(new URL(`../data/curriculum/enriched/${file}`, import.meta.url), "utf8"));
      for (const item of doc.lessons ?? []) {
        const id = item.lesson_id ?? item.id ?? "?";
        check(`curriculum/${file}#${id}#TL`, item.concept_explanation);
        check(`curriculum/${file}#${id}#EC`, item.enriched_content?.concept_explanation);
      }
    }

    // Guards against a silently empty scan (72 lessons x 2 mirrors + curriculum = 289 strings).
    expect(scanned).toBeGreaterThan(280);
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

  it("ships lesson blocks without duplicated ladder headings or slicing fragments", () => {
    const failures: string[] = [];
    let lessonsWithBlocks = 0;
    for (const file of readdirSync(new URL("../src/content/lessons/", import.meta.url))) {
      if (!file.endsWith(".json")) continue;
      const doc = JSON.parse(readFileSync(new URL(`../src/content/lessons/${file}`, import.meta.url), "utf8"));
      const blocks: unknown[] = Array.isArray(doc.blocks) ? doc.blocks : [];
      if (blocks.length === 0) continue;
      lessonsWithBlocks += 1;

      const headingCounts = new Map<string, number>();
      for (const block of blocks as Array<{ type?: string; text?: unknown }>) {
        if (block?.type === "heading" && typeof block.text === "string") {
          headingCounts.set(block.text, (headingCounts.get(block.text) ?? 0) + 1);
        }
      }
      const duplicated = [...headingCounts.entries()].filter(
        ([text, occurrences]) =>
          occurrences > 1 &&
          /🟢|🟡|🔴|Foundation|Building Up|Mastery|Enterprise|Simple Foundation/.test(text),
      );
      if (duplicated.length > 0) {
        failures.push(
          `${file}: duplicated ladder headings ${duplicated.map(([text, n]) => `${JSON.stringify(text)} x${n}`).join(", ")}`,
        );
      }
      const fragments = slicingFragments(JSON.stringify(blocks));
      if (fragments.length > 0) failures.push(`${file}: slicing fragments ${fragments.join(",")}`);
    }
    expect(lessonsWithBlocks).toBeGreaterThanOrEqual(70);
    expect(failures).toEqual([]);
  });
});

describe("ladder generator behavior", () => {
  it("is a no-op over every lesson whose render-selected concept is already ladder text", () => {
    let ladderLessons = 0;
    for (const file of readdirSync(new URL("../content/lessons/", import.meta.url))) {
      if (!file.endsWith(".json")) continue;
      const lesson = JSON.parse(readFileSync(new URL(`../content/lessons/${file}`, import.meta.url), "utf8"));
      const selected: string = lesson.enriched_content?.concept_explanation || lesson.concept_explanation || "";
      if (!isLadderText(selected)) continue;
      ladderLessons += 1;
      const rebuilt = buildLadderConceptExplanation(file.replace(/\.json$/, ""), lesson, syntheticMeta, []);
      expect(rebuilt, `generator must not rewrite ${file}`).toBe(selected);
    }
    expect(ladderLessons).toBeGreaterThanOrEqual(52);
  });

  it("splits unnumbered long concepts on paragraph boundaries without slicing text", () => {
    const paragraphs = [
      "Foundation paragraph introduces the vocabulary a newcomer needs before typing any code.",
      "Intermediate paragraph walks through one complete pattern from the first line to the last.",
      "Advanced paragraph discusses runtime tradeoffs and the shapes of production workloads.",
      "Closing paragraph that previously fell inside the fixed-offset slice window and lost its tail.",
    ];
    const rebuilt = buildLadderConceptExplanation(
      "synthetic-unnumbered",
      { concept_explanation: paragraphs.join("\n\n") },
      syntheticMeta,
      ["variables"],
    );
    expect(rebuilt).toContain("🟢 Foundation");
    expect(rebuilt).toContain("🟡 Building Up");
    expect(rebuilt).toContain("🔴 Mastery");
    for (const paragraph of paragraphs) expect(rebuilt).toContain(paragraph);
    expect(corruptionProblems(rebuilt)).toEqual([]);
  });

  it("keeps comment lines inside <pre> code blocks out of headings (Format-3 sections)", () => {
    const contentWithComment =
      "<p>Pure syntactic sugar:</p><pre><code>@announce\ndef task():\n    pass\n\n# Syntactically and semantically identical to:\ndef task():\n    pass</code></pre>";
    // Control: marked alone turns the in-code comment into a heading when the
    // <pre> tag is glued to the closing </p>, the exact damage normalizeHtmlBlocks
    // prevents by giving every <pre> its own paragraph.
    expect(marked.parse(contentWithComment)).toMatch(/<h[1-6][\s>]/i);

    const rebuilt = buildLadderConceptExplanation(
      "synthetic-sections",
      {
        description: "Decorators rewrite functions at definition time.",
        sections: [
          { title: "Basic Syntax", content: contentWithComment },
          { title: "Core Mechanics", content: "<p>Wrappers run before the wrapped function.</p>" },
          { title: "Advanced Patterns", content: "<p>Stacking order matters.</p>" },
          { title: "Edge Cases", content: "<p>Local state can leak across calls.</p>" },
        ],
      },
      syntheticMeta,
      [],
    );
    const html = marked.parse(rebuilt) as string;
    const preRegions = html.match(/<pre[\s\S]*?<\/pre>/g) ?? [];
    expect(preRegions.length).toBeGreaterThan(0);
    for (const region of preRegions) {
      expect(region).not.toMatch(/<h[1-6][\s>]/i);
      expect(region).not.toMatch(/<\/p>/);
    }
    expect(html).toContain("# Syntactically and semantically identical to:");
  });

  it("keeps the generator free of fixed-offset slicing and safe to import", () => {
    expect(generatorSource).not.toContain("existingConcept.slice(");
    expect(generatorSource).toContain("isLadderText(existingConcept)");
    expect(generatorSource).toContain("normalizeHtmlBlocks(");
    expect(generatorSource).toContain("import.meta.url === pathToFileURL(process.argv[1]");
  });
});
