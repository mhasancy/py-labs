import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

/**
 * Keep browser tests out of Vitest; reuse the isolated seeded production server.
 * Runs the accessibility journeys (tests/accessibility.test.ts) and the R7 axe
 * scan of every page in the route inventory (tests/verification/axe-pages.spec.ts).
 */
export default defineConfig({
  ...base,
  testDir: "./tests",
  testMatch: [/tests[\/]accessibility\.test\.ts$/, /tests[\/]verification[\/]axe-pages\.spec\.ts$/],
  reporter: [["list"], ["json", { outputFile: "test-results/accessibility-results.json" }]],
});
