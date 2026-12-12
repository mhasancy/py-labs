import { expect, test, type APIResponse, type Page, type Response } from "@playwright/test";
import { GOOD_PASSWORD, signIn, signOut, signUp, uniqueUsername } from "./helpers";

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

type ObservedRunEvent = { kind: "started" | "result"; runId: string };
type RunObservationWindow = Window & { __playgroundRunEvents?: ObservedRunEvent[] };
type WorkspaceObservationWindow = Window & {
  __stopWorkspaceObservation?: () => { removed: string[]; hidden: string[]; placeholderAppeared: boolean };
};

/** Record even transient remounts; a final screenshot cannot detect a flash. */
async function observeWorkspace(page: Page, requireOutput = false): Promise<void> {
  await page.evaluate((watchOutput) => {
    const selectors = {
      workspace: '[data-testid="playground-workspace"]',
      editor: ".CodeMirror",
      output: '[data-testid="text-output"]',
    };
    const nodes = Object.entries(selectors).map(([name, selector]) => {
      const node = document.querySelector<HTMLElement>(selector);
      if (!node) throw new Error(`Missing ${name} before Run`);
      return { name, node };
    });
    const removed = new Set<string>();
    const hidden = new Set<string>();
    let placeholderAppeared = false;
    const inspectOutput = () => {
      if (watchOutput && document.querySelector('[data-testid="text-output"]')?.textContent?.includes("Nothing yet.")) placeholderAppeared = true;
    };
    const observer = new MutationObserver((records) => {
      inspectOutput();
      for (const record of records) {
        for (const detached of record.removedNodes) {
          for (const { name, node } of nodes) {
            if (detached === node || detached.contains(node)) removed.add(name);
          }
        }
      }
    });
    observer.observe(document.documentElement, { childList: true, characterData: true, subtree: true });
    let frame = 0;
    const sample = () => {
      for (const { name, node } of nodes) {
        // checkVisibility includes hidden ancestors, which is how Suspense can
        // hide the old workspace without replacing the editor DOM itself.
        if (!node.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) hidden.add(name);
      }
      frame = requestAnimationFrame(sample);
    };
    frame = requestAnimationFrame(sample);
    (window as WorkspaceObservationWindow).__stopWorkspaceObservation = () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      inspectOutput();
      return { removed: [...removed], hidden: [...hidden], placeholderAppeared };
    };
  }, requireOutput);
}

async function workspaceGeometry(page: Page) {
  return page.evaluate(() => {
    const rect = (selector: string) => {
      const element = document.querySelector(selector);
      if (!element) throw new Error(`Missing geometry target: ${selector}`);
      const { x, y, width, height } = element.getBoundingClientRect();
      return { x, y, width, height };
    };
    return {
      editor: rect('[data-testid="pane-editor"]'),
      output: rect('[data-testid="pane-output"]'),
      terminalViewport: rect('[data-testid="terminal-scroll"]'),
      runButton: rect('[data-testid="button-run"]'),
      scrollY: window.scrollY,
    };
  });
}

async function replaceSource(page: Page, source: string): Promise<void> {
  await page.waitForFunction(() => Boolean(document.querySelector(".CodeMirror")));
  await page.evaluate((value) => {
    const host = document.querySelector(".CodeMirror") as unknown as {
      CodeMirror: { setValue: (code: string) => void };
    };
    host.CodeMirror.setValue(value);
  }, source);
}

function isPlaygroundAction(response: Response): boolean {
  const request = response.request();
  return request.method() === "POST" && new URL(request.url()).pathname === "/playground" && Boolean(request.headers()["next-action"]);
}

/**
 * This pinned Next version sends action results and an optional page render in
 * the same POST response. Counting GET refreshes alone misses that path. Keep
 * this small decoder scoped to JSON records in our synthetic action fixtures;
 * it is not a general React Flight implementation.
 */
