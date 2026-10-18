/**
 * One-off repair for concept_explanation corruption produced by the fixed-offset
 * slicing paths that used to live in script/apply-ladder-learning.ts
 * (`existingConcept.slice(800, 2200)` etc.). The mangling is multi-generational:
 * the old builder was re-run over its own output, so stored text contains
 * duplicated ladder headings, empty mastery sections and mid-word fragments such
 * as "sername = username" or "ndation Example:".
 *
 * Two repair modes, both reassembling only from already-authored material:
 *
 *   rebuild — the render-selected text (`enriched_content.concept_explanation ||
 *   concept_explanation`, the same selection script/content.mjs makes) is
 *   corrupted. Rebuild it from the clean structured fields the corruption never
 *   touched: sections[] (Format 3) or mental_model / what_happens_under_the_hood /
 *   best_practices (Format 2), plus LESSON_METADATA (analogy, intro snippet,
 *   production context) and PREREQUISITES_MAP from script/apply-ladder-learning.ts.
 *
 *   sync — the render-selected text is clean, but a stale mirror slot still
 *   carries corrupted text (e.g. the top-level concept_explanation the blocks
 *   converter reads, or a content/enriched / curriculum mirror). Copy the
 *   canonical render-selected text over the corrupted slot; clean authored
 *   variants are never clobbered.
 *
 * Usage:
 *   node script/repair-ladder-content.mjs            # dry run: report only
 *   node script/repair-ladder-content.mjs --apply    # write the repaired fields
 *
 * Writes, for every repaired lesson:
 *   content/lessons/<id>.json        concept_explanation / enriched_content.concept_explanation (where present)
 *   content/enriched/<id>.json       concept_explanation / enriched_content.concept_explanation (where present)
 *   data/curriculum/enriched/*.json  lesson.concept_explanation / lesson.enriched_content.concept_explanation (where present)
 *
 * After --apply, regenerate the derived mirrors: `pnpm convert:blocks`
 * (which runs script/content.mjs itself).
 */
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { marked } from "marked";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const apply = process.argv.includes("--apply");

// ---------------------------------------------------------------------------
// Extract LESSON_METADATA / PREREQUISITES_MAP from the generator (string-aware
// brace matching; the generator file is never imported because importing it
// executes its top-level pipeline).
// ---------------------------------------------------------------------------
function extractObjectLiteral(file, name) {
  const src = readFileSync(file, "utf8");
  const start = src.indexOf(`const ${name}`);
  if (start < 0) throw new Error(`const ${name} not found in ${file}`);
  const assign = src.indexOf("= {", start);
  if (assign < 0) throw new Error(`assignment for ${name} not found`);
  let depth = 0, inStr = null, esc = false;
  for (let j = assign + 2; j < src.length; j++) {
    const c = src[j];
    if (inStr) {
      if (esc) esc = false;
      else if (c === "\\") esc = true;
      else if (c === inStr) inStr = null;
      continue;
    }
    if (c === "'" || c === '"' || c === "`") { inStr = c; continue; }
    if (c === "{") depth++;
    else if (c === "}" && --depth === 0) {
      return eval("(" + src.slice(assign + 2, j + 1) + ")");
    }
  }
  throw new Error(`closing brace for ${name} not found`);
}

const generator = join(here, "apply-ladder-learning.ts");
const LESSON_METADATA = extractObjectLiteral(generator, "LESSON_METADATA");
const PREREQUISITES_MAP = extractObjectLiteral(generator, "PREREQUISITES_MAP");

// ---------------------------------------------------------------------------
// Corruption predicates (also used by tests/content-sanitizer.test.ts).
// ---------------------------------------------------------------------------
const count = (text, re) => (text.match(re) || []).length;
const isBalanced = (text) => count(text, /^[ \t]*```/gm) % 2 === 0;
const hasDuplicateLadderSections = (text) =>
  count(text, /🟡 Building Up/g) > 1 ||
  count(text, /🔴 Mastery/g) > 1 ||
  count(text, /Enterprise Scale Context/g) > 1 ||
  count(text, /Simple Foundation Example/g) > 1;

function isCorrupted(text) {
  return !isBalanced(text) || hasDuplicateLadderSections(text) || /(^|\n)#{2,6}\s+\S/.test(text.match(/```[\s\S]*?```/g)?.join("\n") ?? "");
}

// ---------------------------------------------------------------------------
// Ladder builder — mirrors the fixed templates of the generator, never slices.
// ---------------------------------------------------------------------------
const PREREQ_LINE = (prereqs) =>
  prereqs.length > 0 ? prereqs.map((p) => `\`${p}\``).join(", ") : "None — absolute beginner friendly!";
