import { expect, test, type Page } from "@playwright/test";

/**
 * Step through (WI-20) in the real runner. Tagged @python: it needs the Pyodide
 * runner, so it runs locally with `pnpm test:e2e` and stays out of the
 * critical CI job, like the other playground specs.
 */

const RUN_TIMEOUT = 180_000;

async function replaceSource(page: Page, source: string): Promise<void> {
  await page.waitForFunction(() => Boolean(document.querySelector(".CodeMirror")));
  await page.evaluate((value) => {
    const host = document.querySelector(".CodeMirror") as unknown as { CodeMirror: { setValue: (code: string) => void } };
    host.CodeMirror.setValue(value);
  }, source);
}

test.describe("step through @python", () => {
  test("steps through a five-line loop and shows each value in order", async ({ page }) => {
    await page.goto("/playground");
    await replaceSource(page, "total = 0\nfor n in [2, 3]:\n    total = total + n\n    print(total)\nprint('done')\n");
    await page.getByTestId("button-step-through").click();
    const position = page.getByTestId("text-step-position");
    await expect(position).toHaveText("Step 1 of 10: line 1", { timeout: RUN_TIMEOUT });
    // The terminal stays mounted behind the step view.
    await expect(page.getByTestId("text-output")).toBeAttached();

    const totals: string[] = [];
    for (let step = 1; step < 10; step += 1) {
      await page.getByTestId("button-step-next").click();
      const row = page.getByTestId("row-step-var-total");
      if (await row.count()) totals.push(((await row.locator("td").first().textContent()) ?? "").replace("(changed)", "").trim());
    }
    expect([...new Set(totals)]).toEqual(["0", "2", "5"]);
    await expect(position).toHaveText("Step 10 of 10: program ended");
    await expect(page.getByTestId("text-step-output")).toHaveText("2\n5\ndone");

    await page.keyboard.press("ArrowLeft");
    await expect(position).toHaveText("Step 9 of 10: line 5");
    await page.getByTestId("button-close-step-through").click();
    await expect(page.getByTestId("step-through")).toHaveCount(0);
  });

  test("stops a long loop with the friendly line", async ({ page }) => {
    await page.goto("/playground");
    await replaceSource(page, "n = 0\nwhile n < 1000:\n    n += 1\n");
    await page.getByTestId("button-step-through").click();
    await expect(page.getByTestId("text-step-position")).toHaveText(/^Step 1 of 300/, { timeout: RUN_TIMEOUT });
    await page.getByTestId("input-step-slider").fill("300");
    await expect(page.getByTestId("text-step-stopped")).toContainText("Stopped after 300 steps.");
  });

  test("works on a lesson's worked example at phone width", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/courses/python-foundations/flow/for-loop");
    await page.getByTestId("button-lesson-step-through").first().click();
    await expect(page.getByTestId("text-step-position")).toHaveText(/^Step 1 of \d+: line 1$/, { timeout: RUN_TIMEOUT });
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(width).toBeLessThanOrEqual(390);
  });
});
