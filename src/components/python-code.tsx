/**
 * Static Python syntax highlighting for cheat sheets and reference snippets.
 *
 * The playground runs a real CodeMirror editor; cheat sheets are static server
 * HTML with no editor. Rather than ship a second highlighter, this produces the
 * same `.cm-*` token classes CodeMirror emits (keyword, string, comment, ...),
 * so the palette in globals.css colours both surfaces
 * identically, including dark mode, with no duplicated colour values.
 */
import type { ReactNode } from "react";
import { BUILTINS, CONSTANTS, KEYWORDS, tokenizePython } from "@/lib/python-tokens";

export function highlightPython(code: string): ReactNode[] {
  return tokenizePython(code).map(({ className, text }, index) =>
    className ? (
      <span key={index} className={className}>
        {text}
      </span>
    ) : (
      text
    ),
  );
}

/** A styled `<pre>` block; `cm-s-PyLabs` activates the shared token palette. */
export function PythonCode({
  code,
  className,
}: {
  code: string;
  className?: string;
}) {
  return (
    <pre
      className={`cm-s-PyLabs overflow-x-auto rounded-md bg-muted p-3 font-mono text-sm leading-relaxed text-syn-fg ${className ?? ""}`}
    >
      <code>{highlightPython(code)}</code>
    </pre>
  );
}

const ENTITIES: Record<string, string> = {
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&amp;": "&",
};

