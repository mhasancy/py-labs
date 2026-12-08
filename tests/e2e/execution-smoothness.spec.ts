import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";
import { GOOD_PASSWORD, signUp, uniqueUsername } from "./helpers";

const PYTHON_TIMEOUT = 180_000;
const LINE_COUNT = 6000;
const BURST_SOURCE = `for index in range(${LINE_COUNT}):\n    print(index)\n`;
const BURST_OUTPUT = Array.from({ length: LINE_COUNT }, (_, index) => `${index}\n`).join("");

type PaintObservation = {
  outputChanges: number;
  detached: boolean;
  hidden: boolean;
  frames: number;
  maximumFrameGapMs: number;
  longTasks: number[];
};
type ObservedWindow = Window & { __finishExecutionObservation?: () => PaintObservation };

async function replaceSource(scope: Locator, source: string) {
  const editor = scope.locator(".CodeMirror");
  // Snippet editors are built only when near the screen (buildWhenNear).
  await scope.scrollIntoViewIfNeeded();
  await expect(editor).toBeVisible();
  await editor.evaluate((element, value) => {
    const host = element as HTMLElement & { CodeMirror: { setValue: (code: string) => void } };
    host.CodeMirror.setValue(value);
  }, source);
}

/** Records real browser work when this suite is run; collection is not evidence. */
async function observeOutput(output: Locator) {
  await output.evaluate((element) => {
    const node = element as HTMLElement;
    const metrics: PaintObservation = { outputChanges: 0, detached: false, hidden: false, frames: 0, maximumFrameGapMs: 0, longTasks: [] };
    let lastText = node.textContent;
    const observer = new MutationObserver((records) => {
      if (node.textContent !== lastText) { metrics.outputChanges++; lastText = node.textContent; }
      if (!node.isConnected) metrics.detached = true;
      for (const record of records) {
        for (const removed of record.removedNodes) {
          if (removed === node || removed.contains(node)) metrics.detached = true;
        }
      }
    });
    // The ancestor observer catches even a transient unmount/replacement.
    observer.observe(document.body, { childList: true, characterData: true, subtree: true });
    let taskObserver: PerformanceObserver | undefined;
    if (PerformanceObserver.supportedEntryTypes.includes("longtask")) {
      taskObserver = new PerformanceObserver((entries) => {
        for (const task of entries.getEntries()) metrics.longTasks.push(task.duration);
      });
      taskObserver.observe({ type: "longtask" });
    }
    let frame = 0;
    let previous = performance.now();
    const sample = (now: number) => {
      metrics.frames++;
      metrics.maximumFrameGapMs = Math.max(metrics.maximumFrameGapMs, now - previous);
      previous = now;
      if (!node.isConnected) metrics.detached = true;
      if (!node.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) metrics.hidden = true;
      frame = requestAnimationFrame(sample);
    };
    frame = requestAnimationFrame(sample);
    (window as ObservedWindow).__finishExecutionObservation = () => {
      observer.disconnect(); taskObserver?.disconnect(); cancelAnimationFrame(frame);
      return metrics;
    };
  });
}

async function finishObservation(page: Page, testInfo: TestInfo) {
  const metrics = await page.evaluate(() => {
    const finish = (window as ObservedWindow).__finishExecutionObservation;
    if (!finish) throw new Error("Execution observation was lost through navigation");
    return finish();
  });
  await testInfo.attach("browser-execution-observation", {
    body: JSON.stringify({ browserTest: true, project: testInfo.project.name, browser: await page.evaluate(() => navigator.userAgent), scope: "Real Python and DOM execution; frame gaps include this browser and test machine's workload", metrics }, null, 2),
    contentType: "application/json",
  });
  expect(metrics.detached, "The output node stays mounted throughout execution").toBe(false);
  expect(metrics.hidden, "Execution must not hide the previous output pane").toBe(false);
  // A regression to one visible state update per Python print overwhelms the UI.
  // FPS/latency measurements are attached rather than given a hardware-blind SLA.
  expect(metrics.outputChanges).toBeLessThan(200);
  return metrics;
}

/** The whole transcript; the terminal does not draw the newline that ends it. */
const printed = async (output: Locator) => (await output.textContent())?.trimEnd();

test("Playground batches a large transcript and keeps input ordering and the output node", async ({ page }, testInfo) => {
  test.setTimeout(PYTHON_TIMEOUT * 2);
  await page.goto("/playground");
  const workspace = page.getByTestId("playground-workspace");
  await replaceSource(workspace, 'print("PREVIOUS OUTPUT")\n');
  await workspace.getByTestId("button-run").click();
  const output = workspace.getByTestId("text-output");
  await expect.poll(() => printed(output), { timeout: PYTHON_TIMEOUT }).toBe("PREVIOUS OUTPUT");
  await expect(workspace.getByTestId("button-run")).toBeEnabled();
  await replaceSource(workspace, `${BURST_SOURCE}name = input("Name: ")\nprint("Hello", name)\n`);
  await observeOutput(output);
  await workspace.getByTestId("button-run").click();
  await expect.poll(() => workspace.getByTestId("text-input-prompt").textContent(), { timeout: PYTHON_TIMEOUT }).toBe("Name: ");
  await expect.poll(() => printed(output)).toBe(`${BURST_OUTPUT}Name:`);
  await workspace.getByTestId("input-answer").fill("Ada");
  await workspace.getByTestId("input-answer").press("Enter");
  await expect.poll(() => printed(output), { timeout: PYTHON_TIMEOUT }).toBe(`${BURST_OUTPUT}Name: Ada\nHello Ada`);
  await expect(workspace.getByTestId("button-run")).toBeEnabled();
  await finishObservation(page, testInfo);
});

