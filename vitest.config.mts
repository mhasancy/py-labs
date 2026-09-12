import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
import { COVERAGE_INCLUDE, COVERAGE_EXCLUDE, COVERAGE_THRESHOLDS, PASSWORD_COVERAGE_MINIMUM } from "./script/coverage-policy.mjs";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    include: ["tests/**/*.test.{ts,tsx}"],
    exclude: ["tests/accessibility.test.ts"],
    environment: "node",
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "json-summary", "html"],
      reportsDirectory: "coverage",
      include: COVERAGE_INCLUDE,
      exclude: COVERAGE_EXCLUDE,
      reportOnFailure: true,
      thresholds: {
        ...COVERAGE_THRESHOLDS,
        "src/lib/password.ts": {
          lines: PASSWORD_COVERAGE_MINIMUM,
          functions: PASSWORD_COVERAGE_MINIMUM,
          statements: PASSWORD_COVERAGE_MINIMUM,
          branches: PASSWORD_COVERAGE_MINIMUM,
        },
      },
    },
  },
});
