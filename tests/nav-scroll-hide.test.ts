import { readFileSync } from "node:fs";
import { describe, expect, it } from "vite-plus/test";
import {
  NAV_HIDE_AFTER_PX,
  NAV_SCROLL_DELTA_PX,
  nextNavHidden,
} from "../src/lib/nav-scroll";

const css = readFileSync(
  new URL("../src/app/globals.css", import.meta.url),
  "utf8",
);
const island = readFileSync(
  new URL("../src/components/nav-scroll-hide.tsx", import.meta.url),
  "utf8",
);
const nav = readFileSync(
  new URL("../src/components/shell/site-header.tsx", import.meta.url),
  "utf8",
);

const base = { previousY: 0, engaged: false, reducedMotion: false };

describe("header hide-on-scroll decision", () => {
  it("starts hidden only once the learner has scrolled past the header", () => {
    expect(nextNavHidden(false, { ...base, y: NAV_HIDE_AFTER_PX })).toBe(false);
    expect(
      nextNavHidden(false, {
        ...base,
        y: NAV_HIDE_AFTER_PX + 1,
        previousY: NAV_HIDE_AFTER_PX,
      }),
    ).toBe(false);
    expect(
      nextNavHidden(false, {
        ...base,
        y: NAV_HIDE_AFTER_PX + NAV_SCROLL_DELTA_PX,
        previousY: NAV_HIDE_AFTER_PX,
      }),
    ).toBe(true);
  });

  it("stays hidden while the scroll keeps moving down", () => {
    expect(nextNavHidden(true, { ...base, y: 1400, previousY: 1200 })).toBe(
      true,
    );
  });

  it("returns on the first upward scroll", () => {
    expect(nextNavHidden(true, { ...base, y: 1194, previousY: 1200 })).toBe(
      false,
    );
  });

  it("ignores sub-pixel, momentum and zoom-rounding jitter", () => {
    expect(NAV_SCROLL_DELTA_PX).toBeGreaterThan(1);
    expect(nextNavHidden(true, { ...base, y: 1201, previousY: 1200 })).toBe(
      true,
    );
    expect(nextNavHidden(false, { ...base, y: 1199, previousY: 1200 })).toBe(
      false,
    );
  });

  it("never hides while a menu or focus holds the header", () => {
    expect(
      nextNavHidden(true, { ...base, y: 2400, previousY: 2000, engaged: true }),
    ).toBe(false);
  });

  it("never slides for reduced-motion visitors", () => {
    expect(
      nextNavHidden(true, {
        ...base,
        y: 2400,
        previousY: 2000,
        reducedMotion: true,
      }),
    ).toBe(false);
  });

  it("comes back near the top of the document", () => {
    expect(nextNavHidden(true, { ...base, y: 40, previousY: 2400 })).toBe(false);
  });
});

describe("header hide-on-scroll wiring", () => {
  it("keeps the fixed header, its layout spacer and the contracted class", () => {
    const header = nav.match(/<header\b[^>]*>/)?.[0];
    expect(header).toContain('className="fixed top-0 left-0 right-0');
    expect(header).toContain("nav-scroll-hide");
    expect(nav).toContain('<div className="h-14 w-full shrink-0 nav-spacer" aria-hidden="true" />');
    expect(nav).toContain("<NavScrollHide />");
  });

  it("slides the header with a transition and neutralises it for reduced motion", () => {
    const start = css.indexOf(".nav-scroll-hide {");
    expect(start).toBeGreaterThan(-1);
    const block = css.slice(start, start + 1200);
    expect(block).toContain('.nav-scroll-hide[data-nav-hidden="true"] {');
    expect(block).toContain("transition: transform");
    expect(block).toContain("transform: translateY(");
    expect(block).toContain("@media (prefers-reduced-motion: reduce)");
    expect(block).toContain("transform: none;");
  });

  it("bridges the attribute from a client island without re-rendering the header", () => {
    expect(island).toContain('"use client"');
    expect(island).toContain('getElementById("navigation")');
    expect(island).toContain('setAttribute("data-nav-hidden", "true")');
    expect(island).toContain('removeAttribute("data-nav-hidden")');
    expect(island).toContain("requestAnimationFrame");
    expect(island).toContain("prefers-reduced-motion");
    // Keyboard, drawer and dropdown users must never lose the bar.
    expect(island).toContain("document.activeElement");
    expect(island).toContain('details[open], [data-state="open"]');
    expect(island).toContain(":focus-visible");
    expect(island).toContain('window.addEventListener("pageshow", reveal)');
  });
});
