// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GlyphField } from "../src/components/glyph-field";

// jsdom has no ResizeObserver and no matchMedia, and getContext("2d") returns
// null without the optional canvas package, so the component's drawing surface
// is stubbed. The stubs record what the component asked for.

type RoCallback = (entries: ResizeObserverEntry[], observer: ResizeObserver) => void;

const observers: ResizeObserverStub[] = [];

class ResizeObserverStub {
  observed: Element[] = [];
  disconnected = false;
  private cb: RoCallback;
  constructor(cb: RoCallback) {
    this.cb = cb;
    observers.push(this);
  }
  observe = (element: Element) => {
    this.observed.push(element);
  };
  unobserve() {}
  disconnect = () => {
    this.disconnected = true;
  };
  trigger = () => this.cb([], this as unknown as ResizeObserver);
}

const context = {
  clearRect: vi.fn(),
  setTransform: vi.fn(),
  fillText: vi.fn(),
  fillStyle: "",
  font: "",
  textBaseline: "",
  globalAlpha: 1,
};

const setParentSize = (element: HTMLElement, width: number, height: number) => {
  Object.defineProperty(element, "offsetWidth", { value: width, configurable: true });
  Object.defineProperty(element, "offsetHeight", { value: height, configurable: true });
};

beforeEach(() => {
  observers.length = 0;
  for (const spy of [context.clearRect, context.setTransform, context.fillText]) spy.mockClear();
  vi.stubGlobal("ResizeObserver", ResizeObserverStub);
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
  HTMLCanvasElement.prototype.getContext = vi.fn(() => context) as unknown as typeof HTMLCanvasElement.prototype.getContext;
});

afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("dark");
  vi.unstubAllGlobals();
});

describe("GlyphField", () => {
  it("ships a decorative canvas that takes its glyph size from the type scale", () => {
    const { container } = render(<GlyphField className="opacity-65" />);
    const canvas = container.querySelector("canvas");
    expect(canvas).not.toBeNull();
    expect(canvas?.getAttribute("aria-hidden")).toBe("true");
    expect(canvas?.className).toContain("pointer-events-none");
    expect(canvas?.className).toContain("font-mono");
    expect(canvas?.className).toContain("text-code");
    expect(canvas?.className).toContain("opacity-65");
  });

  it("measures the parent and re-measures when it resizes", () => {
    const { container } = render(<GlyphField />);
    const canvas = container.querySelector("canvas") as HTMLCanvasElement;
    const observer = observers[0];
    expect(observer).toBeDefined();
    expect(observer.observed).toContain(container);

    setParentSize(container, 320, 240);
    act(() => observer.trigger());
    expect(canvas.width).toBe(320);
    expect(canvas.height).toBe(240);
    expect(context.setTransform).toHaveBeenCalled();
    expect(context.fillText).toHaveBeenCalled();
  });

  it("resolves the glyph font from computed style, not a var() string", () => {
    const { container } = render(<GlyphField />);
    const canvas = container.querySelector("canvas") as HTMLCanvasElement;
    setParentSize(container, 320, 240);
    canvas.style.fontSize = "26px";
    canvas.style.fontFamily = "monospace";
    act(() => observers[0].trigger());
    expect(context.font).toBe("500 26px monospace");
    expect(context.textBaseline).toBe("top");
  });

  it("re-measures when <html> flips theme or font scale without a window resize", async () => {
    const { container } = render(<GlyphField />);
    const canvas = container.querySelector("canvas") as HTMLCanvasElement;
    setParentSize(container, 120, 80);
    await act(async () => {
      document.documentElement.classList.add("dark");
    });
    expect(canvas.width).toBe(120);
    expect(canvas.height).toBe(80);
  });

  it("disconnects its observers on unmount", () => {
    const { unmount } = render(<GlyphField />);
    const observer = observers[0];
    unmount();
    expect(observer.disconnected).toBe(true);
  });
});