async function actionRecords(response: Pick<Response, "status" | "headers" | "text">): Promise<unknown[]> {
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("text/x-component");
  const records: unknown[] = [];
  for (const line of (await response.text()).split("\n")) {
    const match = /^[0-9a-f]+:(.*)$/i.exec(line);
    if (!match) continue;
    try { records.push(JSON.parse(match[1])); } catch { /* Module/debug records are not JSON results. */ }
  }
  const envelope = records.find((record): record is Record<string, unknown> =>
    typeof record === "object" && record !== null && "a" in record && "b" in record);
  expect(envelope, "Server Action response must contain its result envelope").toBeDefined();
  // Next leaves `f` (flight data) out when an action renders nothing.
  expect(envelope?.f ?? "", "Save/list/load must return no active-page render payload").toBe("");
  return records;
}

async function renameEditorFile(page: Page, filename: string): Promise<void> {
  await page.getByTestId("button-filename").click();
  await page.getByTestId("input-filename").fill(filename);
  await page.getByTestId("input-filename").press("Enter");
  await expect(page.getByTestId("button-filename")).toHaveText(filename);
}

/** Observe lifecycle metadata only; never retain capabilities or learner code. */
async function observeRuns(page: Page): Promise<void> {
  await page.addInitScript(() => {
    if (window !== window.top) return;
    const observed = window as RunObservationWindow;
    observed.__playgroundRunEvents = [];
    window.addEventListener("message", (event: MessageEvent<unknown>) => {
      const frame = document.querySelector<HTMLIFrameElement>('iframe[src*="python-runner.html"]');
      if (!frame || event.source !== frame.contentWindow || event.origin !== new URL(frame.src).origin) return;
      const data = event.data as Record<string, unknown> | null;
      if (!data || data.protocol !== "pylabs-python-v3" || typeof data.runId !== "string") return;
      if (data.kind === "started" || data.kind === "result") {
        observed.__playgroundRunEvents?.push({ kind: data.kind, runId: data.runId });
      }
    });
  });
}

async function runEvents(page: Page): Promise<ObservedRunEvent[]> {
  return page.evaluate(() => (window as RunObservationWindow).__playgroundRunEvents ?? []);
}

