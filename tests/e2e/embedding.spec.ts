import { expect, test } from "@playwright/test";

/**
 * Running the app inside a sandboxed iframe.
 *
 * A frame with `sandbox="allow-scripts"` and no `allow-same-origin` has an
 * opaque origin, so requests it makes are cross-origin even to the host it was
 * loaded from. Next puts `crossorigin` on its app-router chunk tags and fonts
 * are always fetched in CORS mode, which means those requests need an
 * `Access-Control-Allow-Origin` header or the browser drops them. Without it the
 * client bundle never boots: the page renders, and then nothing on it responds
 * to a click, which is what "the playground does not work in fullscreen" turned
 * out to be. `next.config.ts` now sends the header on `/_next/static`.
 */

const RUN_TIMEOUT = 180_000;

test.describe("embedding", () => {
  test("static assets are served with a permissive CORS header", async ({
    page,
    request,
    baseURL,
  }) => {
    await page.goto("/playground");
    // Take a real chunk URL off the page rather than guessing a hashed filename.
    const chunk = await page.evaluate(() => {
      const script = [...document.querySelectorAll("script[src]")]
        .map((element) => element.getAttribute("src"))
        .find((src) => src?.includes("/_next/static/chunks/"));
      return script ?? null;
    });
    expect(chunk).toBeTruthy();

    const response = await request.get(new URL(chunk!, baseURL).toString());
    expect(response.status()).toBe(200);
    expect(response.headers()["access-control-allow-origin"]).toBe("*");
  });

  test("the playground hydrates and runs inside a sandboxed frame", async ({
    page,
    baseURL,
  }) => {
    await page.goto("/");
    // Only asset requests are checked. Next also prefetches route payloads with
    // a `?_rsc=` query, and those are refused from an opaque origin on purpose:
    // a permissive header there would either leak a signed-out page into a
    // signed-in session or require reflecting `null` back with credentials,
    // which is worse than losing prefetch. Next falls back to an ordinary
    // navigation, which carries cookies correctly, so the app still works.
    const failures: string[] = [];
    page.on("console", (message) => {
      const text = message.text();
      if (
        message.type() === "error" &&
        /CORS/i.test(text) &&
        text.includes("/_next/static/")
      ) {
        failures.push(text);
      }
    });

    await page.setContent(
      `<!doctype html><html><body style="margin:0">
         <iframe
           id="frame"
           src="${new URL("/playground", baseURL).toString()}"
           sandbox="allow-scripts allow-forms allow-popups"
           style="width:100%;height:100vh;border:0"></iframe>
       </body></html>`,
    );

    const frame = page.frameLocator("#frame");
    // CodeMirror only exists if the client bundle loaded and hydrated, so its
    // presence is the assertion that matters here.
    await expect(frame.locator(".CodeMirror")).toBeVisible({ timeout: 30_000 });

    await frame.getByTestId("button-run").click();
    await expect(frame.getByTestId("text-output")).toContainText("LINUS", {
      timeout: RUN_TIMEOUT,
    });

    expect(failures.join("\n")).toBe("");
  });

  test("links still navigate inside a sandboxed frame", async ({
    page,
    baseURL,
  }) => {
    await page.goto("/");
    await page.setContent(
      `<!doctype html><html><body style="margin:0">
         <iframe
           id="frame"
           src="${new URL("/course/python-from-scratch-v1", baseURL).toString()}"
           sandbox="allow-scripts allow-forms allow-popups"
           style="width:100%;height:100vh;border:0"></iframe>
       </body></html>`,
    );

    const frame = page.frameLocator("#frame");
    await expect(
      frame.getByRole("heading", { name: /Python from scratch/i, level: 1 }),
    ).toBeVisible({ timeout: 30_000 });

    // Route prefetching is blocked from an opaque origin, so this exercises the
    // full-navigation fallback rather than the client router.
    await frame.getByRole("link", { name: /Your First Python Program/i }).first().click();
    await expect(
      frame.getByRole("heading", { name: /Your First Python Program/i }).first(),
    ).toBeVisible({ timeout: 30_000 });
  });

  test("fullscreen fills the frame rather than collapsing", async ({
    page,
    baseURL,
  }) => {
    // The 60-second default cannot hold the CDN wait below.
    test.setTimeout(150_000);
    await page.goto("/");
    await page.setContent(
      `<!doctype html><html><body style="margin:0">
         <iframe
           id="frame"
           src="${new URL("/playground", baseURL).toString()}"
           sandbox="allow-scripts allow-forms allow-popups"
           style="width:100%;height:100vh;border:0"></iframe>
       </body></html>`,
    );

    const frame = page.frameLocator("#frame");
    // CodeMirror is fetched from jsdelivr after hydration, so this wait is a
    // network wait as much as a render wait. A 30-second budget went red on a
    // slow fetch often enough to be noise; the test itself is about geometry
    // once the editor exists, not about how fast the CDN answers.
    await expect(frame.locator(".CodeMirror")).toBeVisible({ timeout: 90_000 });
    await frame.getByTestId("button-fullscreen").click();
    await expect(frame.getByTestId("button-fullscreen")).toContainText("Exit");

    // A sandboxed frame without `allow-fullscreen` cannot enter native
    // fullscreen, so this is exactly the case the old code got wrong.
    const box = await frame.getByTestId("playground-workspace").boundingBox();
    const editor = await frame.getByTestId("pane-editor").boundingBox();
    const viewport = page.viewportSize()!;
    expect(box!.height).toBeGreaterThan(viewport.height * 0.9);
    expect(editor!.height).toBeGreaterThan(viewport.height * 0.3);
  });
});
