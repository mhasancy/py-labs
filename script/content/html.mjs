/**
 * Build-time HTML for lesson prose: markdown rendering, the single sanitizer
 * policy every authored HTML string passes through, and the "deep dive"
 * sections that turn extra authored fields into reading sections.
 */
import { marked } from "marked";
import sanitizeHtml from "sanitize-html";

const SVG_PAINT = ["fill", "stroke", "stroke-width", "opacity", "fill-opacity", "stroke-opacity"];

const SANITIZE = {
  allowedTags: [
    "h1", "h2", "h3", "h4", "h5", "h6", "p", "ul", "ol", "li", "blockquote", "pre", "code",
    "strong", "em", "hr", "br", "table", "thead", "tbody", "tr", "th", "td",
    "a", "div", "span", "svg", "g", "rect", "circle", "text", "line", "path",
    "marker", "defs", "linearGradient", "stop",
    // Glossary terms (glossary.mjs): a plain button the lesson renderer opens as a popover.
    "button",
  ],
  allowedAttributes: {
    "*": ["class", "id"],
    a: ["href", "title"],
    svg: ["viewBox", "width", "height", "xmlns"],
    rect: ["x", "y", "width", "height", "rx", ...SVG_PAINT],
    circle: ["cx", "cy", "r", ...SVG_PAINT],
    text: ["x", "y", "fill", "font-size", "font-weight", "font-family", "text-anchor", "opacity"],
    line: ["x1", "y1", "x2", "y2", "stroke", "stroke-width", "stroke-dasharray", "stroke-opacity", "opacity", "marker-end", "marker-start"],
    path: ["d", "fill", "stroke", "stroke-width", "stroke-dasharray", "stroke-opacity", "fill-opacity", "opacity"],
    marker: ["id", "viewBox", "markerWidth", "markerHeight", "refX", "refY", "orient"],
    pre: ["tabindex"],
    th: ["align"],
    td: ["align"],
    linearGradient: ["id", "x1", "y1", "x2", "y2"],
    stop: ["offset", "stop-color", "stop-opacity"],
    g: ["fill", "stroke", "transform"],
    button: ["type", "data-term", "aria-haspopup"],
  },
  // A code block scrolls sideways when wide, so keyboard users must be able to
  // focus it (WCAG 2.1.1; axe scrollable-region-focusable, R7 2026-11-27).
  transformTags: { pre: (tagName, attribs) => ({ tagName, attribs: { ...attribs, tabindex: "0" } }) },
  allowedSchemes: ["http", "https", "mailto"],
  allowVulnerableTags: false,
};

/** The only way authored HTML reaches a bundle. Empty input gives "". */
export const sanitize = (html) => (html ? sanitizeHtml(html, SANITIZE) : "");

/** Markdown to sanitized HTML. */
export const markdownHtml = (markdown) => sanitize(marked.parse(markdown));

export const escapeHtml = (text) => String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Plain text of an HTML string, whitespace collapsed (search haystacks). */
export const stripTags = (html) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

/** Removes a surrounding ```python / ```py / ``` fence from a code string. */
export function stripCodeFences(code) {
  if (!code) return "";
  let text = code.trim();
  for (const fence of ["```python", "```py", "```"]) {
    if (text.startsWith(fence)) {
      text = text.slice(fence.length);
      break;
    }
  }
  if (text.endsWith("```")) text = text.slice(0, -3);
  return text.trim();
}

/**
 * Authored fields the structured lesson sections do not cover, in page order,
 * each rendered once into a titled section of sanitized HTML.
 */
