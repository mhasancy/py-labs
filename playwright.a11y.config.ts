import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

/** Keep browser tests out of Vitest; reuse the isolated seeded production server. */
export default defineConfig({
  ...base,
  testDir: "./tests",
  testMatch: "accessibility.test.ts",
  reporter: [["list"], ["json", { outputFile: "test-results/accessibility-results.json" }]],
});
