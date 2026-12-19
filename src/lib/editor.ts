/** Same-origin, vendored CodeMirror. No external stylesheet or script origin is required. */

const ASSETS = "/codemirror/5.65.16";
const LOAD_TIMEOUT_MS = 15_000;
const assetLoads = new Map<string, Promise<void>>();

/** CodeMirror's opaque line identity remains valid when earlier lines move. */
export type CmLineHandle = object;

export type CmEditor = {
  getValue: () => string;
  setValue: (value: string) => void;
  setOption: (name: string, value: unknown) => void;
  refresh: () => void;
  focus: () => void;
  getInputField: () => HTMLElement;
  addLineClass: (line: number, where: string, className: string) => CmLineHandle;
  removeLineClass: (line: number | CmLineHandle, where: string, className?: string) => void;
  lineCount: () => number;
  /** Scrolls the editor's own viewport; optional because test doubles leave it out. */
  scrollIntoView?: (position: { line: number; ch: number }, margin?: number) => void;
  on: (event: string, handler: (...args: unknown[]) => void) => void;
  /** Optional, because test doubles leave them out. */
  getCursor?: () => { line: number; ch: number };
  addOverlay?: (mode: CmOverlay) => void;
};

/** A CodeMirror overlay mode: styles laid over the main mode's, sharing nothing with it. */
export type CmOverlay = { name?: string; token: (stream: CmOverlayStream) => string | null };
type CmOverlayStream = CmStream & { match: (pattern: string | RegExp, consume?: boolean) => unknown; skipToEnd: () => void; peek: () => string | undefined; next: () => string | undefined };

type CodeMirrorFactory = ((
  host: HTMLElement,
  options: Record<string, unknown>,
) => CmEditor) & { keyMap: Record<string, unknown>; defineMode?: (name: string, factory: (config: unknown) => CmMode) => void; getMode?: (config: unknown, name: string) => CmMode };

/** The parts of CodeMirror's StringStream the Python wrapper reads. */
type CmStream = { string: string; pos: number; sol: () => boolean; eol: () => boolean; current: () => string };
type CmMode = { token: (stream: CmStream, state: unknown) => string | null };

/** The mode every editor uses. */
export const PYTHON_MODE = "pylabs-python";

declare global {
  interface Window {
    CodeMirror?: CodeMirrorFactory;
  }
}

/** Each failed asset is removed so a connection failure does not poison future retries. */
function loadAsset(path: string, kind: "style" | "script"): Promise<void> {
  const pending = assetLoads.get(path);
  if (pending) return pending;
  const task = new Promise<void>((resolve, reject) => {
    const selector = kind === "style" ? `link[href="${path}"]` : `script[src="${path}"]`;
    const existing = document.querySelector<HTMLLinkElement | HTMLScriptElement>(selector);
    if (existing?.dataset.loaded === "1") { resolve(); return; }
    const element = existing ?? (kind === "style" ? document.createElement("link") : document.createElement("script"));
    let settled = false;
    function cleanup() {
      window.clearTimeout(timer);
      element.removeEventListener("load", loaded);
      element.removeEventListener("error", failed);
    }
    function loaded() {
      if (settled) return;
      settled = true;
      cleanup();
      element.dataset.loaded = "1";
      resolve();
    }
    function failed() {
      if (settled) return;
      settled = true;
      cleanup();
      element.remove();
      reject(new Error(`Editor asset unavailable: ${path}`));
    }
    const timer = window.setTimeout(failed, LOAD_TIMEOUT_MS);
    element.addEventListener("load", loaded);
    element.addEventListener("error", failed);
    if (!existing) {
      if (element instanceof HTMLLinkElement) { element.rel = "stylesheet"; element.href = path; }
      else { element.src = path; element.async = false; }
      document.head.append(element);
    }
  });
  assetLoads.set(path, task);
  void task.catch(() => { if (assetLoads.get(path) === task) assetLoads.delete(path); });
  return task;
}

/**
 * Each kind of bracket has its own colour (owner request, 2026-12-19), so a
 * `(` and its `)` match and a list's `[ ]` stand apart from a call's `( )`.
 * Brackets inside strings and comments are part of those tokens and keep
 * their colour. Classes are `cm-bracket-round`, `cm-bracket-square` and
 * `cm-bracket-curly` (globals.css, --syn-bracket-*).
 */
