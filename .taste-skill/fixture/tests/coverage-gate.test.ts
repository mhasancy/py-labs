/** Synthetic report fixtures test the gate itself; they are never used as application coverage evidence. */
import { globSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { afterAll, describe, expect, it } from "vite-plus/test";
import { COVERAGE_INCLUDE, COVERAGE_EXCLUDE } from "../script/coverage-policy.mjs";

const directory = mkdtempSync(join(tmpdir(), "pylabs-coverage-gate-"));
const metrics = ["lines", "functions", "branches", "statements"] as const;
type Counter = { total: number; covered: number; skipped: number; pct: number };
type Summary = Record<(typeof metrics)[number], Counter>;
function summary(count: number): Summary {
  return Object.fromEntries(metrics.map(metric => [metric, { total: count, covered: count, skipped: 0, pct: 100 }])) as Summary;
}
function fixture(): Record<string, Summary> {
  const files = globSync(COVERAGE_INCLUDE, { exclude: COVERAGE_EXCLUDE });
  return { total: summary(files.length), ...Object.fromEntries(files.map(file => [resolve(file), summary(1)])) };
}
function check(report: Record<string, Summary>) {
  const path = join(directory, "synthetic-summary.json");
  writeFileSync(path, JSON.stringify(report));
  return spawnSync(process.execPath, ["--import", "tsx", "script/analyze-coverage.ts", path], { encoding: "utf8" });
}
afterAll(() => rmSync(directory, { recursive: true, force: true }));
describe("independent coverage-report gate", () => {
  it("accepts a complete internally consistent synthetic fixture", () => {
    const result = check(fixture());
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("Coverage gate passed across");
  });
  it("rejects omitted production modules even when headline totals look sufficient", () => {
    const report = fixture();
    delete report[resolve("src/lib/rate-limit.ts")];
    expect(check(report).stderr).toContain("exactly the current application-logic scope");
  });
  it("rejects forged percentages and inconsistent per-file totals", () => {
    const percentage = fixture(); percentage.total.lines.pct = 99;
    expect(check(percentage).stderr).toContain("percentage disagrees with counters");
    const totals = fixture(); totals.total.lines.total++; totals.total.lines.covered++;
    expect(check(totals).stderr).toContain("total disagrees with file counters");
  });
  it("rejects a critical password regression even when the overall coverage exceeds 70%", () => {
    const report = fixture();
    report[resolve("src/lib/password.ts")].branches = { total: 1, covered: 0, skipped: 0, pct: 0 };
    report.total.branches.covered--;
    report.total.branches.pct = Math.floor(10000 * report.total.branches.covered / report.total.branches.total) / 100;
    const result = check(report);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("password branches below 95%");
  });
});
