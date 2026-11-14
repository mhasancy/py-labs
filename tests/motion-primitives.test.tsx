// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CheckDraw, Counter, Magnetic, MotionProvider, Reveal, SpotlightCard, useRipple } from "../src/components/motion";
import { DURATION, EASE, RISE_REM } from "../src/components/motion/tokens";

const css = readFileSync("src/app/globals.css", "utf8").replace(/\r\n/g, "\n");

/** Stubs matchMedia: `reduce` answers prefers-reduced-motion, `fine` the fine-pointer query. */
function media({ reduce = false, fine = true }: { reduce?: boolean; fine?: boolean }) {
  window.matchMedia = ((query: string) => ({
    matches: query.includes("reduced-motion") ? reduce : query.includes("pointer: fine") ? fine : false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
}

let observers: { callback: IntersectionObserverCallback; disconnected: boolean }[] = [];
class FakeIntersectionObserver {
  record: { callback: IntersectionObserverCallback; disconnected: boolean };
  constructor(callback: IntersectionObserverCallback) {
    this.record = { callback, disconnected: false };
    observers.push(this.record);
  }
  observe() {}
  disconnect() {
    this.record.disconnected = true;
  }
}

beforeEach(() => {
  observers = [];
  media({});
  vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver);
  delete document.documentElement.dataset.motion;
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("motion tokens", () => {
  const rootBlock = css.slice(css.indexOf("Motion tokens")).split("@media")[0];
  const ms = (name: string) => Number(rootBlock.match(new RegExp(`--motion-${name}: (\\d+)ms`))![1]) / 1000;

  it("keeps the Motion React mirror equal to the CSS tokens", () => {
    for (const [name, seconds] of Object.entries(DURATION)) expect(ms(name), name).toBe(seconds);
    expect(rootBlock).toContain(`--motion-rise: ${RISE_REM}rem`);
    expect(css).toContain(`--ease-crisp: cubic-bezier(${EASE.crisp.join(", ")})`);
    expect(css).toContain(`--ease-settle: cubic-bezier(${EASE.settle.join(", ")})`);
  });

  it("collapses every motion token under reduced motion and paused motion", () => {
    const names = [...rootBlock.matchAll(/--motion-([a-z-]+):/g)].map((match) => match[1]);
    expect(names.length).toBeGreaterThanOrEqual(7);
    for (const selector of ["@media (prefers-reduced-motion: reduce) {\n  :root {", 'html[data-motion="off"] {']) {
      const block = css.slice(css.indexOf(selector)).split("}")[0];
      for (const name of names) expect(block, `${selector} ${name}`).toMatch(new RegExp(`--motion-${name}: (0ms|0rem|1);`));
    }
  });
});

describe("server HTML holds the final state", () => {
  it("renders every primitive's content without motion", () => {
    const html = renderToString(
      <MotionProvider>
        <Reveal>
          <p>Read it, run it, change it</p>
        </Reveal>
        <Counter value={1875} />
        <CheckDraw checked />
        <SpotlightCard>Course</SpotlightCard>
        <Magnetic>
          <a href="/lesson/what-is-python">Start lesson one</a>
        </Magnetic>
      </MotionProvider>,
    );
    expect(html).toContain('data-reveal="shown"');
    expect(html).toContain("Read it, run it, change it");
    // Visible digits and the screen-reader copy both carry the final value.
    expect(html.match(/1,875/g)).toHaveLength(2);
    expect(html).toContain('data-checked="true"');
    expect(html).toMatch(/class="spotlight"[^>]*data-spotlight="off"/);
    // Pointer effects are off until the client knows it has a fine pointer.
    expect(html).toContain('data-magnetic="off"');
    expect(html).toContain('href="/lesson/what-is-python"');
  });
});

describe("Reveal", () => {
  const place = (top: number) => vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ top } as DOMRect);

  it("hides only content below the fold, then shows it when it scrolls in", () => {
    place(window.innerHeight + 200);
    render(<Reveal>below</Reveal>);
    const node = screen.getByText("below");
    expect(node.dataset.reveal).toBe("pending");
    act(() => observers[0].callback([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver));
    expect(node.dataset.reveal).toBe("shown");
    expect(observers[0].disconnected).toBe(true);
  });

  it("never hides content already on screen", () => {
    place(10);
    render(<Reveal>above</Reveal>);
    expect(screen.getByText("above").dataset.reveal).toBe("shown");
    expect(observers).toHaveLength(0);
  });

  it.each([
    ["reduced motion", () => media({ reduce: true })],
    ["paused motion", () => (document.documentElement.dataset.motion = "off")],
  ])("leaves content shown under %s", (_name, pause) => {
    pause();
    place(window.innerHeight + 200);
    render(<Reveal>below</Reveal>);
    expect(screen.getByText("below").dataset.reveal).toBe("shown");
  });
});

describe("Counter", () => {
  it("shows the final value when motion is paused and follows a new value", () => {
    media({ reduce: true });
    const { rerender } = render(<Counter value={55} />);
    const digits = document.querySelector("[data-counter]")!;
    expect(digits.textContent).toBe("55");
    rerender(<Counter value={72} />);
    expect(digits.textContent).toBe("72");
    expect(screen.getByText("72", { selector: ".sr-only" })).toBeTruthy();
  });
});

function RippleButton() {
  const ripple = useRipple();
  return (
    <button type="button" className="relative overflow-hidden" onPointerDown={ripple}>
      Run
    </button>
  );
}

describe("useRipple", () => {
  it("adds decorative ink at the press point and removes it when it ends", () => {
    render(<RippleButton />);
    const button = screen.getByRole("button", { name: "Run" });
    fireEvent.pointerDown(button, { button: 0, clientX: 5, clientY: 5 });
    const ink = button.querySelector(".ripple-ink")!;
    expect(ink.getAttribute("aria-hidden")).toBe("true");
    fireEvent.animationEnd(ink);
    expect(button.querySelector(".ripple-ink")).toBeNull();
    // The accessible name never includes the ink.
    expect(button.textContent).toBe("Run");
  });

  it("adds nothing for a secondary button or paused motion", () => {
    render(<RippleButton />);
    const button = screen.getByRole("button");
    fireEvent.pointerDown(button, { button: 2 });
    document.documentElement.dataset.motion = "off";
    fireEvent.pointerDown(button, { button: 0 });
    expect(button.querySelector(".ripple-ink")).toBeNull();
  });
});

describe("pointer effects", () => {
  it("follow a fine pointer", () => {
    render(
      <>
        <SpotlightCard data-testid="card">Course</SpotlightCard>
        <Magnetic>
          <button type="button">Start</button>
        </Magnetic>
      </>,
    );
    const card = screen.getByTestId("card");
    fireEvent.pointerMove(card, { clientX: 40, clientY: 30 });
    expect(card.dataset.spotlight).toBe("on");
    expect(card.style.getPropertyValue("--mx")).toBe("40px");
    fireEvent.pointerLeave(card);
    expect(card.dataset.spotlight).toBe("off");
    expect(document.querySelector('[data-magnetic="on"]')).not.toBeNull();
  });

  it.each([
    ["touch", { fine: false }],
    ["reduced motion", { reduce: true }],
  ])("stay off for %s", (_name, settings) => {
    media(settings);
    render(
      <>
        <SpotlightCard data-testid="card">Course</SpotlightCard>
        <Magnetic>
          <button type="button">Start</button>
        </Magnetic>
      </>,
    );
    fireEvent.pointerMove(screen.getByTestId("card"), { clientX: 40, clientY: 30 });
    expect(screen.getByTestId("card").dataset.spotlight).toBe("off");
    expect(document.querySelector('[data-magnetic="off"]')).not.toBeNull();
  });
});

describe("CheckDraw", () => {
  it("is decorative and reports its state", () => {
    const { rerender, container } = render(
      <MotionProvider>
        <CheckDraw checked={false} />
      </MotionProvider>,
    );
    const svg = container.querySelector("svg")!;
    expect(svg.getAttribute("aria-hidden")).toBe("true");
    expect(svg.dataset.checked).toBe("false");
    rerender(
      <MotionProvider>
        <CheckDraw checked />
      </MotionProvider>,
    );
    expect(svg.dataset.checked).toBe("true");
  });
});
