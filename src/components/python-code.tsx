/**
 * Static Python syntax highlighting for cheat sheets and reference snippets.
 *
 * The playground runs a real CodeMirror editor; cheat sheets are static server
 * HTML with no editor. Rather than ship a second highlighter, this produces the
 * same `.cm-*` token classes CodeMirror emits (keyword, string, comment, ...),
 * so the palette in globals.css colours both surfaces
 * identically, including dark mode, with no duplicated colour values.
 */
import { Fragment, type HTMLAttributes, type ReactNode } from "react";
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

/** "1\n2\n3" for a block of three lines: one number a line, as the editors' gutter shows them. */
export function lineNumbers(code: string): string {
  const count = code.replace(/\n+$/, "").split("\n").length;
  return Array.from({ length: count }, (_, index) => index + 1).join("\n");
}

/**
 * A static code block with the editors' numbered gutter (`.code-numbered` in
 * globals.css, the same gutter as a snippet before its editor is built). The
 * numbers are hidden from screen readers and from a copy, so copying the code
 * copies only the code.
 */
export function NumberedPre({
  code,
  className,
  children,
  ...attributes
}: { code: string; className?: string; children: ReactNode } & Omit<HTMLAttributes<HTMLPreElement>, "children" | "className">) {
  return (
    <pre {...attributes} className={`code-numbered ${className ?? ""}`}>
      <span aria-hidden="true" className="code-gutter">
        {lineNumbers(code)}
      </span>
      <code>{children}</code>
    </pre>
  );
}

/**
 * A styled, numbered `<pre>` block; `cm-s-PyLabs` activates the shared token
 * palette. Any line can be wider than a phone screen, and the block then
 * scrolls sideways, so `label` is required: it makes the block a named,
 * focusable region that a keyboard can reach and scroll (axe
 * scrollable-region-focusable).
 */
export function PythonCode({
  code,
  className,
  label,
}: {
  code: string;
  className?: string;
  label: string;
}) {
  const region = { tabIndex: 0, role: "region", "aria-label": label };
  return (
    <NumberedPre
      {...region}
      code={code}
      className={`cm-s-PyLabs scroll-cue rounded-md border border-border bg-code-ground font-mono text-sm leading-relaxed text-syn-fg ${className ?? ""}`}
    >
      {highlightPython(code)}
    </NumberedPre>
  );
}

const ENTITIES: Record<string, string> = {
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&amp;": "&",
};

