import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

/**
 * R7 browser passes against the isolated seeded production server
 * (playwright.config.ts): keyboard, reduced motion, mobile and Lighthouse.
 * The axe page scan runs under playwright.a11y.config.ts and the screenshots
 * under playwright.visual.config.ts. Each pass has its own script
 * (`pnpm test:keyboard` and so on); `pnpm test:verification` runs them all.
 */
export default defineConfig({
  ...base,
  testDir: "./tests/verification",
  testIgnore: /axe-pages\.spec\.ts$/,
  // No retries: a pass that only succeeds the second time is a finding.
  retries: 0,
  reporter: [["list"], ["json", { outputFile: "test-results/verification-results.json" }]],
});
