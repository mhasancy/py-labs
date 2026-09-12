/** One gate definition shared by Vitest and the independent report validator. */
export const COVERAGE_INCLUDE = [
  "src/lib/**/*.ts",
  "src/db/**/*.ts",
  "src/actions/**/*.ts",
  "src/app/actions/**/*.ts",
  "src/app/api/**/route.ts",
  "src/jobs/**/*.ts",
];
export const COVERAGE_EXCLUDE = ["src/db/*schema.ts"];
export const COVERAGE_THRESHOLDS = { lines: 70, functions: 70, statements: 70, branches: 60 };
export const PASSWORD_COVERAGE_MINIMUM = 95;
