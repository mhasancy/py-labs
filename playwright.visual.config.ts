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
  snapshotPathTemplate: ".visual-baseline/{platform}/{projectName}/{arg}{ext}",
  expect: {
    ...base.expect,
    toHaveScreenshot: { animations: "disabled", caret: "hide", scale: "css", threshold: 0, maxDiffPixels: 0 },
  },
  use: { ...base.use, reducedMotion: "reduce", trace: "off" },
});