test("lesson code cards preserve their output node and publish an exact large transcript", async ({ page }, testInfo) => {
  test.setTimeout(PYTHON_TIMEOUT * 2);
  await page.goto("/courses/python-foundations/basics/first-program");
  const card = page.locator("[data-python-editor]").filter({ has: page.getByTestId("button-run") }).first();
  await replaceSource(card, 'print("LESSON PREVIOUS")\n');
  await card.getByTestId("button-run").click();
  const output = card.getByTestId("text-output");
  await expect.poll(() => printed(output), { timeout: PYTHON_TIMEOUT }).toBe("LESSON PREVIOUS");
  await expect(card.getByTestId("button-run")).toBeEnabled();
  await replaceSource(card, BURST_SOURCE);
  await observeOutput(output);
  await card.getByTestId("button-run").click();
  await expect.poll(() => printed(output), { timeout: PYTHON_TIMEOUT }).toBe(BURST_OUTPUT.trimEnd());
  await expect(card.getByTestId("button-run")).toBeEnabled();
  await expect(card.getByTestId("button-stop")).toBeDisabled();
  await finishObservation(page, testInfo);
});

// The lesson page no longer hosts a practice exercise (owner decision
// 2026-11-27: practice lives in the Lab). Move this check to a Lab task once a
// fixture can unlock a module's Lab (every lesson complete, every quiz verified).
test.fixme("an exercise is runnable while its completed result is still being saved", async ({ page }) => {
  test.setTimeout(PYTHON_TIMEOUT * 2);
  await signUp(page, uniqueUsername("smoothsave"), GOOD_PASSWORD);
  await page.goto("/courses/python-foundations/basics/variables-constants");
  const exercise = page.locator("#exercise-variables-constants");
  const source = 'first = "sun"\nsecond = "moon"\nfirst, second = second, first\nprint(first, second)\n# ASYNC_EXECUTION_UI\n';
  await replaceSource(exercise, source);
  let release: () => void = () => {};
  const pendingDelivery = new Promise<void>((resolve) => { release = resolve; });
  let persisted = false;
  await page.route("**/courses/python-foundations/basics/variables-constants", async (route) => {
    const request = route.request();
    if (request.method() !== "POST" || !request.headers()["next-action"] || !request.postData()?.includes("ASYNC_EXECUTION_UI")) {
      await route.continue(); return;
    }
    // Commit the real Server Action; hold only delivery back to the client.
    const response = await route.fetch();
    persisted = true;
    await pendingDelivery;
    await route.fulfill({ response });
  });
  try {
    await exercise.getByTestId("button-check").click();
    await expect(exercise).toContainText("Practice complete", { timeout: PYTHON_TIMEOUT });
    await expect.poll(() => persisted, { timeout: 30_000 }).toBe(true);
    await expect(exercise.getByTestId("button-check")).toBeEnabled();
    await expect(exercise.getByTestId("button-stop")).toBeDisabled();
    await expect.poll(() => exercise.getByTestId("text-output").textContent()).toBe("Indented correctly\n");
    // A second execution must not wait behind a pending save of the first one.
    await replaceSource(exercise, 'print("SECOND EXECUTION")\n');
    await exercise.getByTestId("button-check").click();
    await expect.poll(() => exercise.getByTestId("text-output").textContent(), { timeout: PYTHON_TIMEOUT }).toBe("SECOND EXECUTION\n");
    await expect(exercise.getByTestId("button-check")).toBeEnabled();
  } finally {
    release();
    await page.unrouteAll({ behavior: "wait" });
  }
});

// Mounting an editor warms the runner on purpose (AGENTS.md, Python and browser
// boundaries), so this checks the editor DOM only, not the network.
test("a large lesson snippet keeps editor DOM bounded and its last line reachable", async ({ page }) => {
  await page.goto("/courses/python-foundations/basics/first-program");
  const card = page.locator("[data-python-editor]").filter({ has: page.getByTestId("button-run") }).first();
  const editor = card.locator(".CodeMirror");
  const lineCount = 3000;
  await replaceSource(card, `${"#\n".repeat(lineCount - 1)}# LAST SNIPPET LINE`);
  await editor.evaluate((element) => { (element as HTMLElement).dataset.smoothnessIdentity = "same-editor"; });
  await expect.poll(() => editor.locator(".CodeMirror-code .CodeMirror-line").count()).toBeLessThan(200);
  const size = await editor.evaluate((element) => {
    const host = element as HTMLElement & {
      CodeMirror: {
        getValue: () => string;
        getScrollInfo: () => { height: number; clientHeight: number };
        scrollIntoView: (position: { line: number; ch: number }, margin: number) => void;
      };
    };
    const info = host.CodeMirror.getScrollInfo();
    host.CodeMirror.scrollIntoView({ line: 2999, ch: 0 }, 12);
    return { lines: host.CodeMirror.getValue().split("\n").length, ...info, rem: Number.parseFloat(getComputedStyle(document.documentElement).fontSize) };
  });
  expect(size.lines).toBe(lineCount);
  expect(size.height).toBeGreaterThan(size.clientHeight);
  expect(size.clientHeight).toBeLessThanOrEqual(size.rem * 28 + 2);
  await expect(editor.locator(".CodeMirror-code")).toContainText("LAST SNIPPET LINE");
  await expect(editor).toHaveAttribute("data-smoothness-identity", "same-editor");
  await expect.poll(() => editor.locator(".CodeMirror-code .CodeMirror-line").count()).toBeLessThan(200);
});
