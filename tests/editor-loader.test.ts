import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

class Asset extends EventTarget {
  dataset: Record<string, string> = {};
  href = "";
  src = "";
  rel = "";
  async = true;
  removed = false;
  remove() { this.removed = true; }
}
class LinkAsset extends Asset {}
const BASE = "/codemirror/5.65.16";

function browser(options: { autoLoad?: boolean; factory?: boolean; existing?: Asset[] } = {}) {
  const elements: Asset[] = options.existing ?? [];
  const factory = vi.fn();
  const window = { setTimeout: globalThis.setTimeout, clearTimeout: globalThis.clearTimeout, CodeMirror: options.factory === false ? undefined : factory };
  vi.stubGlobal("window", window);
  vi.stubGlobal("HTMLLinkElement", LinkAsset);
  vi.stubGlobal("document", {
    querySelector: (selector: string) => elements.find(element => !element.removed && selector.includes(`"${element.href || element.src}"`)),
    createElement: (kind: string) => kind === "link" ? new LinkAsset() : new Asset(),
    head: { append: (element: Asset) => { elements.push(element); if (options.autoLoad !== false) queueMicrotask(() => element.dispatchEvent(new Event("load"))); } },
  });
  return { elements, factory, window };
}

beforeEach(() => { vi.resetModules(); vi.useFakeTimers(); });
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

describe("vendored editor loader resilience", () => {
  it("deduplicates concurrent calls and loads same-origin CSS before returning the enhanced editor", async () => {
    const fake = browser();
    const { loadCodeMirror } = await import("@/lib/editor");
    const first = loadCodeMirror(), second = loadCodeMirror();
    expect(first).toBe(second);
    expect(await first).toBe(fake.factory);
    expect(fake.elements).toHaveLength(6);
    for (const element of fake.elements) {
      expect(element.href || element.src).toMatch(/^\/codemirror\/5\.65\.16\//);
      expect(element.dataset.loaded).toBe("1");
      if (!(element instanceof LinkAsset)) expect(element.async).toBe(false);
    }
    expect(fake.elements[0].rel).toBe("stylesheet");
    expect(await loadCodeMirror()).toBe(fake.factory);
    expect(fake.elements).toHaveLength(6);
  });
  it("reuses already loaded assets and waits for a pre-existing pending tag", async () => {
    const css = new LinkAsset(); css.href = `${BASE}/lib/codemirror.css`; css.dataset.loaded = "1";
    const core = new Asset(); core.src = `${BASE}/lib/codemirror.js`;
    const fake = browser({ existing: [css, core] });
    const { loadCodeMirror } = await import("@/lib/editor");
    const pending = loadCodeMirror();
    core.dispatchEvent(new Event("load"));
    expect(await pending).toBe(fake.factory);
    expect(fake.elements).toHaveLength(6);
    expect(fake.elements[0]).toBe(css);
  });
  it("removes failed assets and permits a real retry without duplicating successful assets", async () => {
    const fake = browser({ autoLoad: false });
    const { loadCodeMirror } = await import("@/lib/editor");
    const first = loadCodeMirror();
    const rejected = expect(first).rejects.toThrow("Editor asset unavailable");
    fake.elements[0].dispatchEvent(new Event("error"));
    fake.elements[1].dispatchEvent(new Event("load"));
    await rejected;
    expect(fake.elements[0].removed).toBe(true);
    const retry = loadCodeMirror();
    fake.elements[2].dispatchEvent(new Event("load"));
    await Promise.resolve(); await Promise.resolve();
    for (const element of fake.elements.slice(3)) element.dispatchEvent(new Event("load"));
    expect(await retry).toBe(fake.factory);
    expect(fake.elements.filter(element => element.src === `${BASE}/lib/codemirror.js`)).toHaveLength(1);
  });
  it("times out a blocked asset and resets loader state", async () => {
    const fake = browser({ autoLoad: false });
    const { loadCodeMirror } = await import("@/lib/editor");
    const failure = expect(loadCodeMirror()).rejects.toThrow("Editor asset unavailable");
    await vi.advanceTimersByTimeAsync(15_001);
    await failure;
    expect(fake.elements.every(element => element.removed)).toBe(true);
  });
  it("fails if scripts load without the factory and recovers when the factory is provided", async () => {
    const fake = browser({ factory: false });
    const { loadCodeMirror } = await import("@/lib/editor");
    await expect(loadCodeMirror()).rejects.toThrow("CodeMirror failed to load");
    fake.window.CodeMirror = fake.factory;
    expect(await loadCodeMirror()).toBe(fake.factory);
    expect(fake.elements).toHaveLength(6);
  });
});
