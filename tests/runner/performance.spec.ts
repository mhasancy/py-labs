import { writeFile } from "node:fs/promises";
import { test, expect, type Page } from "@playwright/test";
import type { ExecuteRequest, ExecuteResponse } from "../../runner/src/protocol";

type Harness = Window & {
  ready: boolean;
  execute: (input: Omit<ExecuteRequest, "runId">, options?: { onStarted?: () => void }) => Promise<ExecuteResponse>;
  prewarm: () => () => void;
  isWarm: () => boolean;
};
type Sample = { preparationMs: number; clickToStartedMs: number; clickToResultMs: number };

async function measure(page: Page, prepared: boolean): Promise<Sample> {
  await page.goto("/");
  await page.waitForFunction(() => (window as unknown as Harness).ready);
  let preparationMs = 0;
  if (prepared) {
    const preparationStart = await page.evaluate(async () => {
      const harness = window as unknown as Harness;
      harness.prewarm();
      // Explicit first Run activates this editor lifetime. Only the subsequent
      // unused interpreter is eligible for background preparation.
      const first = await harness.execute({ code: "pass", timeoutMs: 5000 });
      if (first.exitCode !== 0) throw new Error("Initial benchmark execution failed");
      return performance.now();
    });
    await page.waitForFunction(() => (window as unknown as Harness).isWarm());
    preparationMs = await page.evaluate((started) => performance.now() - started, preparationStart);
  }
  const measured = await page.evaluate(async () => {
    const harness = window as unknown as Harness;
    const clicked = performance.now();
    let startedAt: number | undefined;
    const result = await harness.execute({ code: "print('benchmark')", timeoutMs: 5000 }, {
      onStarted: () => { startedAt = performance.now(); },
    });
    return { result, clickToStartedMs: startedAt === undefined ? -1 : startedAt - clicked, clickToResultMs: performance.now() - clicked };
  });
  expect(measured.result).toMatchObject({ stdout: "benchmark\n", stderr: "", exitCode: 0 });
  expect(measured.clickToStartedMs).toBeGreaterThanOrEqual(0);
  return { preparationMs, clickToStartedMs: measured.clickToStartedMs, clickToResultMs: measured.clickToResultMs };
}

test("record three unprepared and prepared interpreter startup samples", async ({ page, browser }, testInfo) => {
  const unprepared: Sample[] = [];
  const prepared: Sample[] = [];
  for (let sample = 0; sample < 3; sample++) {
    unprepared.push(await measure(page, false));
    prepared.push(await measure(page, true));
  }
  const median = (samples: Sample[], metric: keyof Sample) => [...samples].map((sample) => sample[metric]).sort((a, b) => a - b)[Math.floor(samples.length / 2)];
  const report = {
    recordedAt: new Date().toISOString(),
    browser: browser.version(),
    environment: "Local native Chromium; same-origin pinned runner assets served on loopback; one browser context",
    interpretation: "Unprepared measures the first Run on a fresh fixture page with no automatic prewarm; asset/browser caches may already be warm. Prepared measures a repeated Run after an explicit initial execution, with preparationMs covering the following replenishment delay and fresh interpreter initialization. Initial execution is excluded from the prepared sample. These are local samples, not hosted or Windows device performance guarantees.",
    unprepared,
    prepared,
    median: {
      unprepared: { clickToStartedMs: median(unprepared, "clickToStartedMs"), clickToResultMs: median(unprepared, "clickToResultMs") },
      prepared: { preparationMs: median(prepared, "preparationMs"), clickToStartedMs: median(prepared, "clickToStartedMs"), clickToResultMs: median(prepared, "clickToResultMs") },
    },
  };
  const outputPath = testInfo.outputPath("python-startup-benchmark.json");
  await writeFile(outputPath, `${JSON.stringify(report, null, 2)}\n`);
  await testInfo.attach("python-startup-benchmark", { path: outputPath, contentType: "application/json" });
  console.log(`Python startup benchmark: ${JSON.stringify(report.median)}`);
});