const LADDER_HEADER = (id) =>
  `> 💡 **Prerequisites**: ${PREREQ_LINE(PREREQUISITES_MAP[id] || [])}\n` +
  `> 🎯 **Learning Ladder**: 🟢 Level 1 (Foundation) ➔ 🟡 Level 2 (Building Up) ➔ 🔴 Level 3 (Mastery)`;

const INTRO_BLOCK = (meta) => `#### 🟢 Simple Foundation Example:\n\`\`\`python\n${meta.introSnippet}\n\`\`\``;

// Section content is authored raw HTML. When a `<pre>` starts mid-line the
// preceding `<p>` opens a type-6 HTML block, which `marked` ends at the first
// blank line — so a blank line inside `<pre><code>` (seen in decorators,
// encapsulation-property and oop-classes) would turn the following `# comment`
// into an `<h1>` inside the code block. Giving every `<pre>` its own paragraph
// makes marked parse it as a type-1 HTML block, which blank lines cannot split.
const normalizeHtmlBlocks = (html) => {
  const parts = String(html).split(/(<pre(?=[\s>])[\s\S]*?<\/pre>)/i);
  let out = "";
  for (const part of parts) {
    if (/^<pre(?=[\s>])/i.test(part)) {
      out = out.replace(/\s+$/, "") + "\n\n" + part + "\n\n";
    } else {
      out += part;
    }
  }
  return out;
};

function buildLadder(id, lesson, enriched) {
  const meta = LESSON_METADATA[id];
  if (!meta) throw new Error(`Missing LESSON_METADATA for ${id}`);
  const sections = enriched.sections || lesson.sections || [];
  const mentalModel = enriched.mental_model || lesson.mental_model || "";
  const underTheHood = enriched.what_happens_under_the_hood || lesson.what_happens_under_the_hood || "";
  const bestPractices = enriched.best_practices || lesson.best_practices || [];
  const description = enriched.description || lesson.description || "";

  let foundationBody, buildingUpBody, masteryBody;

  if (sections.length > 0) {
    const sec0 = sections[0];
    const sec1 = sections[1] || sections[0];
    const sec2 = sections[2] || sec1;
    const secLast = sections[sections.length - 1];
    const usedTitles = new Set();
    const sectionBlock = (section) => {
      if (!section) return "";
      if (usedTitles.has(section.title)) return "";
      usedTitles.add(section.title);
      return `#### ${section.title}\n${normalizeHtmlBlocks(section.content || "")}`;
    };
    foundationBody = [
      meta.analogy,
      description ? `<p>${description}</p>` : "",
      normalizeHtmlBlocks(sec0?.content || ""),
      `> *"You can do this! Take it step-by-step from beginner to advanced."*`,
    ].filter(Boolean).join("\n\n");
    buildingUpBody = [sectionBlock(sec1), sec2 !== sec1 ? sectionBlock(sec2) : ""].filter(Boolean).join("\n\n");
    // A lesson with < 3 sections would reuse the same block above; avoid repeating it in mastery.
    const masterySection = usedTitles.has(secLast?.title) ? null : secLast;
    masteryBody = [
      masterySection ? sectionBlock(masterySection) : "",
      `#### Enterprise Scale Context\n${meta.productionContext}`,
    ].filter(Boolean).join("\n\n");
    foundationBody = [foundationBody, INTRO_BLOCK(meta)].filter(Boolean).join("\n\n");
  } else if (mentalModel || underTheHood) {
    foundationBody = [meta.analogy, mentalModel, `> *"You can do this! Take it step-by-step from beginner to advanced."*`]
      .filter(Boolean).join("\n\n");
    const bpList = bestPractices.length > 0
      ? `\n\n#### Practical Best Practices\n${bestPractices.map((b) => `- ${b}`).join("\n")}`
      : "";
    buildingUpBody = `Mastering ${meta.shortConcept} requires understanding both standard syntax patterns and common operational workflows.${bpList}`;
    masteryBody = [
      underTheHood ? `#### CPython Internals & Virtual Machine\n${underTheHood}` : "",
      `#### Enterprise Scale Context\n${meta.productionContext}`,
    ].filter(Boolean).join("\n\n");
    foundationBody = [foundationBody, INTRO_BLOCK(meta)].filter(Boolean).join("\n\n");
  } else {
    throw new Error(`${id}: no structured source (sections / mental_model / under_the_hood)`);
  }

  return `${LADDER_HEADER(id)}\n\n### 🟢 Foundation: What is ${meta.shortConcept}?\n${foundationBody}\n\n### 🟡 Building Up: How It Works & Core Mechanics\n${buildingUpBody}\n\n### 🔴 Mastery: Advanced Patterns & Deep Dive\n${masteryBody}`;
}

