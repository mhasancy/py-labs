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
  on: (event: string, handler: (...args: unknown[]) => void) => void;
  display?: {
    input?: {
      readDOMTimeout?: number | null;
      updateFromDOM?: () => void;
      ensurePolled?: () => void;
    };
  };
};

/** Read the buffer after the pinned editor has consumed any pending native input. */
export function readEditorValue(editor: CmEditor): string {
  const input = editor.display?.input;
  if (input?.readDOMTimeout != null) {
    // CodeMirror 5's contenteditable input debounces DOM updates on touch devices.
    input.updateFromDOM?.();
  } else {
    input?.ensurePolled?.();
  }
  return editor.getValue();
}

type CodeMirrorFactory = ((
  host: HTMLElement,
  options: Record<string, unknown>,
) => CmEditor) & { keyMap: Record<string, unknown> };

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
    return window.CodeMirror;
  })().catch((error: unknown) => { ready = null; throw error; });
  return ready;
}
