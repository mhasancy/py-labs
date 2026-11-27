/** Independently validates the machine-readable V8 report; an absent/empty report fails closed. */
import { readFile } from "node:fs/promises";
import { globSync } from "node:fs";
import { resolve } from "node:path";
import { COVERAGE_INCLUDE, COVERAGE_EXCLUDE, COVERAGE_THRESHOLDS, PASSWORD_COVERAGE_MINIMUM } from "./coverage-policy.mjs";

const metrics = ["lines", "functions", "branches", "statements"] as const;
type Metric = (typeof metrics)[number];
type Counter = { total: number; covered: number; skipped: number; pct: number };
type Summary = Record<Metric, Counter>;
const thresholds: Record<Metric, number> = COVERAGE_THRESHOLDS;

function parseSummary(value: unknown, label: string): Summary {
  if (!value || typeof value !== "object") throw new Error(`Missing coverage summary: ${label}`);
  const result = {} as Summary;
  for (const metric of metrics) {
    const counter = (value as Record<string, unknown>)[metric];
    if (!counter || typeof counter !== "object") throw new Error(`Missing ${label}.${metric}`);
    const { total, covered, skipped, pct } = counter as Record<string, unknown>;
    if (![total, covered, skipped].every(item => typeof item === "number" && Number.isSafeInteger(item) && item >= 0)
      || typeof pct !== "number" || !Number.isFinite(pct) || pct < 0 || pct > 100
      || (covered as number) > (total as number) || (skipped as number) > (total as number)) throw new Error(`Invalid coverage counter: ${label}.${metric}`);
    const calculatedPercentage = total === 0 ? 100 : Math.floor(10_000 * (covered as number) / (total as number)) / 100;
    if (Math.abs(pct - calculatedPercentage) > 0.000001) throw new Error(`Coverage percentage disagrees with counters: ${label}.${metric}`);
    result[metric] = { total: total as number, covered: covered as number, skipped: skipped as number, pct };
  }
  return result;
}

async function main(): Promise<void> {
  const filename = resolve(process.argv[2] ?? "coverage/coverage-summary.json");
  const report: unknown = JSON.parse(await readFile(filename, "utf8"));
  if (!report || typeof report !== "object" || Array.isArray(report)) throw new Error("Invalid coverage report");
  const entries = report as Record<string, unknown>;
  const total = parseSummary(entries.total, "total");
  if (total.lines.total === 0 || total.functions.total === 0) throw new Error("Coverage report has no measured application logic");
  const expected = new Set(globSync(COVERAGE_INCLUDE, { exclude: COVERAGE_EXCLUDE }).map(file => resolve(file)));
  const fileEntries = Object.entries(entries).filter(([key]) => key !== "total");
  const measured = new Map(fileEntries.map(([key, value]) => [resolve(key), value]));
  if (expected.size === 0 || measured.size !== fileEntries.length || measured.size !== expected.size || [...expected].some(file => !measured.has(file))) {
    throw new Error("Coverage report does not contain exactly the current application-logic scope; rerun the complete coverage suite");
  }
  const totals = Object.fromEntries(metrics.map(metric => [metric, { total: 0, covered: 0, skipped: 0 }])) as Record<Metric, Omit<Counter, "pct">>;
  for (const [key, value] of measured) {
    const file = parseSummary(value, key);
    for (const metric of metrics) for (const field of ["total", "covered", "skipped"] as const) totals[metric][field] += file[metric][field];
  }
  for (const metric of metrics) for (const field of ["total", "covered", "skipped"] as const) {
    if (totals[metric][field] !== total[metric][field]) throw new Error(`Coverage total disagrees with file counters: ${metric}.${field}`);
  }
  const passwordKey = Object.keys(entries).find(key => resolve(key) === resolve("src/lib/password.ts"));
  if (!passwordKey) throw new Error("Critical password module is absent from the coverage report");
  const password = parseSummary(entries[passwordKey], "password");
  const failures: string[] = [];
  for (const metric of metrics) {
    console.log(`${metric}: ${total[metric].pct}% (${total[metric].covered}/${total[metric].total}); minimum ${thresholds[metric]}%`);
    if (total[metric].pct < thresholds[metric]) failures.push(`${metric} below ${thresholds[metric]}%`);
    if (password[metric].pct < PASSWORD_COVERAGE_MINIMUM) failures.push(`password ${metric} below ${PASSWORD_COVERAGE_MINIMUM}% (${password[metric].pct}%)`);
  }
  console.log(`Password: ${metrics.map(metric => `${metric} ${password[metric].pct}%`).join(", ")}`);
  if (failures.length) throw new Error(`Coverage gate failed: ${failures.join("; ")}`);
  console.log(`Coverage gate passed across ${expected.size} application-logic modules. Scope and exclusions: docs/COVERAGE_POLICY.md`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Coverage analysis failed");
  process.exitCode = 1;
});