// ---------------------------------------------------------------------------
// Self-validation: the rebuilt text must parse to clean HTML.
// ---------------------------------------------------------------------------
function validate(id, text) {
  const problems = [];
  if (!isBalanced(text)) problems.push("unbalanced code fences");
  if (hasDuplicateLadderSections(text)) problems.push("duplicated ladder headings");
  const html = marked.parse(text);
  const codeBlocks = [...String(html).matchAll(/<pre><code[^>]*>([\s\S]*?)<\/code><\/pre>/g)].map((m) => m[1]);
  for (const block of codeBlocks) {
    if (/(^|\n)\s*#{2,6}\s+\S/.test(block) || /(^|\n)\s*#{1,6}\s*[🟢🟡🔴]/.test(block) || /<\/(?:p|li|ul|ol|h[1-6]|strong|em|code|pre|table)>/.test(block)) {
      problems.push(`markdown/HTML syntax inside a code block: ${JSON.stringify(block.slice(0, 80))}`);
      break;
    }
  }
  // fragments left by offset slicing usually start a line mid-word right after a
  // heading; probe only text outside code regions so python comments inside
  // <pre><code> (# …) cannot false-positive
  const outsideCode = text
    .replace(/```[\s\S]*?```/g, "\n")
    .replace(/<pre[\s\S]*?<\/pre>/gi, "\n");
  if (/(^|\n)#{1,6} [^\n]*\n[a-z]{1,4}(\s|$)/.test(outsideCode)) problems.push("possible mid-word fragment after heading");
  return problems;
}

// ---------------------------------------------------------------------------
// Main: rebuild corrupted render-selected text, then sync stale corrupted
// mirrors to the canonical render-selected text.
// ---------------------------------------------------------------------------
const lessonIds = readdirSync(join(root, "content", "lessons")).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5)).sort();
const curriculumFiles = readdirSync(join(root, "data", "curriculum", "enriched")).filter((f) => f.endsWith("-enriched.json"));
const curriculum = new Map(curriculumFiles.map((f) => [f, JSON.parse(readFileSync(join(root, "data", "curriculum", "enriched", f), "utf8"))]));

const report = [];
const written = { lessons: 0, enriched: 0, curriculum: 0 };
let rebuiltCount = 0;
let syncedCount = 0;
let cleanCount = 0;

