import { expect, test } from "@playwright/test";

test("the homepage runs the starter and edits in isolated Python @python", async ({ page }) => {
  await page.goto("/");
  const workbench = page.locator(".home-workbench");
  const output = workbench.getByTestId("text-output");
  const editor = workbench.getByRole("textbox", { name: /Python code editor/ });
  await expect(workbench.getByText("Expected output")).toBeVisible();
  await expect(editor).toBeVisible();

  await workbench.getByTestId("button-run").click();
  await expect(workbench.getByRole("status")).toHaveText("Python finished. Output is available.", { timeout: 30_000 });
  await expect(output).toContainText("7 ▰▰▰▰▰▰▰");

  await workbench.locator(".CodeMirror-line").first().click();
  await editor.press("ControlOrMeta+a");
  await page.keyboard.insertText('print("Edited in PyLabs")');
  await expect(workbench.locator(".CodeMirror-code")).toHaveText(/Edited in PyLabs/);
  await workbench.getByTestId("button-run").click();
  await expect(output).toHaveText("Edited in PyLabs", { timeout: 30_000 });

  await workbench.getByRole("button", { name: "Reset code" }).click();
  await expect(workbench.getByText("Expected output")).toBeVisible();
  await expect(output).toContainText("7 ▰▰▰▰▰▰▰");
});

test("the debugging walkthrough responds to the keyboard with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const lab = page.getByRole("region", { name: "How to debug a Python loop" });
  await expect(lab.getByText("2 checks failed")).toBeVisible();

  const run = lab.getByRole("button", { name: /Run the checks/ });
  await run.focus();
  await run.press("Enter");
  await expect(run).toHaveAttribute("aria-pressed", "true");
  await expect(lab.getByText("Checks passed")).toBeVisible();
  await expect(run).toBeFocused();
});

test("desktop scrolling advances the debugging walkthrough", async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) < 1024, "The walkthrough uses manual controls on narrow screens.");
  await page.goto("/");
  const trace = page.getByRole("button", { name: /Trace the condition/ });
  await trace.evaluate((button) => {
    const middle = button.getBoundingClientRect().top + button.clientHeight / 2;
    window.scrollTo({ top: window.scrollY + middle - window.innerHeight * 0.46, behavior: "instant" });
  });
  await expect(trace).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#home-lab-panel [data-mark='bug']")).toBeVisible();
});
