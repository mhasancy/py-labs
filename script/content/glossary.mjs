/**
 * Lesson glossary terms. Each lesson names a few reference entries in
 * content/related-references.json; each entry already has a one-line summary.
 * The first time the concept text names an entry in inline code (outside code
 * blocks, links and headings), that code becomes a tappable term: a button
 * carrying `data-term`, which the lesson renderer opens as a short popover.
 * Entries the text never names are still returned, so the renderer can list
 * them after the notes. Nothing is parsed in the browser.
 */
const fail = (message) => {
  throw new Error(`[content] ${message}`);
};

const SAFE_ID = /^[a-z0-9-]+$/;

/**
 * @param reference every reference group (content/reference/*.json)
 * @param ids the reference entry ids one lesson lists
 * @returns `[{ id, name, summary, href }]` in the listed order
 */
export function glossaryEntries(reference, ids) {
  const entries = new Map(
    reference.flatMap((group) =>
      group.entries.map((entry) => [entry.id, { id: entry.id, name: entry.name, summary: entry.summary, href: `/reference/${group.category}/${entry.id}` }]),
    ),
  );
  return (ids ?? []).map((id) => {
    if (!SAFE_ID.test(id)) fail(`Unsafe reference id for a glossary term: ${id}`);
    return entries.get(id) ?? fail(`Unknown glossary reference ${id}`);
  });
}

/** True when inline code text names the entry: `type()`, `type`, `type(x)`, `.copy()`. */
export function namesEntry(text, entry) {
  const bare = entry.name.replace(/\(\)$/, "");
  if (bare.length < 2) return false;
  return text === entry.name || text === bare || text.startsWith(`${bare}(`) || text === `.${bare}` || text.startsWith(`.${bare}(`);
}

/** Code blocks, links and headings are left alone; anything else is searched for inline code. */
const PIECES = /<(pre|a|h[1-6])\b[^>]*>[\s\S]*?<\/\1>|<code>([^<]*)<\/code>/g;

/**
 * @param html sanitized concept HTML
 * @param entries from `glossaryEntries`
 * @returns `{ html, marked }`: the HTML with each named entry's first inline
 *   code wrapped in a term button, and the set of entry ids that were marked
 */
export function markTerms(html, entries) {
  const marked = new Set();
  if (!html || entries.length === 0) return { html, marked };
  const out = html.replace(PIECES, (piece, skipped, code) => {
    if (skipped || code === undefined) return piece;
    const entry = entries.find((candidate) => !marked.has(candidate.id) && namesEntry(code, candidate));
    if (!entry) return piece;
    marked.add(entry.id);
    return `<button type="button" class="term" data-term="${entry.id}" aria-haspopup="dialog">${piece}</button>`;
  });
  return { html: out, marked };
}