for (const id of lessonIds) {
  const lessonPath = join(root, "content", "lessons", `${id}.json`);
  const enrichedPath = join(root, "content", "enriched", `${id}.json`);
  const lesson = JSON.parse(readFileSync(lessonPath, "utf8"));
  const enriched = JSON.parse(readFileSync(enrichedPath, "utf8"));
  const selected = lesson.enriched_content?.concept_explanation || lesson.concept_explanation || "";
  const selectedCorrupted = selected !== "" && isCorrupted(selected);

  let canonical = selected;
  if (selectedCorrupted) {
    canonical = buildLadder(id, lesson, enriched);
    const problems = validate(id, canonical);
    if (problems.length > 0) {
      report.push(`${id}: REBUILD FAILED -> ${problems.join("; ")}`);
      continue;
    }
  }

  // Rebuild mode replaces every existing slot with the rebuilt text. Sync mode
  // only replaces a slot that still contains corrupted text, so clean authored
  // variants are never clobbered. Both modes are no-ops on a repaired corpus.
  const replace = (current) => {
    if (typeof current !== "string" || current === canonical) return false;
    return selectedCorrupted || isCorrupted(current);
  };

  const lessonTL = replace(lesson.concept_explanation);
  const lessonEC = replace(lesson.enriched_content?.concept_explanation);
  const enrichedTL = replace(enriched.concept_explanation);
  const enrichedEC = replace(enriched.enriched_content?.concept_explanation);
  const curriculumTargets = [];
  for (const [file, doc] of curriculum) {
    for (const item of doc.lessons || []) {
      if ((item.id || item.lesson_id) !== id) continue;
      if (replace(item.concept_explanation)) curriculumTargets.push({ file, doc, item, slot: "concept_explanation" });
      if (replace(item.enriched_content?.concept_explanation)) curriculumTargets.push({ file, doc, item, slot: "enriched_content.concept_explanation" });
    }
  }

  const touched = lessonTL || lessonEC || enrichedTL || enrichedEC || curriculumTargets.length > 0;
  if (selectedCorrupted) rebuiltCount += 1;
  else if (touched) syncedCount += 1;
  else cleanCount += 1;

  if (selectedCorrupted) {
    report.push(
      `${id}: rebuilt (${sectionsOf(enriched, lesson)}; ${selected.length}b f=${count(selected, /^[ \t]*```/gm)} -> ${canonical.length}b f=${count(canonical, /^[ \t]*```/gm)})`,
    );
  } else if (touched) {
    const slots = [lessonTL && "lessons.TL", lessonEC && "lessons.EC", enrichedTL && "enriched.TL", enrichedEC && "enriched.EC"]
      .filter(Boolean)
      .concat(curriculumTargets.length ? [`curriculum x${curriculumTargets.length}`] : [])
      .join(", ");
    report.push(`${id}: synced [${slots}] (canonical ${canonical.length}b)`);
  } else {
    report.push(`${id}: clean, skipped`);
  }
  if (!apply || !touched) continue;

  if (lessonTL || lessonEC) {
    if (lessonTL) lesson.concept_explanation = canonical;
    if (lessonEC) lesson.enriched_content.concept_explanation = canonical;
    writeFileSync(lessonPath, JSON.stringify(lesson, null, 2) + "\n");
    written.lessons++;
  }

  if (enrichedTL || enrichedEC) {
    if (enrichedTL) enriched.concept_explanation = canonical;
    if (enrichedEC) enriched.enriched_content.concept_explanation = canonical;
    writeFileSync(enrichedPath, JSON.stringify(enriched, null, 2) + "\n");
    written.enriched++;
  }

  for (const target of curriculumTargets) {
    if (target.slot === "concept_explanation") target.item.concept_explanation = canonical;
    else target.item.enriched_content.concept_explanation = canonical;
    writeFileSync(join(root, "data", "curriculum", "enriched", target.file), JSON.stringify(target.doc, null, 2) + "\n");
    written.curriculum++;
  }
}

function sectionsOf(enriched, lesson) {
  const n = (enriched.sections || lesson.sections || []).length;
  const mental = Boolean(enriched.mental_model || lesson.mental_model || enriched.what_happens_under_the_hood || lesson.what_happens_under_the_hood);
  return n > 0 ? `sections=${n}` : mental ? "mental-model" : "UNSOURCED";
}

console.log(report.join("\n"));
console.log(`\n${apply ? "APPLIED" : "DRY RUN"}: rebuilt=${rebuiltCount}, synced=${syncedCount}, clean=${cleanCount}`);
console.log(`Writes: lessons=${written.lessons}, enriched mirrors=${written.enriched}, curriculum mirrors=${written.curriculum}`);
if (!apply) console.log("Re-run with --apply to write.");
