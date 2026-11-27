import { resolve } from "node:path";
import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

/**
 * Screenshot baselines for refactors that must not change what learners see.
 *
 * Record on the unchanged code with `pnpm test:visual:update`, make the change,
 * then `pnpm test:visual` must pass. Baselines are machine- and browser-specific,
 * so they stay local (.visual-baseline/ is ignored) and are not a CI gate.
 */
export default defineConfig({
  ...base,
  testDir: "./tests/visual",
  retries: 0,
  // Long lessons are ~29,000px tall on a phone; one capture can take seconds.
  timeout: 180_000,
  snapshotPathTemplate: ".visual-baseline/{platform}/{projectName}/{arg}{ext}",
  expect: {
    ...base.expect,
    timeout: 60_000,
    // threshold 0.05 absorbs rasterisation noise (colour deltas up to ~13/255,
    // seen as 1-8/255 on text edges); any real colour or layout change still fails.
    // screenshot.css gives masked <time> stamps a fixed width, so a date that changes
    // length between runs cannot shift the mask edge.
    toHaveScreenshot: { animations: "disabled", caret: "hide", scale: "css", threshold: 0.05, maxDiffPixels: 0, stylePath: resolve("tests/visual/screenshot.css") },
  },
  use: {
    ...base.use,
    reducedMotion: "reduce",
    trace: "off",
    // GPU compositing of the frosted header/footer (backdrop-filter) is not
    // bit-stable between captures; software compositing is.
    launchOptions: { args: ["--disable-gpu"] },
  },
});