export const DEEP_DIVE_FIELDS = [
  ["why_this_matters", "Why it matters"],
  ["learning_objectives", "Learning objectives"],
  ["overview", "Overview"],
  ["mental_model", "Mental model"],
  ["sections", "In depth"],
  ["what_happens_under_the_hood", "Under the hood"],
  ["cpython_internals", "CPython internals"],
  ["syntax_breakdown", "Syntax breakdown"],
  ["syntax_reference_table", "Syntax table"],
  ["code_examples", "More code examples"],
  ["interactive_examples", "Interactive examples"],
  ["edge_cases", "Edge cases"],
  ["anti_patterns", "Anti-patterns"],
  ["debugging_scenarios", "Debugging scenarios"],
  ["debugging_guide", "Debugging guide"],
  ["best_practices", "Best practices"],
  ["design_patterns", "Design patterns"],
  ["memory_performance_tradeoffs", "Memory and performance"],
  ["performance_benchmarks", "Performance"],
  ["security_implications", "Security"],
  ["real_world_applications", "Real-world applications"],
  ["real_world_projects", "Real-world projects"],
  ["ecosystem_context", "Ecosystem"],
  ["cheat_sheet_reference", "Cheat sheet"],
  ["summary_next_steps", "Next steps"],
];

/** Keys that title an object item, in preference order. */
const TITLE_KEYS = ["title", "name", "case", "scenario"];
/** Keys whose values are code and render in <pre>/<code> rather than markdown. */
const CODE_KEY = /(^|_)(code|example|bad|good|output|buggy|syntax|snippet)(_|$)/;

const humanize = (key) => key.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
const inline = (text) => marked.parseInline(String(text));
const label = (key) => `<strong>${escapeHtml(humanize(key))}:</strong>`;
const asText = (value) => (typeof value === "string" ? value : JSON.stringify(value));

/** One labelled field of an object item. */
function fieldHtml(key, value) {
  if (value === null || value === undefined || value === "") return "";
  if (Array.isArray(value)) return `<p>${label(key)}</p><ul>${value.map((item) => `<li>${inline(asText(item))}</li>`).join("")}</ul>`;
  const text = asText(value);
  if (CODE_KEY.test(key)) return `<p>${label(key)}</p><pre><code>${escapeHtml(text)}</code></pre>`;
  return `<p>${label(key)} ${inline(text)}</p>`;
}

function tableHtml(rows) {
  const columns = [...new Set(rows.flatMap((row) => Object.keys(row)))];
  const cell = (column, text) => (CODE_KEY.test(column) ? `<code>${escapeHtml(text)}</code>` : inline(text));
  const head = columns.map((column) => `<th>${escapeHtml(humanize(column))}</th>`).join("");
  const body = rows
    .map((row) => `<tr>${columns.map((column) => `<td>${row[column] === undefined ? "" : cell(column, row[column])}</td>`).join("")}</tr>`)
    .join("");
  return `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
}

function itemHtml(item) {
  const titleKey = TITLE_KEYS.find((key) => typeof item[key] === "string");
  const fields = Object.entries(item)
    .filter(([key]) => key !== titleKey && key !== "id")
    .map(([key, value]) => fieldHtml(key, value))
    .join("");
  return `${titleKey ? `<h4>${inline(item[titleKey])}</h4>` : ""}${fields}`;
}

/** Unsanitized HTML for one deep-dive field value. */
function deepDiveFieldHtml(key, value) {
  if (typeof value === "string") return marked.parse(value);
  if (Array.isArray(value)) {
    if (value.every((item) => typeof item === "string")) return `<ul>${value.map((item) => `<li>${inline(item)}</li>`).join("")}</ul>`;
    if (key === "sections") return value.map((section) => `<h4>${escapeHtml(section.title || "")}</h4>${section.content || ""}`).join("");
    if (key === "syntax_reference_table") return tableHtml(value);
    return value.map(itemHtml).join("<hr>");
  }
  if (value && typeof value === "object") return Object.entries(value).map(([field, child]) => fieldHtml(field, child)).join("");
  return "";
}

/**
 * Deep-dive sections of one public (secret-free) lesson. Each field is read
 * from `enriched_content` first, then the lesson root; empty sections are dropped.
 */
export function deepDiveSections(publicLesson) {
  const enriched = publicLesson.enriched_content || {};
  return DEEP_DIVE_FIELDS.flatMap(([key, title]) => {
    const value = enriched[key] ?? publicLesson[key];
    const html = value === undefined ? "" : sanitize(deepDiveFieldHtml(key, value));
    return html.trim() ? [{ id: key.replace(/_/g, "-"), title, html }] : [];
  });
}
