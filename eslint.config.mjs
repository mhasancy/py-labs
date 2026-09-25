import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import tseslint from "typescript-eslint";
import { plugin as shadcn } from "@shadcn/lint";

/**
 * Lint configuration.
 *
 * The two rules that matter most here are `no-floating-promises` and
 * `no-misused-promises`. The data layer was fully synchronous when it ran on
 * better-sqlite3; Cloudflare D1 only exposes an async API, so every query
 * function became `async`. A forgotten `await` in that conversion would not be
 * a type error on its own (the value is simply a `Promise`), and at runtime it
 * would silently return a truthy object or drop a write. These rules turn each
 * such omission into a lint failure, which is why CI runs lint before tests.
 *
 * Both rules require type information, so the TS-aware block below is scoped to
 * `.ts`/`.tsx`/`.mts` files and uses `projectService` to pick up tsconfig.json.
 */
const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["**/*.ts", "**/*.tsx", "**/*.mts"],
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    plugins: { "@typescript-eslint": tseslint.plugin, shadcn },
    rules: {
      "@typescript-eslint/no-floating-promises": "error",
      // `checksVoidReturn` is deliberately narrowed: React props such as
      // `onClick` are typed `() => void`, and passing an async handler there is
      // both idiomatic and safe because React ignores the return value. Leaving
      // the default on would flag hundreds of correct call sites and drown out
      // the real findings this rule exists to surface.
      "@typescript-eslint/no-misused-promises": [
        "error",
        { checksVoidReturn: false },
      ],
      "@typescript-eslint/await-thenable": "error",
      "@typescript-eslint/require-await": "warn",
      // @shadcn/lint: only the rules that catch real bugs. A class Tailwind cannot
      // generate silently does nothing; a class built at runtime cannot be checked.
      // `destructive` is the toast's marker for its group-[.destructive] variants.
      "shadcn/no-unknown-classes": ["error", { allow: ["destructive"] }],
      "shadcn/require-static-classes": "error",
      // Deliberately off (2026-09-26 scan of src): no-restyle 2,736, no-raw-colors
      // 490, no-arbitrary-values 458, no-inline-styles 77 hits, none auto-fixable.
      // Fixing them changes how pages look; most are in the lesson v2/v3 test
      // views. Enable one at a time with a screenshot check (docs/DESIGN_SYSTEM.md).
    },
  },
  {
    // Test files legitimately reach for `any` when building minimal fakes of
    // third-party client shapes (the R2/S3 mocks, for one).
    files: ["tests/**/*.ts", "tests/**/*.tsx"],
    rules: {
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/require-await": "off",
    },
  },
  {
    // Offline curriculum-authoring scripts transform hand-written enriched JSON
    // that has no fixed schema. They never run in the app or the Worker, and
    // their output is sanitized and checked when the bundle is built. Only
    // `any` is relaxed here; every promise rule above still applies.
    files: [
      "script/apply-ladder-learning.ts",
      "script/convert-enriched-to-blocks.ts",
      "script/merge-enriched.ts",
    ],
    rules: {
      "@typescript-eslint/no-explicit-any": "off",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // OpenNext/Wrangler build output — generated, never hand-edited.
    ".open-next/**",
    ".wrangler/**",
    "runner/.wrangler/**",
    "runner/public/**",
    "public/codemirror/**",
    "artifacts/**",
    "coverage/**",
    "release/**",
    // Agent Manager state, including nested worktrees, is not application source.
    ".kilo/**",
    "cloudflare-env.d.ts",
    "script/worker-binding-check.ts",
  ]),
]);

export default eslintConfig;