export function decodeEntities(text: string): string {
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

/** Whether a `<pre>` holds a program or what one printed: output is never coloured as code. */
const STATEMENT =
  /^\s*(?:(?:async\s+)?(?:def|class|if|elif|else|for|while|with|try|except|finally)\b.*:\s*(?:#.*)?|(?:return|import|from|raise|assert|del|yield|print)\b.*|@\w.*|[A-Za-z_][\w.[\]'", ]*\s*[-+*/%]?=(?!=)\s*\S.*|[A-Za-z_][\w.]*\(.*\)\s*)$/;
export const isProgram = (code: string): boolean => code.split("\n").some((line) => STATEMENT.test(line));

function isCodeBlockLine(line: string): boolean {
  // A line that marks its code with backticks is a sentence around it.
  return !line.includes("`") && isCodeLine(line) && !isProseSentence(line);
}

/** Shading shared by every inline Python token so it reads as code. */
const INLINE_CODE_CLASS =
  "cm-s-PyLabs mx-0.5 rounded-md border border-border-subtle bg-code-ground px-1 py-0.5 font-mono text-[0.9em] font-normal tracking-normal text-syn-fg";

/**
 * Python words a sentence can shade by themselves, because they are never
 * English. "print", "all", "next", "list", "type" and "open" are left out: in a
 * sentence they are the English word, and code writes them as a call.
 */
const INLINE_CODE_WORDS = new Set<string>([
  ...CONSTANTS,
  ..."def elif lambda nonlocal async await len int str bool dict repr isinstance issubclass enumerate frozenset bytearray classmethod staticmethod hasattr getattr setattr".split(" "),
]);

/*
 * Inline code inside prose is shaded when it is written as code: a call, a
 * tuple of values, a bracketed group, a quoted string, an assignment, a dunder,
 * an attribute of self, an error's name, or one of the words above.
 */
const VALUE = "(?:-?[\\d.]+|'[^'\\n]*'|\"[^\"\\n]*\")";
const INLINE_CODE_EXPRESSION = [
  "[A-Za-z_][\\w.]*\\((?!s\\))(?:[^()\\n]|\\([^()\\n]*\\))*\\)",
  `\\(${VALUE}(?:,\\s*${VALUE})+,?\\)`,
  "\\[[^\\]\\n]*\\]",
  "\\{[^}\\n]*\\}",
  "'[^'\\n]*'",
  '"[^"\\n]*"',
  "[A-Za-z_]\\w*\\s*=\\s*[A-Za-z0-9_'\".[\\]()]+",
  "__\\w+__",
  "self\\.\\w+",
  "\\b[A-Z]\\w*(?:Error|Exception|Iteration)\\b",
  `\\b(?:${[...INLINE_CODE_WORDS].join("|")})\\b`,
].join("|");

const Inline = ({ children }: { children: string }) => <span className={INLINE_CODE_CLASS}>{highlightPython(children)}</span>;

/** A line's plain words and its code, in order. */
function splitInline(line: string): { code: boolean; text: string }[] {
  const parts: { code: boolean; text: string }[] = [];
  const add = (code: boolean, text: string) => {
    if (text) parts.push({ code, text });
  };
  line.split(/(`[^`\n]+`)/).forEach((piece, index) => {
    if (index % 2 === 1) return add(true, piece.slice(1, -1));
    const pattern = new RegExp(INLINE_CODE_EXPRESSION, "g");
    let from = 0;
    for (let match = pattern.exec(piece); match; match = pattern.exec(piece)) {
      const text = match[0];
      const before = piece[match.index - 1] ?? "";
      const after = piece[match.index + text.length] ?? "";
      // An apostrophe is not a quotation mark, and "True or false:" opens a question.
      const apostrophe = text[0] === "'" && (/\w/.test(before) || /\w/.test(after));
      if (apostrophe || (text === "True" && piece.startsWith(" or false", match.index + 4))) {
        pattern.lastIndex = match.index + 1;
        continue;
      }
      add(false, piece.slice(from, match.index));
      add(true, text);
      from = match.index + text.length;
    }
    add(false, piece.slice(from));
  });
  return parts;
}

/** Renders one prose line, shading only what is written as code. */
export function renderInlineCode(line: string): ReactNode[] {
  return splitInline(line).map(({ code, text }, index) => (code ? <Inline key={index}>{text}</Inline> : text));
}

/** Whether a question's options are code or printed output, and not sentences. */
export const optionsAreCode = (options: readonly string[]): boolean => options.every((option) => isCodeLine(option) || !/[A-Za-z]+ [a-z]{2,}/.test(option));

/**
 * A code block that mirrors the playground/practice editor: monospaced and
 * syntax-coloured, with a numbered left gutter and an accent rule so code is
 * unmistakable next to prose.
 */
export function QuizCodeBlock({ code }: { code: string }) {
  return (
    <div data-testid="quiz-code-block" className="my-3 overflow-hidden rounded-lg border border-border bg-code-ground font-normal tracking-normal">
      {/* Long lines scroll sideways on a phone, so the block is a named region a keyboard can reach. */}
      <NumberedPre tabIndex={0} role="region" aria-label="Code" code={code} className="cm-s-PyLabs scroll-cue font-mono text-sm leading-relaxed text-syn-fg">
        {highlightPython(code)}
      </NumberedPre>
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

/** A prompt's code block can scroll sideways, so keyboard users must be able to focus it (WCAG 2.1.1). */
function PromptPre({ code }: { code: string }) {
  return isProgram(code) ? (
    <NumberedPre tabIndex={0} code={code} className="cm-s-PyLabs">
      {highlightPython(code)}
    </NumberedPre>
  ) : (
    <pre tabIndex={0}>{code}</pre>
  );
}

/**
 * A quiz prompt: its `<pre>` programs, its `<code>` and the code its sentences
 * mention. The same rules as a flashcard: a program gets line numbers, printed output does not.
 */
export function PromptText({ html }: { html: string }) {
  return (
    <>
      {html.split(/(<pre>[\s\S]*?<\/pre>|<code>[\s\S]*?<\/code>)/g).map((segment, index) => {
        const match = /^<(pre|code)>([\s\S]*?)<\/\1>$/.exec(segment);
        if (match) {
          const code = decodeEntities(match[2]);
          return match[1] === "pre" ? <PromptPre key={index} code={code} /> : <Inline key={index}>{code}</Inline>;
        }
        const lines = decodeEntities(segment).split("\n");
        const program = lines.length > 1 ? lines.filter(isCodeBlockLine) : [];
        return (
          <Fragment key={index}>
            {renderInlineCode(lines.filter((line) => !program.includes(line)).join(" "))}
            {program.length ? <PromptPre code={program.join("\n")} /> : null}
          </Fragment>
        );
      })}
    </>
  );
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
