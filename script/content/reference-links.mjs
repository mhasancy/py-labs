/**
 * Joins the reference to the lessons and cheat sheets at build time (WI-26).
 *
 * - `referenceIndex` maps every reference entry to its page: builtins by bare
 *   name (`len`), methods by name (`append`) and by type (`str.split`).
 * - `referencesInCode` finds the entries a piece of code calls, as whole words
 *   in code (string contents and comments removed), never in prose.
 * - `linkInlineCode` links the first inline-code mention of each entry in a
 *   section of lesson HTML. Code blocks, headings and existing links are left
 *   alone, and one name gets at most one link per section.
 * - `brokenReferenceLinks` lists every `/reference/...` link in a string that
 *   points at no entry, so the build can fail on it.
 *
 * Methods that several types share (`count`, `pop`, `copy`) or that other
 * objects commonly have (`close`, `get`, `join`) are linked only with evidence
 * of the type: an explicit type (`str.count`), a string literal receiver
 * (`", ".join`), or a variable the same code assigned from a literal or a
 * constructor (`names = [...]`, `with open(...) as f`). Without it they are
 * skipped, because a wrong link teaches the wrong method.
 */

/** Standard modules whose functions share names with reference methods (`re.split`, `os.path.join`). */
const MODULES = new Set([
  "re", "os", "sys", "math", "json", "random", "time", "datetime", "itertools", "functools", "collections",
  "csv", "pathlib", "string", "statistics", "shutil", "subprocess", "threading", "asyncio", "logging",
  "requests", "urllib", "socket", "sqlite3", "pickle", "copy", "operator", "heapq", "bisect", "decimal",
  "fractions", "typing", "dataclasses", "enum", "abc", "contextlib", "unittest", "doctest", "timeit",
  "textwrap", "struct", "hashlib", "secrets", "uuid", "glob", "io", "tempfile", "zipfile", "array",
  "np", "pd", "plt", "numpy", "pandas", "queue", "multiprocessing", "concurrent", "http", "email", "pprint",
  "codecs", "inspect", "types", "weakref", "platform", "locale", "calendar", "zoneinfo", "base64", "binascii",
  "html", "xml", "webbrowser", "argparse", "getpass", "signal", "gzip", "tarfile", "configparser", "tomllib",
  "traceback", "warnings", "gc", "ast", "importlib", "keyword", "difflib", "unicodedata", "cmath", "numbers",
]);

/**
 * Method names other objects commonly have too (a connection's `close`, a
 * thread's `join`), so they need evidence of the type. Names that several
 * reference types share (`count`, `pop`) always need it.
 */
const NEEDS_EVIDENCE = new Set([
  "close", "read", "write", "readline", "readlines", "writelines", "seek", "tell", "flush", "fileno",
  "detach", "get", "add", "update", "join", "find", "format",
]);

/** Constructors whose result is a reference type; any other call result is some other type. */
const CONSTRUCTED = {
  list: "list", sorted: "list", dict: "dict", set: "set", frozenset: null, tuple: "tuple",
  str: "string", input: "string", repr: "string", open: "file",
};

const unescapeHtml = (text) =>
  text.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");

/**
 * @param reference the reference groups (`{ category, entries }[]`)
 * @returns the lookup tables the other functions take
 */