test.describe("playground", () => {
  test("keeps the workspace mounted and visible while a signed-in run waits and resumes", async ({ page }) => {
    test.setTimeout(RUN_TIMEOUT + 30_000);
    await signUp(page, uniqueUsername("stable"), GOOD_PASSWORD);
    await page.goto("/playground");
    await replaceSource(page, 'print("ONE START")\nname = input("Name: ")\nprint("Hello", name)\n');
    await observeWorkspace(page);
    let accountingPosts = 0;
    let documentNavigations = 0;
    let routeRefreshes = 0;
    page.on("request", (request) => {
      const path = new URL(request.url()).pathname;
      if (request.isNavigationRequest() && request.frame() === page.mainFrame()) documentNavigations++;
      if (path === "/playground" && request.method() === "GET" && request.headers().rsc === "1") routeRefreshes++;
      if (path === "/playground" && request.method() === "POST" && request.headers()["next-action"]) accountingPosts++;
    });
    const accountingResponse = page.waitForResponse(isPlaygroundAction, { timeout: RUN_TIMEOUT });
    await page.getByTestId("button-run").click();
    await expect(page.getByTestId("text-input-prompt")).toHaveText("Name: ", { timeout: RUN_TIMEOUT });
    await expect(page.getByTestId("text-output")).toHaveText("ONE START\nName: ");
    await expect(page.getByTestId("button-stop")).toBeEnabled();
    await page.getByTestId("input-answer").fill("Ada");
    await page.getByTestId("input-answer").press("Enter");
    await expect(page.getByTestId("text-output")).toHaveText("ONE START\nName: Ada\nHello Ada\n", { timeout: RUN_TIMEOUT });
    await expect(page.getByTestId("text-run-state")).toHaveText("Finished");
    await expect.poll(() => accountingPosts).toBe(1);
    await actionRecords(await accountingResponse);
    const continuity = await page.evaluate(() => {
      const stop = (window as WorkspaceObservationWindow).__stopWorkspaceObservation;
      if (!stop) throw new Error("Workspace observation was lost through navigation");
      return stop();
    });
    expect(continuity).toEqual({ removed: [], hidden: [], placeholderAppeared: false });
    expect(documentNavigations).toBe(0);
    expect(routeRefreshes).toBe(0);
  });

  test("a repeat Run keeps prior output until replacement and input does not move the panes or page", async ({ page }) => {
    test.setTimeout(RUN_TIMEOUT * 2);
    await page.goto("/playground");
    await replaceSource(page, 'print("PREVIOUS RESULT")\n');
    await page.getByTestId("button-run").click();
    await expect(page.getByTestId("text-output")).toHaveText("PREVIOUS RESULT\n", { timeout: RUN_TIMEOUT });
    await expect(page.getByTestId("text-run-state")).toHaveText("Finished");
    await replaceSource(page, 'for line in range(30):\n    print("Output", line)\nname = input("Name: ")\nprint("Hello", name)\n');
    // Choose a scroll position once. Triggering the semantic button directly
    // avoids Playwright scrolling it into view, so input focus is the only
    // possible source of an unwanted page jump in this assertion.
    await page.evaluate(() => window.scrollTo(0, 0));
    const before = await workspaceGeometry(page);
    await observeWorkspace(page, true);
    await page.getByTestId("button-run").evaluate((element) => (element as HTMLButtonElement).click());
    await expect(page.getByTestId("text-input-prompt")).toHaveText("Name: ", { timeout: RUN_TIMEOUT });
    await expect.poll(() => page.evaluate(() => {
      const viewport = document.querySelector('[data-testid="terminal-scroll"]')?.getBoundingClientRect();
      const input = document.querySelector('[data-testid="input-answer"]')?.getBoundingClientRect();
      return Boolean(viewport && input && input.top >= viewport.top - 1 && input.bottom <= viewport.bottom + 1);
    })).toBe(true);
    const waiting = await workspaceGeometry(page);
    for (const name of ["editor", "output", "terminalViewport", "runButton"] as const) {
      for (const dimension of ["x", "y", "width", "height"] as const) {
        expect(Math.abs(waiting[name][dimension] - before[name][dimension])).toBeLessThanOrEqual(1);
      }
    }
    expect(waiting.scrollY).toBe(before.scrollY);
    await page.getByTestId("input-answer").fill("Grace");
    await page.getByTestId("input-answer").press("Enter");
    const lines = Array.from({ length: 30 }, (_, index) => `Output ${index}\n`).join("");
    await expect(page.getByTestId("text-output")).toHaveText(`${lines}Name: Grace\nHello Grace\n`, { timeout: RUN_TIMEOUT });
    const continuity = await page.evaluate(() => {
      const stop = (window as WorkspaceObservationWindow).__stopWorkspaceObservation;
      if (!stop) throw new Error("Workspace observation was lost through navigation");
      return stop();
    });
    expect(continuity).toEqual({ removed: [], hidden: [], placeholderAppeared: false });
  });

  test("Save returns no page render, preserves the transcript, and Drive loads the latest version", async ({ page }) => {
    test.setTimeout(RUN_TIMEOUT + 45_000);
    await signUp(page, uniqueUsername("saveui"), GOOD_PASSWORD);
    await page.goto("/playground");
    await replaceSource(page, 'print("STABLE TRANSCRIPT")\n');
    await page.getByTestId("button-run").click();
    await expect(page.getByTestId("text-output")).toHaveText("STABLE TRANSCRIPT\n", { timeout: RUN_TIMEOUT });
    await expect(page.getByTestId("text-run-state")).toHaveText("Finished");
    await observeWorkspace(page, true);
    const firstSource = 'print("SAVE_ONE")\n';
    const latestSource = 'print("SAVE_TWO_UPDATED")\n';
    const firstSaved = page.waitForResponse((response) => isPlaygroundAction(response)
      && Boolean(response.request().postData()?.includes("SAVE_ONE")));
    await replaceSource(page, firstSource);
    await page.getByTestId("button-save-file").click();
    const firstRecords = await actionRecords(await firstSaved);
    const first = firstRecords.find((record): record is Record<string, unknown> =>
      typeof record === "object" && record !== null && "fileId" in record && "version" in record);
    expect(first).toMatchObject({ ok: true, filename: "main.py", version: 1 });
    expect(typeof first?.fileId).toBe("number");
    const fileId = first?.fileId as number;
    await expect(page.getByTestId("badge-save-status")).toContainText("Saved");

    const updated = page.waitForResponse((response) => isPlaygroundAction(response)
      && Boolean(response.request().postData()?.includes("SAVE_TWO_UPDATED")));
    await replaceSource(page, latestSource);
    await page.getByTestId("button-save-file").click();
    const updatedRecords = await actionRecords(await updated);
    expect(updatedRecords).toContainEqual(expect.objectContaining({ ok: true, fileId, filename: "main.py", version: 2 }));
    await expect(page.getByTestId("badge-save-status")).toContainText("Saved");
    await expect(page.getByTestId("text-output")).toHaveText("STABLE TRANSCRIPT\n");
    const continuity = await page.evaluate(() => {
      const stop = (window as WorkspaceObservationWindow).__stopWorkspaceObservation;
      if (!stop) throw new Error("Save navigated away from the observed workspace");
      return stop();
    });
    expect(continuity).toEqual({ removed: [], hidden: [], placeholderAppeared: false });

    const listed = page.waitForResponse(isPlaygroundAction);
    await page.getByTestId("button-open-drive").click();
    const listRecords = await actionRecords(await listed);
    expect(listRecords).toContainEqual(expect.arrayContaining([
      expect.objectContaining({ id: fileId, name: "main.py", size: Buffer.byteLength(latestSource) }),
    ]));
    await expect(page.getByTestId(`button-open-file-${fileId}`)).toBeDisabled();
    // Opening an explicit new file is allowed to clear output. The completed
    // observer above covers only background saves, before this user action.
    await page.getByTestId("button-new-file").click();
    await page.getByTestId("button-open-drive").click();
    await expect(page.getByTestId(`button-open-file-${fileId}`)).toBeEnabled();
    const loaded = page.waitForResponse(isPlaygroundAction);
    await page.getByTestId(`button-open-file-${fileId}`).click();
    const loadRecords = await actionRecords(await loaded);
    expect(loadRecords).toContainEqual(expect.objectContaining({ ok: true, fileId, version: 2, code: latestSource }));
    await expect.poll(() => page.evaluate(() => {
      const editor = document.querySelector(".CodeMirror") as unknown as { CodeMirror: { getValue: () => string } };
      return editor.CodeMirror.getValue();
    })).toBe(latestSource);
  });

  test("a delayed save for file A cannot replace a new file B identity or source", async ({ page }) => {
    await signUp(page, uniqueUsername("latesv"), GOOD_PASSWORD);
    await page.goto("/playground");
    await renameEditorFile(page, "saved-a.py");
    await replaceSource(page, 'print("DELAYED_SAVE_A")\n');

    let releaseDelivery = () => {};
    const deliveryGate = new Promise<void>((resolve) => { releaseDelivery = resolve; });
    let resolveServerSave: (response: APIResponse) => void = () => {};
    let rejectServerSave: (reason: unknown) => void = () => {};
    const savedOnServer = new Promise<APIResponse>((resolve, reject) => {
      resolveServerSave = resolve;
      rejectServerSave = reject;
    });
    let held = false;
    await page.route("**/playground", async (route) => {
      const request = route.request();
      if (held || request.method() !== "POST" || !request.headers()["next-action"] || !request.postData()?.includes("DELAYED_SAVE_A")) {
        await route.continue();
        return;
      }
      held = true;
      // Commit the real storage operation, delay only its browser delivery.
      // No invented success payload can conceal a wrong server file identity.
      const fallbackRelease = setTimeout(releaseDelivery, 20_000);
      try {
        const response = await route.fetch();
        resolveServerSave(response);
        await deliveryGate;
        await route.fulfill({ response });
      } catch (error) {
        rejectServerSave(error);
        await route.abort();
      } finally {
        clearTimeout(fallbackRelease);
      }
    });
    try {
      await page.getByTestId("button-save-file").click();
      const firstRecords = await actionRecords(await savedOnServer);
      const first = firstRecords.find((record): record is Record<string, unknown> =>
        typeof record === "object" && record !== null && "fileId" in record && "version" in record);
      expect(first).toMatchObject({ ok: true, filename: "saved-a.py", version: 1 });

      // The modal opens immediately even if its separate listing action waits
      // behind A's response. New Blank File must remain available there.
      await page.getByTestId("button-open-drive").click();
      await page.getByTestId("button-new-file").click();
      await renameEditorFile(page, "saved-b.py");
      const secondSource = 'print("INDEPENDENT_SAVE_B")\n';
      await replaceSource(page, secondSource);
      const secondSaved = page.waitForResponse((response) => isPlaygroundAction(response)
        && Boolean(response.request().postData()?.includes("INDEPENDENT_SAVE_B")));
      await page.getByTestId("button-save-file").click();
      releaseDelivery();
      const secondRecords = await actionRecords(await secondSaved);
      const second = secondRecords.find((record): record is Record<string, unknown> =>
        typeof record === "object" && record !== null && "fileId" in record && "version" in record);
      expect(second).toMatchObject({ ok: true, filename: "saved-b.py", version: 1 });
      expect(typeof second?.fileId).toBe("number");
      expect(second?.fileId).not.toBe(first?.fileId);
      await expect(page.getByTestId("button-filename")).toHaveText("saved-b.py");
      await expect(page.getByTestId("badge-save-status")).toContainText("Saved");
      await expect.poll(() => page.evaluate(() => {
        const editor = document.querySelector(".CodeMirror") as unknown as { CodeMirror: { getValue: () => string } };
        return editor.CodeMirror.getValue();
      })).toBe(secondSource);
    } finally {
      releaseDelivery();
      await page.unroute("**/playground");
    }
  });

  test("Back to Drive refreshes saved metadata without rendering the active Playground", async ({ page }) => {
    await signUp(page, uniqueUsername("backdr"), GOOD_PASSWORD);
    await page.goto("/files");
    const originalSource = 'print("OLD")\n';
    const latestSource = 'print("DRIVE_BACK_HAS_CURRENT_CONTENT_AND_SIZE")\n';
    await page.getByTestId("input-file").setInputFiles({
      name: "back-navigation.py", mimeType: "text/x-python", buffer: Buffer.from(originalSource),
    });
    await page.getByTestId("button-upload").click();
    await expect(page.getByTestId("text-upload-status")).toContainText("back-navigation.py uploaded.");
    const row = page.locator('[data-testid^="file-row-"]').filter({ hasText: "back-navigation.py" });
    await expect(row).toHaveCount(1);
    const fileId = Number((await row.getAttribute("data-testid"))?.replace("file-row-", ""));
    expect(Number.isSafeInteger(fileId)).toBe(true);
    await expect(row).toContainText(`${Buffer.byteLength(originalSource)} B`);
    // This is a client navigation, so Back can restore Next's cached Drive
    // tree. A hard reload would hide the stale-back-navigation regression.
    await page.getByTestId(`link-playground-${fileId}`).click();
    await expect(page).toHaveURL(new RegExp(`/playground\\?fileId=${fileId}$`));
    await replaceSource(page, latestSource);
    await observeWorkspace(page);
    const saved = page.waitForResponse((response) => isPlaygroundAction(response)
      && Boolean(response.request().postData()?.includes("DRIVE_BACK_HAS_CURRENT_CONTENT_AND_SIZE")));
    await page.getByTestId("button-save-file").click();
    const records = await actionRecords(await saved);
    expect(records).toContainEqual(expect.objectContaining({ ok: true, fileId, version: 2 }));
    await expect(page.getByTestId("badge-save-status")).toContainText("Saved");
    const continuity = await page.evaluate(() => {
      const stop = (window as WorkspaceObservationWindow).__stopWorkspaceObservation;
      if (!stop) throw new Error("Save replaced the active Playground");
      return stop();
    });
    expect(continuity).toEqual({ removed: [], hidden: [], placeholderAppeared: false });
    await page.goBack();
    await expect(page).toHaveURL(/\/files$/);
    await expect(page.getByTestId(`file-row-${fileId}`)).toContainText(`${Buffer.byteLength(latestSource)} B`);
    const downloaded = await page.evaluate(async (id) => {
      const response = await fetch(`/api/files/${id}`);
      return { status: response.status, code: await response.text() };
    }, fileId);
    expect(downloaded).toEqual({ status: 200, code: latestSource });
  });

  test("runs Python and prints to the output pane", async ({ page }) => {
    await page.goto("/playground");
    await expect(page.getByTestId("chip-runtime")).toBeVisible();
    await page.getByTestId("button-run").click();
    await expect(page.getByTestId("text-output")).toContainText("Hello, PyLabs!", {
      timeout: RUN_TIMEOUT,
    });
  });

  test("two inputs resume one frozen run and retain each printed line once", async ({ page }) => {
    test.setTimeout(RUN_TIMEOUT + 30_000);
    await observeRuns(page);
    await page.goto("/playground");
    await expect(page.getByTestId("chip-runtime")).toBeVisible();
    await replaceSource(page, [
      'print("BEFORE INPUT")',
      'name = input("Name: ")',
      'print("AFTER FIRST", name)',
      'age = int(input("Age: "))',
      'print(f"{name} is {age}")',
    ].join("\n"));
    let learningWrites = 0;
    page.on("request", (request) => {
      if (request.method() === "POST" && request.headers()["next-action"] && new URL(request.url()).pathname === "/playground") learningWrites++;
    });
    await expect(page.getByTestId("input-answer")).toHaveCount(0);
    await page.getByTestId("button-run").click();
    const firstPrompt = page.getByTestId("text-input-prompt");
    await expect(firstPrompt).toHaveText("Name: ", { timeout: RUN_TIMEOUT });
    await expect(page.getByTestId("text-run-state")).toHaveText("Waiting for input");
    await expect(page.getByTestId("button-run")).toBeDisabled();
    await expect(page.getByTestId("button-stop")).toBeEnabled();
    const output = page.getByTestId("text-output");
    await expect(output).toContainText("BEFORE INPUT\nName: ");
    const beforeAnswer = await output.textContent();

    // Editing while parked affects the next Run, never the already executing
    // source. The former replay implementation read the editor again here.
    await replaceSource(page, 'print("EDITED SOURCE MUST WAIT FOR THE NEXT RUN")\n');
    await page.getByTestId("input-answer").fill("Ada");
    await page.getByTestId("input-answer").press("Enter");
    await expect(firstPrompt).toHaveText("Age: ", { timeout: RUN_TIMEOUT });
    await expect(output).toContainText("Name: Ada\nAFTER FIRST Ada\nAge: ");
    expect((await output.textContent())?.startsWith(beforeAnswer ?? "")).toBe(true);
    expect((await runEvents(page)).filter((event) => event.kind === "started")).toHaveLength(1);
    await page.getByTestId("input-answer").fill("7");
    await page.getByTestId("input-answer").press("Enter");
    await expect(output).toHaveText("BEFORE INPUT\nName: Ada\nAFTER FIRST Ada\nAge: 7\nAda is 7\n", { timeout: RUN_TIMEOUT });
    await expect(page.getByTestId("form-input-prompt")).toHaveCount(0);
    await expect(page.getByTestId("text-run-state")).toHaveText("Finished");
    const events = await runEvents(page);
    expect(events.map((event) => event.kind)).toEqual(["started", "result"]);
    expect(new Set(events.map((event) => event.runId)).size).toBe(1);
    // A guest Run records nothing, so it sends no Server Action at all.
    expect(learningWrites).toBe(0);
  });

  test("duplicate submission cannot answer the next input prompt", async ({ page }) => {
    test.setTimeout(RUN_TIMEOUT + 30_000);
    await observeRuns(page);
    await page.goto("/playground");
    await replaceSource(page, 'first = input("First: ")\nsecond = input("Second: ")\nprint(first, second)\n');
    await page.getByTestId("button-run").click();
    await expect(page.getByTestId("text-input-prompt")).toHaveText("First: ", { timeout: RUN_TIMEOUT });
    await page.getByTestId("input-answer").fill("one");
    // Two Enter submissions can reach the same mounted form before React has
    // removed it. Run/prompt identity must reject the second event immediately.
    await page.getByTestId("form-input-prompt").evaluate((element) => {
      const form = element as HTMLFormElement;
      form.requestSubmit();
      form.requestSubmit();
    });
    await expect(page.getByTestId("text-input-prompt")).toHaveText("Second: ", { timeout: RUN_TIMEOUT });
    await expect(page.getByTestId("input-answer")).toHaveValue("");
    await expect(page.getByTestId("text-run-state")).toHaveText("Waiting for input");
    await page.getByTestId("input-answer").fill("two");
    await page.getByTestId("input-answer").press("Enter");
    await expect(page.getByTestId("text-output")).toHaveText("First: one\nSecond: two\none two\n", { timeout: RUN_TIMEOUT });
    expect((await runEvents(page)).filter((event) => event.kind === "started")).toHaveLength(1);
  });

  test("Stop removes a pending prompt and the next Run starts with no answers", async ({ page }) => {
    test.setTimeout(RUN_TIMEOUT * 2);
    await observeRuns(page);
    await page.goto("/playground");
    await replaceSource(page, 'name = input("Name: ")\nprint("Hello", name)\n');
    await page.getByTestId("button-run").click();
    await expect(page.getByTestId("input-answer")).toBeVisible({ timeout: RUN_TIMEOUT });
    await page.getByTestId("input-answer").fill("discarded answer");
    await page.getByTestId("button-stop").click();
    await expect(page.getByTestId("form-input-prompt")).toHaveCount(0);
    await expect(page.getByTestId("button-run")).toBeEnabled();
    await expect(page.getByTestId("text-run-state")).not.toHaveText("Waiting for input");
    await page.getByTestId("button-run").click();
    await expect(page.getByTestId("text-input-prompt")).toHaveText("Name: ", { timeout: RUN_TIMEOUT });
    await expect(page.getByTestId("input-answer")).toHaveValue("");
    await page.getByTestId("input-answer").fill("Grace");
    await page.getByTestId("input-answer").press("Enter");
    await expect(page.getByTestId("text-output")).toHaveText("Name: Grace\nHello Grace\n", { timeout: RUN_TIMEOUT });
    const starts = (await runEvents(page)).filter((event) => event.kind === "started");
    expect(starts).toHaveLength(2);
    expect(starts[0].runId).not.toBe(starts[1].runId);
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

  test("full view fills the window without the Fullscreen API", async ({ page }) => {
    await page.goto("/playground");
    await page.waitForFunction(() => Boolean(document.querySelector(".CodeMirror")));

    await page.getByTestId("button-full-view").click();
    await expect(page.getByTestId("button-full-view")).toContainText("Exit full view");
    const after = await paneHeights(page);
    expect(after.workspace).toBeGreaterThanOrEqual(after.viewport - 2);
    expect(after.bodyOverflow).toBe("hidden");
    expect(await page.evaluate(() => document.fullscreenElement)).toBeNull();

    await page.keyboard.press("Escape");
    await expect(page.getByTestId("button-full-view")).toContainText("Full view");
    await expect(page.getByTestId("button-full-view")).not.toContainText("Exit");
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

test("shares a new Playground program with another learner, who finds it in Files", async ({ page }) => {
  const owner = uniqueUsername("pgshare");
  const recipient = uniqueUsername("pgfriend");
  await signUp(page, recipient, GOOD_PASSWORD);
  await signOut(page);
  await signUp(page, owner, GOOD_PASSWORD);
  await page.goto("/playground");
  await replaceSource(page, "print('shared from the Playground')\n");

  await page.getByTestId("button-share-file").click();
  const name = `share-${owner}.py`;
  await expect(page.getByTestId("input-share-name")).toHaveValue("playground.py");
  await page.getByTestId("input-share-name").fill(name);
  await page.getByTestId("button-share-save").click();

  const panel = page.locator('[data-testid^="share-panel-"]');
  await expect(panel).toBeVisible();
  await panel.locator('[data-testid^="input-share-id-"]').fill(recipient);
  await panel.locator('[data-testid^="button-share-id-"]').click();
  await expect(panel.locator('[data-testid^="text-share-status-"]')).toContainText("under Shared with you");
  await expect(page.getByTestId("button-filename")).toHaveText(name);

  await signOut(page);
  await signIn(page, recipient, GOOD_PASSWORD);
  await page.goto("/files");
  await expect(page.locator('[data-testid^="shared-file-"]').filter({ hasText: name })).toContainText(`@${owner}`);
});
