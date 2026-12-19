/**
 * The site's one Python tokenizer, for static code (src/components/python-code.tsx)
 * and for a snippet whose editor is not built yet. It gives the `.cm-*` classes
 * CodeMirror gives, so both surfaces share the palette in globals.css.
 */
export type PythonToken = { className: string | undefined; text: string };

export const KEYWORDS = new Set(
  "and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield".split(
    " ",
  ),
);
export const CONSTANTS = new Set(["True", "False", "None"]);
export const BUILTINS = new Set(
  "abs aiter all anext any ascii bin bool breakpoint bytearray bytes callable chr classmethod compile complex delattr dict dir divmod enumerate eval exec filter float format frozenset getattr globals hasattr hash help hex id input int isinstance issubclass iter len list locals map max memoryview min next object oct open ord pow print property range repr reversed round set setattr slice sorted staticmethod str sum super tuple type vars zip".split(
    " ",
  ),
);
const STRING_PREFIX = /^(?:[rRbBuUfF]{1,2})$/;
const IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]*/;
const NUMBER = /^(?:\d[\d_]*(?:\.\d[\d_]*)?(?:[eE][+-]?\d+)?|\.\d[\d_]*)/;
/** Operators do something; brackets, commas, colons and dots are plain text, as in the editor. */
const BRACKET_CLASS: Record<string, string> = {
  "(": "cm-bracket-round", ")": "cm-bracket-round",
  "[": "cm-bracket-square", "]": "cm-bracket-square",
  "{": "cm-bracket-curly", "}": "cm-bracket-curly",
};
const OPERATOR = /[+\-*/%=<>!&|^~]/;

/** Finds the end index of a string literal that starts at `start` (a quote). */
function scanString(code: string, start: number): number {
  const quote = code[start];
  const triple = code.startsWith(quote.repeat(3), start);
  const marker = triple ? quote.repeat(3) : quote;
  let i = start + marker.length;
  while (i < code.length) {
    if (!triple && code[i] === "\\") {
      i += 2;
      continue;
    }
    if (code.startsWith(marker, i)) return i + marker.length;
    if (!triple && code[i] === "\n") return i;
    i += 1;
  }
  return code.length;
}

/** The end of the `{...}` field that starts at `start`, or -1 while it is still being typed. */
function fieldEnd(text: string, start: number): number {
  let depth = 0;
  for (let i = start; i < text.length; i += 1) {
    const char = text[i];
    if (char === '"' || char === "'") {
      const end = scanString(text, i);
      // A lone quote is the f-string's own end: the field never closed.
      if (end >= text.length) return -1;
      i = end - 1;
    } else if (char === "{") depth += 1;
    else if (char === "}" && (depth -= 1) === 0) return i;
  }
  return -1;
}

/** An f-string is text with code in its braces, coloured as the editor colours both. */
function formatString(text: string, add: (className: string | undefined, text: string) => void): void {
  let from = 0;
  let i = 0;
  while (i < text.length) {
    if (text[i] === "\\" || text.startsWith("{{", i) || text.startsWith("}}", i)) {
      i += 2;
      continue;
    }
    const end = text[i] === "{" ? fieldEnd(text, i) : -1;
    if (end === -1) {
      i += 1;
      continue;
    }
    add("cm-string", text.slice(from, i));
    add(undefined, "{");
    for (const token of tokenizePython(text.slice(i + 1, end))) add(token.className, token.text);
    add(undefined, "}");
    from = i = end + 1;
  }
  if (from < text.length) add("cm-string", text.slice(from));
}

export function tokenizePython(code: string): PythonToken[] {
  const tokens: PythonToken[] = [];
  let i = 0;
  let expectName = false;
  // Neighbours of one kind are one token, so plain text costs no element of its own.
  const add = (className: string | undefined, text: string) => {
    if (text === "") return;
    const last = tokens[tokens.length - 1];
    if (last && last.className === className) last.text += text;
    else tokens.push({ className, text });
  };

  while (i < code.length) {
    const char = code[i];

    if (char === "#") {
      const newline = code.indexOf("\n", i);
      const end = newline === -1 ? code.length : newline;
      add("cm-comment", code.slice(i, end));
      i = end;
      continue;
    }

    if (char === "@") {
      const match = /^@[A-Za-z_][A-Za-z0-9_.]*/.exec(code.slice(i));
      if (match) {
        add("cm-meta", match[0]);
        i += match[0].length;
        continue;
      }
    }

    if (/[A-Za-z_]/.test(char)) {
      const match = IDENTIFIER.exec(code.slice(i));
      if (match) {
        const word = match[0];
        const after = code[i + word.length];
        if (
          STRING_PREFIX.test(word) &&
          (after === '"' || after === "'")
        ) {
          const end = scanString(code, i + word.length);
          if (/f/i.test(word)) formatString(code.slice(i, end), add);
          else add("cm-string", code.slice(i, end));
          i = end;
          continue;
        }
        if (CONSTANTS.has(word)) add("cm-atom", word);
        else if (expectName) {
          add("cm-def", word);
          expectName = false;
        } else if (KEYWORDS.has(word)) {
          add("cm-keyword", word);
          expectName = word === "def" || word === "class";
        } else if (BUILTINS.has(word) && code[i - 1] !== ".") add("cm-builtin", word);
        else add(after === "(" ? "cm-call" : undefined, word);
        i += word.length;
        continue;
      }
    }

    if (char === '"' || char === "'") {
      const end = scanString(code, i);
      add("cm-string", code.slice(i, end));
      i = end;
      continue;
    }

    if (/[0-9]/.test(char) || (char === "." && /[0-9]/.test(code[i + 1] ?? ""))) {
      const match = NUMBER.exec(code.slice(i));
      if (match) {
        add("cm-number", match[0]);
        i += match[0].length;
        continue;
      }
    }

    // Each kind of bracket has its own colour, as in the editor (lib/editor.ts).
    if (char in BRACKET_CLASS) {
      add(BRACKET_CLASS[char], char);
      i += 1;
      continue;
    }

    if (OPERATOR.test(char)) {
      add("cm-operator", char);
      i += 1;
      continue;
    }

    add(undefined, char);
    i += 1;
  }

  return tokens;
}

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
const escape = (text: string) => text.replace(/[&<>"]/g, (char) => ESCAPES[char]);

/** The tokens as escaped HTML: one string, so React hydrates nothing inside it. */
export function pythonHtml(code: string): string {
  return tokenizePython(code)
    .map(({ className, text }) => (className ? `<span class="${className}">${escape(text)}</span>` : escape(text)))
    .join("");
}