export function referenceIndex(reference) {
  const builtins = new Map();
  const methods = new Map();
  const typed = new Map();
  const typeNames = new Map();
  const urls = new Set(["/reference"]);
  for (const group of reference) {
    const prefixed = group.entries.map((entry) => /^([A-Za-z_]\w*)\.\w+\s*\(/.exec(entry.signature)?.[1]).find(Boolean);
    if (prefixed) typeNames.set(prefixed, group.category);
    urls.add(`/reference/${group.category}`);
    for (const entry of group.entries) {
      const bare = entry.name.replace(/\(\)$/, "");
      const target = { id: entry.id, category: group.category, name: entry.name, url: `/reference/${group.category}/${entry.id}` };
      urls.add(target.url);
      if (group.category === "builtin") builtins.set(bare, target);
      else {
        methods.set(bare, [...(methods.get(bare) ?? []), target]);
        if (prefixed) typed.set(`${prefixed}.${bare}`, target);
      }
    }
  }
  return { builtins, methods, typed, typeNames, urls };
}

/**
 * Python source with string contents and comments removed. Quotes stay, so a
 * string literal receiver (`", ".join`) is still visible, and the expressions
 * inside an f-string stay as code.
 */
export function codeOnly(source) {
  let out = "";
  let i = 0;
  while (i < source.length) {
    const ch = source[i];
    if (ch === "#") {
      while (i < source.length && source[i] !== "\n") i++;
      continue;
    }
    if (ch === '"' || ch === "'") {
      const prefix = /([A-Za-z]{0,2})$/.exec(out)?.[1] ?? "";
      const isF = /f/i.test(prefix);
      const quote = source.startsWith(ch.repeat(3), i) ? ch.repeat(3) : ch;
      i += quote.length;
      let inner = "";
      while (i < source.length && !source.startsWith(quote, i)) {
        if (source[i] === "\\") {
          i += 2;
          continue;
        }
        if (quote.length === 1 && source[i] === "\n") break;
        if (isF && source[i] === "{" && source[i + 1] !== "{") {
          let depth = 1;
          let j = i + 1;
          while (j < source.length && depth > 0 && !source.startsWith(quote, j)) {
            if (source[j] === "{") depth++;
            else if (source[j] === "}") depth--;
            j++;
          }
          inner += ` ${source.slice(i + 1, j - 1)} `;
          i = j;
          continue;
        }
        i++;
      }
      i += quote.length;
      out += `"${inner}"`;
      continue;
    }
    out += ch;
    i++;
  }
  return out;
}

/** What each variable assigned in `code` holds: a reference category, or null for anything else or a mix. */
function variableTypes(code) {
  const types = new Map();
  const note = (name, type) => types.set(name, types.has(name) && types.get(name) !== type ? null : type);
  for (const [, name, value] of code.matchAll(/^[ \t]*([A-Za-z_]\w*)[ \t]*=(?!=)[ \t]*(.+)$/gm)) note(name, literalType(value.trim()));
  for (const [, name] of code.matchAll(/\bwith\s+open\s*\([^\n]*?\)\s+as\s+([A-Za-z_]\w*)/g)) note(name, "file");
  return types;
}

/** The reference category of an assigned value, or null. */
function literalType(value) {
  if (/^[rbuRBU]?[fF]?[rR]?"/.test(value)) return "string";
  if (value.startsWith("[")) return "list";
  if (value.startsWith("{")) {
    if (value === "{}" || value.startsWith("{}")) return "dict";
    const top = topLevel(value.slice(1));
    return top.includes(":") ? "dict" : "set";
  }
  if (value.startsWith("(") && topLevel(value.slice(1)).includes(",")) return "tuple";
  const call = /^([A-Za-z_]\w*)\s*\(/.exec(value);
  if (call) return CONSTRUCTED[call[1]] ?? null;
  return null;
}

/** The characters of a bracketed expression at its own nesting level, up to its close. */
function topLevel(rest) {
  let depth = 0;
  let out = "";
  for (const ch of rest) {
    if ("([{".includes(ch)) depth++;
    else if (")]}".includes(ch)) {
      if (depth === 0) break;
      depth--;
    } else if (depth === 0) out += ch;
  }
  return out;
}

/**
 * The receiver expression that ends just before index `dot` in `code`:
 * `"string"` for a string literal, `"call"` for a call or index result, or the
 * dotted name (`self.items`).
 */
function receiverAt(code, dot) {
  const before = code[dot - 1];
  if (before === '"') return { kind: "string" };
  if (before === ")" || before === "]" || before === "}") return { kind: "call" };
  const name = /([A-Za-z_][\w.]*)$/.exec(code.slice(0, dot))?.[1];
  return name ? { kind: "name", name } : { kind: "none" };
}

/** The entry a method call resolves to, or undefined. */
function resolveMethod(index, method, receiver, types) {
  const candidates = index.methods.get(method);
  if (!candidates) return undefined;
  const pick = (category) => candidates.find((target) => target.category === category);
  if (receiver.kind === "string") return pick("string");
  if (receiver.kind === "name") {
    const [first] = receiver.name.split(".");
    if (MODULES.has(first)) return undefined;
    const explicit = index.typeNames.get(receiver.name);
    if (explicit) return pick(explicit);
    if (!receiver.name.includes(".") && types.has(receiver.name)) {
      const type = types.get(receiver.name);
      return type ? pick(type) : undefined;
    }
  }
  return candidates.length === 1 && !NEEDS_EVIDENCE.has(method) ? candidates[0] : undefined;
}

/**
 * @param source Python source
 * @param index from `referenceIndex`
 * @returns the reference entries `source` calls, first call first
 */
export function referencesInCode(source, index) {
  const code = codeOnly(source);
  const types = variableTypes(code);
  const found = new Map();
  const add = (target, at) => {
    if (target && !found.has(target.id)) found.set(target.id, { target, at });
  };
  for (const match of code.matchAll(/(?<![\w.])([A-Za-z_]\w*)\s*\(/g)) {
    const target = index.builtins.get(match[1]);
    if (target && !/\b(?:def|class)\s+$/.test(code.slice(Math.max(0, match.index - 8), match.index))) add(target, match.index);
  }
  for (const match of code.matchAll(/\.([A-Za-z_]\w*)\s*\(/g)) {
    add(resolveMethod(index, match[1], receiverAt(code, match.index), types), match.index);
  }
  return [...found.values()].sort((a, b) => a.at - b.at).map(({ target }) => target);
}

/**
 * The entry one inline-code snippet names, when the snippet is a call or a
 * typed method name (`len()`, `range(5)`, `str.split`, `.append()`,
 * `names.append(x)`); otherwise undefined. Bare words (`str`, `count`) never link.
 */
export function referenceForSnippet(snippet, index) {
  const text = snippet.trim();
  const typedName = /^([A-Za-z_]\w*)\.([A-Za-z_]\w*)$/.exec(text);
  if (typedName && index.typeNames.has(typedName[1])) return index.typed.get(text);
  if (!/^\.?[A-Za-z_][\w.]*\s*\([^()]*(?:\([^()]*\)[^()]*)*\)$/.test(text)) return undefined;
  const source = text.startsWith(".") ? `_${text}` : text;
  // The snippet names the call that opens it (`len(x)`), not one nested in its arguments.
  const callee = /^([\w.]+?)\s*\(/.exec(source)[1].split(".").pop();
  const [first] = referencesInCode(source, index);
  return first && first.name === `${callee}()` ? first : undefined;
}

/**
 * Links the first inline-code mention of each reference entry per section.
 * Sections start at each heading. Code blocks (`<pre>`), headings, code
 * already inside a link and code inside a glossary term button
 * (glossary.mjs) are never changed: a link inside the button is invalid HTML,
 * and the button's press opens the term and would swallow the link's click.
 * A later mention in the same section still links.
 */
export function linkInlineCode(html, index) {
  if (!html) return html;
  let linked = new Set();
  return html.replace(/<pre\b[\s\S]*?<\/pre>|<a\b[\s\S]*?<\/a>|<button\b[^>]*\bdata-term=[\s\S]*?<\/button>|<(h[1-6])\b[\s\S]*?<\/\1>|<code>([^<]*)<\/code>/g, (match, heading, code) => {
    if (heading) {
      linked = new Set();
      return match;
    }
    if (code === undefined) return match;
    const target = referenceForSnippet(unescapeHtml(code), index);
    if (!target || linked.has(target.id)) return match;
    linked.add(target.id);
    return `<a href="${target.url}" class="reference-link">${match}</a>`;
  });
}

/**
 * A cheat sheet note: call forms written as plain text (`sum()`, `len()`)
 * become inline code first, then link like lesson text. `linked` carries the
 * names already linked in the sheet section.
 */
export function linkNote(note, index, linked) {
  if (!note) return note;
  const coded = note.replace(/<code>[^<]*<\/code>|(?<![\w.<>/])(\.?[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)?\(\))/g, (match, call) =>
    call && referenceForSnippet(call, index) ? `<code>${call}</code>` : match,
  );
  return coded.replace(/<a\b[\s\S]*?<\/a>|<code>([^<]*)<\/code>/g, (match, code) => {
    if (code === undefined) return match;
    const target = referenceForSnippet(unescapeHtml(code), index);
    if (!target || linked.has(target.id)) return match;
    linked.add(target.id);
    return `<a href="${target.url}" class="reference-link">${match}</a>`;
  });
}

/** Every `/reference/...` href in `text` that names no entry. */
export function brokenReferenceLinks(text, index) {
  return [...String(text).matchAll(/href=\\?"(\/reference\/[^"\\#?]*)/g)]
    .map((match) => match[1])
    .filter((url) => !index.urls.has(url.replace(/\/$/, "")));
}

/**
 * The code a lesson shows: its examples, pitfalls, syntax block and the code
 * blocks of its text. Quizzes and Lab tasks are other pages and stay out.
 */
export function lessonCode(enriched) {
  const blocks = [...(enriched.concept_html ?? "").matchAll(/<pre\b[^>]*>\s*<code[^>]*>([\s\S]*?)<\/code>\s*<\/pre>/g)].map((match) => unescapeHtml(match[1]));
  return [
    enriched.syntax_reference,
    ...blocks,
    ...(enriched.worked_examples ?? []).map((example) => example.code),
    ...(enriched.real_world_examples ?? []).map((example) => example.code),
    ...(enriched.common_pitfalls ?? []).map((pitfall) => pitfall.buggy_code),
  ].filter((code) => typeof code === "string" && code.trim());
}
