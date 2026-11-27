import { defineConfig } from "vite-plus";
import { fileURLToPath } from "node:url";
import { COVERAGE_INCLUDE, COVERAGE_EXCLUDE, COVERAGE_THRESHOLDS, PASSWORD_COVERAGE_MINIMUM } from "./script/coverage-policy.mjs";

export default defineConfig({
  // Replaces eslint.config.mjs. Type-aware rules (no-floating-promises etc.) are the
  // reason this exists: every D1 query is async and a forgotten await must fail lint.
  lint: {
    plugins: ["typescript", "react", "nextjs", "jsx-a11y"],
    categories: { correctness: "off" },
    jsPlugins: ["@shadcn/lint"],
    options: { typeAware: true },
    rules: {
      // Parity with the old eslint-config-next core-web-vitals set (a11y subset it enabled).
      "jsx-a11y/alt-text": "warn",
      "jsx-a11y/aria-props": "warn",
      "jsx-a11y/aria-proptypes": "warn",
      "jsx-a11y/aria-unsupported-elements": "warn",
      "jsx-a11y/role-has-required-aria-props": "warn",
      "jsx-a11y/role-supports-aria-props": "warn",
      "react/jsx-key": "error",
      "nextjs/no-img-element": "warn",
      "nextjs/no-sync-scripts": "error",
      "typescript/no-explicit-any": "error",
      "react/rules-of-hooks": "error",
      "react/exhaustive-deps": "warn",
      "typescript/no-floating-promises": "error",
      // checksVoidReturn off: React props like onClick are typed () => void.
      "typescript/no-misused-promises": ["error", { checksVoidReturn: false }],
      "typescript/await-thenable": "error",
      "typescript/require-await": "warn",
      // Only the shadcn rules that catch real bugs; the rest stay off (see docs/DESIGN_SYSTEM.md).
      "shadcn/no-unknown-classes": ["error", { allow: ["destructive"] }],
      "shadcn/require-static-classes": "error",
    },
    overrides: [
      {
        files: ["tests/**/*.ts", "tests/**/*.tsx"],
        rules: { "typescript/no-explicit-any": "off", "typescript/require-await": "off" },
      },
      {
        // Offline curriculum-authoring scripts handle schema-less JSON.
        files: ["script/apply-ladder-learning.ts", "script/convert-enriched-to-blocks.ts", "script/merge-enriched.ts"],
        rules: { "typescript/no-explicit-any": "off" },
      },
    ],
    ignorePatterns: [
      ".next/**", "out/**", "build/**", "next-env.d.ts", ".open-next/**", ".wrangler/**",
      "runner/.wrangler/**", "runner/public/**", "public/codemirror/**", "artifacts/**",
      "coverage/**", "release/**", ".kilo/**", "cloudflare-env.d.ts", "script/worker-binding-check.ts",
        ".taste-skill/**", ".claude/skills/**", ".commandcode/skills/**", "public/taste/**",
    ],
  },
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