const BRACKET_STYLE: Record<string, string> = {
  "(": "bracket-round", ")": "bracket-round",
  "[": "bracket-square", "]": "bracket-square",
  "{": "bracket-curly", "}": "bracket-curly",
};

/**
 * Faint lines at each indent step (`cm-indent-guide`), so a learner sees which
 * lines belong to an if, a loop or a function. An overlay, so the Python
 * mode's own indentation tracking is untouched.
 */
export function addIndentGuides(editor: CmEditor): void {
  // CodeMirror 5 refuses an overlay with a startState ("Overlays may not be
  // stateful"), so the overlay looks back along the line instead of keeping state.
  // A guide is decoration: if it cannot be added, the editor still works.
  try {
    editor.addOverlay?.({
      name: "pylabs-indent-guides",
      token(stream) {
        if (/^[ \t]*$/.test(stream.string.slice(0, stream.pos))) {
          if (stream.match("    ") || stream.match("\t")) return "indent-guide";
          if (stream.match(/^ +/)) return null;
        }
        stream.skipToEnd();
        return null;
      },
    });
  } catch {
    /* No guides; the code and its colours are unaffected. */
  }
}

/** The vendored Python mode's state, as far as this wrapper reads it. */
type PyState = { scopes: { type: string }[]; pylabsLineDepth?: number };

/** A one-line string token that the line ends inside: no closing quote, and no `\` carrying it on. */
function unterminatedString(text: string): boolean {
  const open = /^[rbuf]*(['"])/i.exec(text);
  if (!open) return false;
  const quote = open[1];
  const body = text.slice(open[0].length);
  if (body.startsWith(quote + quote)) return false; // Triple quotes may span lines.
  if (/\\$/.test(text)) return false;
  return !(body.endsWith(quote) && !/(^|[^\\])(\\\\)*\\$/.test(body.slice(0, -1)));
}

/**
 * The vendored Python mode says what a name is, not that it is being called. One
 * look at the next character adds that, so `average(...)` and `words.append(...)`
 * read as calls in the editor as they do in static code (lib/python-tokens.ts).
 *
 * It also stops one broken line from trapping the indent. In
 * `print("Comes later')` the string never ends, so the `(` before it never
 * closes and every later line would line up under it. When a line ends inside
 * a one-line string, the brackets opened on that line are closed: Python would
 * stop there with a SyntaxError anyway.
 */
export function definePythonMode(CodeMirror: CodeMirrorFactory) {
  CodeMirror.defineMode?.(PYTHON_MODE, (config) => {
    const python = CodeMirror.getMode!(config, "python");
    return {
      ...python,
      token(stream: CmStream, state: unknown) {
        const py = state as PyState;
        if (stream.sol()) py.pylabsLineDepth = py.scopes.length;
        const style = python.token(stream, state);
        if (style && /\bstring\b/.test(style) && stream.eol() && unterminatedString(stream.current())) {
          const depth = py.pylabsLineDepth ?? py.scopes.length;
          while (py.scopes.length > Math.max(1, depth) && py.scopes[py.scopes.length - 1].type !== "py") py.scopes.pop();
        }
        const text = stream.current();
        if (text.length === 1 && "()[]{}".includes(text)) return style ? `${style} ${BRACKET_STYLE[text]}` : BRACKET_STYLE[text];
        return (style === "variable" || style === "property") && stream.string.charAt(stream.pos) === "(" ? "call" : style;
      },
    };
  });
}

let ready: Promise<CodeMirrorFactory> | null = null;

export function loadCodeMirror(): Promise<CodeMirrorFactory> {
  if (ready) return ready;
  ready = (async () => {
    await Promise.all([loadAsset(`${ASSETS}/lib/codemirror.css`, "style"), loadAsset(`${ASSETS}/lib/codemirror.js`, "script")]);
    await Promise.all([
      loadAsset(`${ASSETS}/mode/python/python.js`, "script"),
      loadAsset(`${ASSETS}/addon/edit/matchbrackets.js`, "script"),
      loadAsset(`${ASSETS}/addon/selection/active-line.js`, "script"),
      loadAsset(`${ASSETS}/addon/comment/comment.js`, "script"),
    ]);
    if (!window.CodeMirror) throw new Error("CodeMirror failed to load");
    definePythonMode(window.CodeMirror);
    return window.CodeMirror;
  })().catch((error: unknown) => { ready = null; throw error; });
  return ready;
}