function decodeEntities(text: string): string {
  return text.replace(/&(?:lt|gt|quot|#39|amp);/g, (entity) => ENTITIES[entity] ?? entity);
}

function hasBalancedQuotes(text: string): boolean {
  let single = 0;
  let double = 0;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (char === "\\") {
      index += 1;
      continue;
    }
    if (char === "'") single += 1;
    else if (char === '"') double += 1;
  }
  return single % 2 === 0 && double % 2 === 0;
}

const CODE_LINE_START =
  /^[ \t]*(?:async\s+def|def|class|if|elif|else|for|while|with|try|except|finally|return|yield|import|from|assert|raise|pass|break|continue|del|global|nonlocal|lambda|print|await)\b/;
const BINARY_EXPRESSION =
  /^\s*[\w'".]+(?:\s*[-+*/%])?\s*(?:<=|>=|==|!=|<|>|\+=|-=|\*=|\/=|%=)\s*[\w'".()[\]]+\s*$/;

/**
 * Decides whether a single line is Python code rather than prose. Quiz content
 * mixes both in one field, so this is a conservative heuristic: it only fires on
 * an indented line, a line starting with a keyword, an assignment/call, brackets
 * or a comparison. Unbalanced quotes disqualify a line so an apostrophe in prose
 * (e.g. "Python's") never turns the rest of a sentence into a string literal.
 */
function isCodeLine(line: string): boolean {
  const text = line.trim();
  if (text.length === 0) return false;
  if (KEYWORDS.has(text) || CONSTANTS.has(text) || BUILTINS.has(text)) return true;
  if (/^[ \t]*#/.test(text)) return true;
  if (/^[ \t]\S/.test(line)) return true;
  // A line that opens with a statement keyword or a call is code even when it
  // deliberately contains an unterminated string (e.g. the buggy `print("Hello)`).
  if (CODE_LINE_START.test(line)) return true;
  // Weaker signals fall back to the quote guard so a prose apostrophe cannot
  // swallow the rest of a sentence as a string literal.
  if (!hasBalancedQuotes(text)) return false;
  if (/:\s*$/.test(text)) return true;
  if (/[A-Za-z_]\w*\s*=(?!=)/.test(text)) return true;
  if (/[A-Za-z_]\w*\(/.test(text)) return true;
  if (/^[({\[]/.test(text)) return true;
  if (/[()[\]{}]/.test(text)) return true;
  if (BINARY_EXPRESSION.test(text)) return true;
  if (/^(?:<=|>=|==|!=|\+|-|\*|\/|%|=)$/.test(text)) return true;
  return false;
}

/**
 * A prose sentence that merely mentions code must not become a code block. This
 * rejects questions such as `What does print("Hi") do?` or `A tuple such as
 * (10, 20)` while leaving real statements (which start with a keyword, are
 * indented, or contain an assignment) classified as code.
 */
function isProseSentence(line: string): boolean {
  const text = line.trim();
  if (text.length === 0) return false;
  if (/^[ \t]/.test(line)) return false;
  if (/\?$/.test(text)) return true;
  if (/[.]$/.test(text) && text.split(/\s+/).length >= 3) return true;
  return (
    text.split(/\s+/).length >= 4 &&
    !CODE_LINE_START.test(line) &&
    !/[A-Za-z_]\w*\s*=[^=]/.test(text) &&
    !/[A-Za-z_]\w*\(/.test(text)
  );
}

function isCodeBlockLine(line: string): boolean {
  return isCodeLine(line) && !isProseSentence(line);
}

/** Shading shared by every inline Python token so it reads as code. */
const INLINE_CODE_CLASS =
  "mx-0.5 rounded-md border border-border-subtle bg-muted px-1 py-0.5 font-mono text-[0.9em] font-normal tracking-normal";

/**
 * Python words worth shading inside prose. Ambiguous English keywords ("and",
 * "in", "is", "for", "if", "with") are deliberately left out so ordinary
 * sentences are not covered in code shading.
 */
const INLINE_CODE_WORDS = new Set<string>([
  ...BUILTINS,
  ...CONSTANTS,
  "def",
  "lambda",
  "yield",
  "except",
  "finally",
  "raise",
  "assert",
  "del",
  "global",
  "nonlocal",
  "async",
  "await",
  "elif",
]);

/*
 * Inline code inside prose is highlighted when it is an expression (a call, a
 * parenthesised/bracketed group, a quoted string or an assignment) or a
 * standalone Python word such as `print`, `len` or `True`.
 */
const INLINE_CODE_EXPRESSION =
  "[A-Za-z_]\\w*\\([^()\\n]*\\)|\\([^()\\n]*\\)|\\[[^\\]\\n]*\\]|\\{[^}\\n]*\\}|'[^'\\n]*'|\"[^\"\\n]*\"|[A-Za-z_]\\w*\\s*=\\s*[A-Za-z0-9_'\".[\\]()]+";
const INLINE_CODE_WORD_PATTERN = `\\b(?:${[...INLINE_CODE_WORDS]
  .sort((a, b) => b.length - a.length)
  .join("|")})\\b`;
const INLINE_CODE_SPLIT = new RegExp(
  `(${INLINE_CODE_EXPRESSION}|${INLINE_CODE_WORD_PATTERN})`,
  "g",
);
const INLINE_CODE_PART = new RegExp(`^(?:${INLINE_CODE_EXPRESSION})$`);

function inlineWordClass(word: string): string {
  if (CONSTANTS.has(word)) return "cm-atom";
  if (BUILTINS.has(word)) return "cm-builtin";
  return "cm-keyword";
}

/** Renders one prose line, shading every Python expression or built-in word in it. */
function renderInlineCode(line: string): ReactNode[] {
  if (!hasBalancedQuotes(line)) return [line];
  return line.split(INLINE_CODE_SPLIT).map((part, index) => {
    if (part.length === 0) return null;
    if (INLINE_CODE_PART.test(part)) {
      return (
        <span key={index} className={INLINE_CODE_CLASS}>
          {highlightPython(part)}
        </span>
      );
    }
    if (INLINE_CODE_WORDS.has(part)) {
      return (
        <span key={index} className={`${INLINE_CODE_CLASS} ${inlineWordClass(part)}`}>
          {part}
        </span>
      );
    }
    return part;
  });
}

/**
 * A code block that mirrors the playground/practice editor: monospaced and
 * syntax-coloured, with a numbered left gutter and an accent rule so code is
 * unmistakable next to prose.
 */
export function QuizCodeBlock({ code }: { code: string }) {
  const lines = code.split("\n");
  return (
    <div
      data-testid="quiz-code-block"
      className="my-3 flex overflow-hidden rounded-lg border border-border-subtle border-l-2 border-l-primary-border bg-muted font-normal tracking-normal"
    >
      <div
        aria-hidden="true"
        className="shrink-0 select-none border-r border-border-subtle bg-muted px-2 py-2 text-right font-mono text-sm leading-relaxed text-muted-foreground"
      >
        {lines.map((_, index) => (
          <div key={index}>{index + 1}</div>
        ))}
      </div>
      <pre className="cm-s-PyLabs min-w-0 flex-1 overflow-x-auto px-3 py-2 font-mono text-sm leading-relaxed text-syn-fg">
        <code>{highlightPython(code)}</code>
      </pre>
    </div>
  );
}

/**
 * Renders quiz text with code blocks and prose kept apart: consecutive code
 * lines become a numbered block, prose lines stay as text. Each block is
 * highlighted independently, so one snippet cannot drag a paragraph into the
 * highlighter.
 */
export function QuizText({ text }: { text: string }) {
  const nodes: ReactNode[] = [];
  let codeLines: string[] = [];
  let proseLines: string[] = [];

  const flushCode = () => {
    if (codeLines.length === 0) return;
    nodes.push(
      <QuizCodeBlock key={`code-${nodes.length}`} code={codeLines.join("\n")} />,
    );
    codeLines = [];
  };

  const flushProse = () => {
    if (proseLines.length === 0) return;
    const content: ReactNode[] = [];
    proseLines.forEach((line, index) => {
      if (index > 0) content.push("\n");
      content.push(<span key={index}>{renderInlineCode(line)}</span>);
    });
    nodes.push(
      <span key={`prose-${nodes.length}`} className="whitespace-pre-wrap">
        {content}
      </span>,
    );
    proseLines = [];
  };

  text.split("\n").forEach((line) => {
    if (isCodeBlockLine(line)) {
      flushProse();
      codeLines.push(line);
    } else {
      flushCode();
      proseLines.push(line);
    }
  });
  flushCode();
  flushProse();

  return <>{nodes}</>;
}

/**
 * Quiz prompts are authored HTML strings that may embed `<pre>` code blocks, but
 * just as often carry plain multi-line code with no wrapper. Rendering the whole
 * string through `dangerouslySetInnerHTML` left code uncoloured and let a bare
 * `<` in prose (e.g. `index < len(items)`) parse as a broken tag and disappear.
 * This splits out the `<pre>` blocks and renders every remaining line.
 */
export function QuizPrompt({ html }: { html: string }) {
  const segments = html
    .split(/(<pre>[\s\S]*?<\/pre>)/g)
    .filter((segment) => segment.length > 0);

  return (
    <>
      {segments.map((segment, index) => {
        const match = /^<pre>([\s\S]*?)<\/pre>$/.exec(segment);
        if (match) {
          return <QuizCodeBlock key={index} code={decodeEntities(match[1])} />;
        }
        return <QuizText key={index} text={decodeEntities(segment)} />;
      })}
    </>
  );
}
