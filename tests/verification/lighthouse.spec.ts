import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { createServer } from "node:net";
import { chromium, expect, test } from "@playwright/test";

/**
 * R7 Lighthouse on Home and a lesson (REDESIGN_PLAN section 5: performance and
 * accessibility not lower than the evidence in docs/evidence/).
 *
 * Runs the pinned `lighthouse` devDependency against the isolated production
 * test server (playwright.config.ts) through Playwright's own Chromium, so no
 * system Chrome or chrome-launcher is involved. Lighthouse applies its default
 * mobile emulation and simulated throttling; it runs once, on the desktop
 * project, because it emulates the phone itself.
 *
 * The budget is the 2026-09-18 production-build Home baseline
 * (docs/evidence/lighthouse-home-prod.report.json): Performance 88,
 * Accessibility 100, Best practices 96, SEO 100. The lesson had no baseline and
 * is held to the same budget. Reports land in this test's output folder;
 * copy them to docs/evidence/ when recording a run.
 *
 * Scope: `next start` on this machine, not the Worker on Cloudflare's edge, so
 * these numbers say nothing about hosted latency or real phones.
 *
 * One run is noisy on a shared CI machine: unchanged code scored Home between
 * 0.85 and 0.98, almost all of it in Total Blocking Time. Each page therefore
 * runs RUNS times and is judged on the median run, chosen by Lighthouse's own
 * `computeMedianRun` (docs/variability.md in the pinned release). The budget
 * itself is unchanged.
 */

test.skip(({ isMobile }) => isMobile, "Lighthouse emulates its own phone; it runs once, on the desktop project");

const BUDGET = { performance: 0.88, accessibility: 1, "best-practices": 0.96, seo: 1 } as const;
/** Runs a page, judged on the median run. */
const RUNS = 3;

const PAGES = [
  { name: "home", path: "/" },
  { name: "lesson", path: "/courses/python-foundations/basics/first-program" },
] as const;

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      server.close(() => (typeof address === "object" && address ? resolve(address.port) : reject(new Error("No port"))));
    });
  });
}

for (const target of PAGES) {
  test(`Lighthouse ${target.name} meets the budget`, async ({ baseURL }, testInfo) => {
    test.setTimeout(240_000 * RUNS);
    const port = await freePort();
    // Full Chromium in new headless mode; Lighthouse attaches over the debugging port.
    const browser = await chromium.launch({ channel: "chromium", args: [`--remote-debugging-port=${port}`] });
    try {
      // ESM-only package: loaded on demand from this CommonJS-transpiled spec.
      const { default: lighthouse } = await import("lighthouse");
      const { computeMedianRun } = await import("lighthouse/core/lib/median-run.js");
      const measure = () => lighthouse(new URL(target.path, baseURL).href, {
        port,
        output: ["json", "html"],
        logLevel: "error",
        onlyCategories: Object.keys(BUDGET),
      });
      const runs: NonNullable<Awaited<ReturnType<typeof measure>>>[] = [];
      for (let run = 0; run < RUNS; run += 1) {
        // NO_NAVSTART: Chromium handed back a trace without the navigation, so nothing
        // was measured. Only that error is run again.
        let result = await measure();
        for (let retry = 0; retry < 2 && result?.lhr.runtimeError?.code === "NO_NAVSTART"; retry += 1) result = await measure();
        expect(result, "Lighthouse returned a result").toBeTruthy();
        // Any other runtime error fails the page rather than being outvoted.
        expect(result!.lhr.runtimeError, "Lighthouse runtime error").toBeUndefined();
        runs.push(result!);
      }
      const medianLhr = computeMedianRun(runs.map(run => run.lhr));
      const { lhr, report } = runs.find(run => run.lhr === medianLhr)!;
      const [json, html] = Array.isArray(report) ? report : [report, ""];
      const base = testInfo.outputPath(`r7-lighthouse-${target.name}.report`);
      mkdirSync(dirname(base), { recursive: true });
      writeFileSync(`${base}.json`, json);
      if (html) {
        writeFileSync(`${base}.html`, html);
        await testInfo.attach(`lighthouse-${target.name}.html`, { path: `${base}.html`, contentType: "text/html" });
      }

      const scores = Object.fromEntries(Object.keys(BUDGET).map(id => [id, lhr.categories[id]?.score ?? null]));
      const metrics = Object.fromEntries(
        ["first-contentful-paint", "largest-contentful-paint", "total-blocking-time", "cumulative-layout-shift", "speed-index"]
          .map(id => [id, lhr.audits[id]?.displayValue ?? null]),
      );
      const everyRun = runs.map(run => run.lhr.categories.performance?.score ?? null);
      testInfo.annotations.push({ type: "lighthouse", description: JSON.stringify({ page: target.path, scores, metrics, performanceEveryRun: everyRun, version: lhr.lighthouseVersion }) });

      expect(lhr.runtimeError, "Lighthouse runtime error").toBeUndefined();
      for (const [id, minimum] of Object.entries(BUDGET)) {
        expect.soft(scores[id], `${target.path} ${id} (budget ${minimum * 100})`).toBeGreaterThanOrEqual(minimum);
      }
    } finally {
      await browser.close();
    }
  });
}
