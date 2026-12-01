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
};

type CodeMirrorFactory = ((
  host: HTMLElement,
  options: Record<string, unknown>,
) => CmEditor) & { keyMap: Record<string, unknown>; defineMode?: (name: string, factory: (config: unknown) => CmMode) => void; getMode?: (config: unknown, name: string) => CmMode };

type CmMode = { token: (stream: { string: string; pos: number }, state: unknown) => string | null };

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
 * The vendored Python mode says what a name is, not that it is being called. One
 * look at the next character adds that, so `average(...)` and `words.append(...)`
 * read as calls in the editor as they do in static code (lib/python-tokens.ts).
 */
function definePythonMode(CodeMirror: CodeMirrorFactory) {
  CodeMirror.defineMode?.(PYTHON_MODE, (config) => {
    const python = CodeMirror.getMode!(config, "python");
    return {
      ...python,
      token(stream, state) {
        const style = python.token(stream, state);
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
