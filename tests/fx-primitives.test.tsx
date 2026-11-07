// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Counter, COUNTER_MS } from "../src/components/fx/counter";
import { PassCheck, playFeedback } from "../src/components/fx/feedback";
import { Reveal, TypeIn, TYPE_MS } from "../src/components/fx/reveal";
import { useRipple } from "../src/components/fx/ripple";
import { Spotlight } from "../src/components/fx/spotlight";

// jsdom has no matchMedia, IntersectionObserver or layout; the stubs record
// what the primitives ask for.
let reduced = false;
let frames: FrameRequestCallback[] = [];
const observers: { callback: IntersectionObserverCallback; disconnected: boolean }[] = [];

beforeEach(() => {
  reduced = false;
  frames = [];
  observers.length = 0;
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("reduce") && reduced,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => frames.push(callback));
  vi.stubGlobal("cancelAnimationFrame", () => {});
  vi.stubGlobal("IntersectionObserver", class {
    record: { callback: IntersectionObserverCallback; disconnected: boolean };
    constructor(callback: IntersectionObserverCallback) {
      this.record = { callback, disconnected: false };
      observers.push(this.record);
    }
    observe() {}
    disconnect() { this.record.disconnected = true; }
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

/** Runs every queued animation frame at time `now`. */
function flushFrames(now: number) {
  const queued = frames;
  frames = [];
  act(() => queued.forEach((frame) => frame(now)));
}

describe("motion tokens and fx CSS", () => {
  const css = readFileSync("src/app/globals.css", "utf8");

  it("declares Direction A timing: 120/160/200ms and one ease-out curve with no overshoot", () => {
    expect(css).toContain("--motion-fast: 120ms;");
    expect(css).toContain("--motion-base: 160ms;");
    expect(css).toContain("--motion-slow: 200ms;");
    const ease = css.match(/--motion-ease: cubic-bezier\(([^)]+)\)/)![1].split(",").map(Number);
    expect(ease.every((point) => point >= 0 && point <= 1)).toBe(true);
  });

  it("gives every fx effect an end state under reduced motion", () => {
    const reducedBlock = css.slice(css.indexOf("/* Reduced motion: every fx effect"));
    for (const selector of ["--motion-slow: 0ms", ".fx-reveal[data-revealed=\"false\"]", ".fx-check-draw path", ".fx-ripple-wave", ".fx-shake", ".fx-pulse"]) {
      expect(reducedBlock).toContain(selector);
    }
  });

  it("shows the spotlight only for hover-capable fine pointers", () => {
    expect(css).toMatch(/@media \(hover: hover\) and \(pointer: fine\) \{\s*\.fx-spotlight:hover::before/);
  });
});

describe("Spotlight", () => {
  it("follows a mouse and ignores touch", () => {
    const { container } = render(<Spotlight className="rounded-xl">card</Spotlight>);
    const surface = container.firstElementChild as HTMLDivElement;
    expect(surface.className).toBe("fx-spotlight rounded-xl");
    surface.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 100 }) as DOMRect;
    fireEvent.pointerMove(surface, { pointerType: "touch", clientX: 50, clientY: 50 });
    expect(surface.style.getPropertyValue("--mx")).toBe("");
    fireEvent.pointerMove(surface, { pointerType: "mouse", clientX: 50, clientY: 25 });
    expect(surface.style.getPropertyValue("--mx")).toBe("25.0%");
    expect(surface.style.getPropertyValue("--my")).toBe("25.0%");
  });
});

describe("useRipple", () => {
  function Host() {
    const ripple = useRipple<HTMLButtonElement>();
    return <button type="button" className="fx-ripple" onPointerDown={ripple}>Run</button>;
  }

  it("adds one decorative wave per primary press and removes it when it ends", () => {
    const { getByRole } = render(<Host />);
    const button = getByRole("button");
    fireEvent.pointerDown(button, { button: 0, clientX: 5, clientY: 5 });
    const wave = button.querySelector(".fx-ripple-wave")!;
    expect(wave.getAttribute("aria-hidden")).toBe("true");
    fireEvent.pointerDown(button, { button: 2 });
    expect(button.querySelectorAll(".fx-ripple-wave")).toHaveLength(1);
    fireEvent.animationEnd(wave);
    expect(button.querySelector(".fx-ripple-wave")).toBeNull();
    expect(getByRole("button", { name: "Run" })).toBeTruthy();
  });

  it("adds nothing under reduced motion", () => {
    reduced = true;
    const { getByRole } = render(<Host />);
    fireEvent.pointerDown(getByRole("button"), { button: 0 });
    expect(getByRole("button").querySelector(".fx-ripple-wave")).toBeNull();
  });
});

describe("Counter", () => {
  it("renders the final value on the server and for screen readers", () => {
    expect(renderToString(<Counter value={1234} />)).toContain("1,234");
    const { container } = render(<Counter value={1234} />);
    expect(container.querySelector(".sr-only")!.textContent).toBe("1,234");
  });

  it("rolls up from `from` to the value, then from the old value on change", () => {
    vi.spyOn(performance, "now").mockReturnValue(0);
    const { container, rerender } = render(<Counter value={100} from={0} />);
    const digits = () => container.querySelector("[aria-hidden]")!.textContent;
    expect(digits()).toBe("0");
    flushFrames(COUNTER_MS / 2);
    expect(Number(digits())).toBeGreaterThan(0);
    expect(Number(digits())).toBeLessThan(100);
    flushFrames(COUNTER_MS);
    expect(digits()).toBe("100");
    rerender(<Counter value={150} from={0} />);
    expect(digits()).toBe("100");
    flushFrames(COUNTER_MS);
    expect(digits()).toBe("150");
  });

  it("shows the value at once under reduced motion", () => {
    reduced = true;
    const { container } = render(<Counter value={42} />);
    expect(container.querySelector("[aria-hidden]")!.textContent).toBe("42");
    expect(frames).toHaveLength(0);
  });
});

describe("Reveal", () => {
  it("is visible in server HTML, so content shows without JavaScript", () => {
    expect(renderToString(<Reveal>hello</Reveal>)).not.toContain("data-revealed");
  });

  it("hides off-screen content until it intersects", () => {
    const { container } = render(<Reveal>hello</Reveal>);
    const element = container.firstElementChild as HTMLElement;
    expect(element.dataset.revealed).toBe("false");
    act(() => observers[0].callback([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver));
    expect(element.dataset.revealed).toBe("true");
    expect(observers[0].disconnected).toBe(true);
  });

  it("never hides under reduced motion", () => {
    reduced = true;
    const { container } = render(<Reveal>hello</Reveal>);
    expect((container.firstElementChild as HTMLElement).dataset.revealed).toBeUndefined();
    expect(observers).toHaveLength(0);
  });
});

describe("TypeIn", () => {
  it("types the text while screen readers get it whole", () => {
    vi.useFakeTimers();
    const { container } = render(<TypeIn text="print(42)" />);
    const typed = () => container.querySelector("[aria-hidden]")!.textContent;
    expect(container.querySelector(".sr-only")!.textContent).toBe("print(42)");
    expect(typed()).toBe("");
    act(() => { vi.advanceTimersByTime(TYPE_MS * 3); });
    expect(typed()).toBe("pri");
    act(() => { vi.advanceTimersByTime(TYPE_MS * 20); });
    expect(typed()).toBe("print(42)");
  });

  it("shows the full text in server HTML and under reduced motion", () => {
    expect(renderToString(<TypeIn text="hello" />)).toContain("hello</span>");
    reduced = true;
    const { container } = render(<TypeIn text="hello" />);
    expect(container.querySelector("[aria-hidden]")!.textContent).toBe("hello");
  });
});

describe("pass/fail feedback", () => {
  it("plays one effect at a time and clears it when the animation ends", () => {
    const result = document.createElement("div");
    playFeedback(result, "fail");
    expect(result.classList.contains("fx-shake")).toBe(true);
    playFeedback(result, "pass");
    expect(result.classList.contains("fx-shake")).toBe(false);
    expect(result.classList.contains("fx-pulse")).toBe(true);
    result.dispatchEvent(new Event("animationend"));
    expect(result.classList.contains("fx-pulse")).toBe(false);
    playFeedback(null, "pass");
  });

  it("does nothing under reduced motion", () => {
    reduced = true;
    const result = document.createElement("div");
    playFeedback(result, "fail");
    expect(result.className).toBe("");
  });

  it("draws a labelled check", () => {
    const { getByRole } = render(<PassCheck label="All checks passed" />);
    expect(getByRole("img", { name: "All checks passed" }).getAttribute("class")).toBe("fx-check-draw");
  });
});
