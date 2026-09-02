import { expect, test } from "@playwright/test";

/**
 * The playground, with fullscreen as the main subject.
 *
 * Fullscreen used to call requestFullscreen() and let the CSS overlay be a
 * fallback, which meant the container never picked up the full-height flex
 * classes when the native call succeeded: the panes collapsed to about 100px
 * and the rest of the screen was the black ::backdrop. The overlay is now what
 * produces the layout in every case, so these assertions are on measured pane
 * geometry rather than on which API happened to fire.
 */

const RUN_TIMEOUT = 180_000;

test.describe("playground", () => {
  test("runs Python and prints to the output pane", async ({ page }) => {
    await page.goto("/playground");
    await expect(page.getByTestId("chip-runtime")).toBeVisible();
    await page.getByTestId("button-run").click();
    await expect(page.getByTestId("text-output")).toContainText("LINUS", {
      timeout: RUN_TIMEOUT,
    });
  });

  test("asks for input in the output pane, one prompt at a time", async ({
    page,
  }) => {
    await page.goto("/playground");
    await expect(page.getByTestId("chip-runtime")).toBeVisible();

    // Replace the starter program through CodeMirror's own API: typing into a
    // contenteditable is slower and flakier than setting the document.
    await page.waitForFunction(() => Boolean(document.querySelector(".CodeMirror")));
    await page.evaluate(() => {
      const host = document.querySelector(".CodeMirror") as unknown as {
        CodeMirror: { setValue: (value: string) => void };
      };
      host.CodeMirror.setValue(
        'name = input("Name: ")\nage = int(input("Age: "))\nprint(f"{name} is {age}")\n',
      );
    });

    // There is no input box to fill in before running. The program has to ask.
    await expect(page.getByTestId("input-answer")).toHaveCount(0);
    await page.getByTestId("button-run").click();

    const firstPrompt = page.getByTestId("text-input-prompt");
    await expect(firstPrompt).toHaveText("Name: ", { timeout: RUN_TIMEOUT });
    await expect(page.getByTestId("text-run-state")).toHaveText("Waiting for input");
    // Nothing has printed yet, and the prompt is not sitting in the transcript
    // twice: it belongs to the form until it has been answered.
    await expect(page.getByTestId("text-output")).toHaveText("");

    await page.getByTestId("input-answer").fill("Ada");
    await page.getByTestId("input-answer").press("Enter");

    // Second prompt, and the first one is now echoed with its answer.
    await expect(firstPrompt).toHaveText("Age: ", { timeout: RUN_TIMEOUT });
    await expect(page.getByTestId("text-output")).toContainText("Name: Ada");

    await page.getByTestId("input-answer").fill("7");
    await page.getByTestId("button-answer").click();

    await expect(page.getByTestId("text-output")).toContainText("Ada is 7", {
      timeout: RUN_TIMEOUT,
    });
    // The run finished, so the prompt is gone and the state has settled.
    await expect(page.getByTestId("form-input-prompt")).toHaveCount(0);
    await expect(page.getByTestId("text-run-state")).toHaveText("Done");
  });

  test("running again re-asks instead of reusing the last answers", async ({
    page,
  }) => {
    await page.goto("/playground");
    await expect(page.getByTestId("chip-runtime")).toBeVisible();
    await page.waitForFunction(() => Boolean(document.querySelector(".CodeMirror")));
    await page.evaluate(() => {
      const host = document.querySelector(".CodeMirror") as unknown as {
        CodeMirror: { setValue: (value: string) => void };
      };
      host.CodeMirror.setValue('print("hi", input("who? "))\n');
    });

    await page.getByTestId("button-run").click();
    await expect(page.getByTestId("input-answer")).toBeVisible({
      timeout: RUN_TIMEOUT,
    });
    await page.getByTestId("input-answer").fill("Ada");
    await page.getByTestId("input-answer").press("Enter");
    await expect(page.getByTestId("text-output")).toContainText("hi Ada", {
      timeout: RUN_TIMEOUT,
    });

    await page.getByTestId("button-run").click();
    await expect(page.getByTestId("input-answer")).toBeVisible({
      timeout: RUN_TIMEOUT,
    });
    // The box starts empty rather than carrying "Ada" over.
    await expect(page.getByTestId("input-answer")).toHaveValue("");
  });

  test("a traceback names your code, not the runtime's internals", async ({
    page,
  }) => {
    await page.goto("/playground");
    await page.waitForFunction(() => Boolean(document.querySelector(".CodeMirror")));
    await page.evaluate(() => {
      const host = document.querySelector(".CodeMirror") as unknown as {
        CodeMirror: { setValue: (value: string) => void };
      };
      host.CodeMirror.setValue("print(1 / 0)\n");
    });
    await page.getByTestId("button-run").click();

    const output = page.getByTestId("text-output");
    await expect(output).toContainText("ZeroDivisionError", {
      timeout: RUN_TIMEOUT,
    });
    await expect(output).toContainText("your code");
    await expect(output).not.toContainText("pyodide");
  });

  test("fullscreen gives both panes the full window height", async ({
    page,
  }) => {
    await page.goto("/playground");
    await page.waitForFunction(() => Boolean(document.querySelector(".CodeMirror")));

    const before = await paneHeights(page);
    await page.getByTestId("button-fullscreen").click();
    await expect(page.getByTestId("button-fullscreen")).toContainText(
      "Exit fullscreen",
    );

    const after = await paneHeights(page);
    // The workspace covers the viewport, and both panes grow with it. The old
    // bug left the editor pane at roughly its header height, so the floor here
    // is deliberately far above that.
    expect(after.workspace).toBeGreaterThanOrEqual(after.viewport - 2);
    expect(after.editor).toBeGreaterThan(before.editor);
    expect(after.editor).toBeGreaterThan(after.viewport * 0.35);
    expect(after.output).toBeGreaterThan(after.viewport * 0.35);
    // The editor fills its pane, so clicking below the last line still focuses
    // it rather than landing on dead space.
    expect(after.codemirror).toBeGreaterThan(after.editor * 0.75);
    // Nothing behind the overlay may scroll.
    expect(after.bodyOverflow).toBe("hidden");
  });

  test("Escape leaves fullscreen and keeps the code", async ({ page }) => {
    await page.goto("/playground");
    await page.waitForFunction(() => Boolean(document.querySelector(".CodeMirror")));
    await page.evaluate(() => {
      const host = document.querySelector(".CodeMirror") as unknown as {
        CodeMirror: { setValue: (value: string) => void };
      };
      host.CodeMirror.setValue("x = 41 + 1\n");
    });

    await page.getByTestId("button-fullscreen").click();
    await expect(page.getByTestId("button-fullscreen")).toContainText("Exit");

    await page.keyboard.press("Escape");
    await expect(page.getByTestId("button-fullscreen")).toContainText(
      "Fullscreen",
    );
    await expect(page.getByTestId("button-fullscreen")).not.toContainText(
      "Exit",
    );

    const kept = await page.evaluate(() => {
      const host = document.querySelector(".CodeMirror") as unknown as {
        CodeMirror: { getValue: () => string };
      };
      return host.CodeMirror.getValue();
    });
    expect(kept).toContain("41 + 1");
  });

  test("loading an example replaces the editor contents", async ({ page }) => {
    await page.goto("/playground");
    await page.waitForFunction(() => Boolean(document.querySelector(".CodeMirror")));
    await page.getByRole("button", { name: /FizzBuzz/ }).click();
    await page.getByTestId("button-run").click();
    await expect(page.getByTestId("text-output")).toContainText("FizzBuzz", {
      timeout: RUN_TIMEOUT,
    });
  });

  test("includes a user-input example", async ({ page }) => {
    await page.goto("/playground");
    await page.waitForFunction(() => Boolean(document.querySelector(".CodeMirror")));
    await page.getByRole("button", { name: /User input/ }).click();

    const code = await page.evaluate(() => {
      const host = document.querySelector(".CodeMirror") as unknown as {
        CodeMirror: { getValue: () => string };
      };
      return host.CodeMirror.getValue();
    });
    expect(code).toContain("input(");
    expect(code).toContain("What is your name?");
  });

  test("changes and remembers the editor font size", async ({ page }) => {
    await page.goto("/playground");
    await page.waitForFunction(() => Boolean(document.querySelector(".CodeMirror")));

    await expect(page.getByTestId("text-editor-font-size")).toHaveText("14px");
    await page.getByTestId("button-font-increase").click();
    await page.getByTestId("button-font-increase").click();
    await expect(page.getByTestId("text-editor-font-size")).toHaveText("16px");
    await expect
      .poll(() =>
        page.locator(".CodeMirror").evaluate(
          (element) => getComputedStyle(element).fontSize,
        ),
      )
      .toBe("16px");

    await page.reload();
    await page.waitForFunction(() => Boolean(document.querySelector(".CodeMirror")));
    await expect(page.getByTestId("text-editor-font-size")).toHaveText("16px");
    await page.getByTestId("button-font-decrease").click();
    await expect(page.getByTestId("text-editor-font-size")).toHaveText("15px");
  });
});

/** Measures the pane geometry that the fullscreen layout is supposed to set. */
async function paneHeights(page: import("@playwright/test").Page) {
  return page.evaluate(() => {
    const height = (selector: string) => {
      const element = document.querySelector(selector);
      return element ? Math.round(element.getBoundingClientRect().height) : 0;
    };
    return {
      workspace: height('[data-testid="playground-workspace"]'),
      editor: height('[data-testid="pane-editor"]'),
      output: height('[data-testid="pane-output"]'),
      codemirror: height(".CodeMirror"),
      viewport: window.innerHeight,
      bodyOverflow: getComputedStyle(document.body).overflow,
    };
  });
}
