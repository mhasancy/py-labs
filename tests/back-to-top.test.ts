import { readFileSync } from "node:fs";
import { describe, expect, it } from "vite-plus/test";
import { BACK_TO_TOP_AFTER_PX } from "../src/components/back-to-top";

const island = readFileSync(
  new URL("../src/components/back-to-top.tsx", import.meta.url),
  "utf8",
);
const layout = readFileSync(
  new URL("../src/app/layout.tsx", import.meta.url),
  "utf8",
);

describe("back-to-top button", () => {
  it("reveals after about one viewport of scrolling", () => {
    expect(BACK_TO_TOP_AFTER_PX).toBeGreaterThanOrEqual(400);
    expect(BACK_TO_TOP_AFTER_PX).toBeLessThanOrEqual(800);
  });
  it("is a floating client island with a smooth appear transition", () => {
    expect(island).toContain('"use client"');
    expect(island).toContain('aria-label="Back to top"');
    expect(island).toContain("window.scrollTo({ top: 0");
    expect(island).toContain("prefers-reduced-motion");
    expect(island).toContain("requestAnimationFrame");
    expect(island).toContain("duration-(--motion-quick) ease-crisp");
    expect(island).toContain("opacity-0");
    // Hidden state stays out of the keyboard tab order.
    expect(island).toContain("tabIndex={visible ? 0 : -1}");
  });
  it("carries the scroll progress as a circular ring around the button", () => {
    expect(island).toContain("<svg");
    expect(island).toContain('data-testid="back-to-top-progress"');
    expect(island).toContain("strokeDashoffset");
    expect(island).toContain("strokeDasharray");
    // Ring updates through a ref so scrolling never re-renders the button.
    expect(island).toContain("progressRef");
    expect(island).not.toContain("scaleX(");
  });
  it("is mounted once in the root layout beside the feedback button", () => {
    expect(layout).toContain("<BackToTop />");
    expect(layout.indexOf("<BackToTop />")).toBeGreaterThan(
      layout.indexOf("<FeedbackButton />"),
    );
  });
});
