/** Lazily loads CodeMirror 5 from a CDN and exposes a tiny typed surface. */

const CDN = "https://cdn.jsdelivr.net/npm/codemirror@5.65.16";

export type CmEditor = {
  getValue: () => string;
  setValue: (value: string) => void;
  setOption: (name: string, value: unknown) => void;
  refresh: () => void;
  focus: () => void;
  addLineClass: (line: number, where: string, className: string) => void;
  removeLineClass: (line: number, where: string, className?: string) => void;
  lineCount: () => number;
  on: (event: string, handler: (...args: unknown[]) => void) => void;
};

type CodeMirrorFactory = ((
  host: HTMLElement,
  options: Record<string, unknown>,
) => CmEditor) & { keyMap: Record<string, unknown> };

declare global {
  interface Window {
    CodeMirror?: CodeMirrorFactory;
  }
}

function loadStyle(href: string): void {
  if (document.querySelector(`link[href="${href}"]`)) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = href;
  document.head.append(link);
}

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${src}"]`,
    );
    if (existing) {
      if (existing.dataset.loaded === "1") return resolve();
      existing.addEventListener("load", () => resolve());
      existing.addEventListener("error", () =>
        reject(new Error(`Failed: ${src}`)),
      );
      return;
    }
    const script = document.createElement("script");
    script.src = src;
    script.async = false;
    script.addEventListener("load", () => {
      script.dataset.loaded = "1";
      resolve();
    });
    script.addEventListener("error", () => reject(new Error(`Failed: ${src}`)));
    document.head.append(script);
  });
}

let ready: Promise<CodeMirrorFactory> | null = null;

export function loadCodeMirror(): Promise<CodeMirrorFactory> {
  if (ready) return ready;
  loadStyle(`${CDN}/lib/codemirror.css`);
  ready = (async () => {
    await loadScript(`${CDN}/lib/codemirror.js`);
    await Promise.all([
      loadScript(`${CDN}/mode/python/python.js`),
      loadScript(`${CDN}/addon/edit/matchbrackets.js`),
      loadScript(`${CDN}/addon/selection/active-line.js`),
      loadScript(`${CDN}/addon/comment/comment.js`),
    ]);
    if (!window.CodeMirror) throw new Error("CodeMirror failed to load");
    return window.CodeMirror;
  })();
  return ready;
}
