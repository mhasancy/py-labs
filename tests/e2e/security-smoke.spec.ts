import { test, expect } from "@playwright/test";

test("production HTML uses unique CSP nonces with hydration and safe framing", async ({ page, request }) => {
  const first = await request.get("/signin");
  const second = await request.get("/signin");
  expect(first.status()).toBe(200);
  const policy = first.headers()["content-security-policy"];
  expect(policy).toContain("strict-dynamic");
  expect(policy).toContain("frame-ancestors 'self'");
  expect(policy).toMatch(/worker-src https?:\/\/[^ ;]+\/sw\.js;/);
  expect(policy).not.toContain("'unsafe-eval'");
  expect(second.headers()["content-security-policy"]).not.toBe(policy);
  expect(first.headers()["strict-transport-security"]).toBe("max-age=31536000; includeSubDomains");
  expect(await first.text()).toMatch(/<script[^>]+nonce="[A-Za-z0-9+/=]+"/);
  await page.goto("/signin");
  await page.getByTestId("input-identity").fill("missinguser");
  await page.getByTestId("input-password").fill("Wrong-password-72!");
  await page.getByTestId("button-submit-auth").click();
  await expect(page.getByTestId("button-submit-auth")).toBeEnabled();
  await expect(page.getByTestId("input-identity")).toHaveValue("missinguser");
});

test("health is minimal and maintenance requires a separate secret", async ({ request }) => {
  expect((await request.get("/api/health")).status()).toBe(200);
  expect((await request.get("/api/health?ready=1")).status()).toBe(401);
  expect((await request.post("/api/internal/maintenance")).status()).toBe(401);
  expect((await request.get("/api/certificate/verify/00000000-0000-4000-8000-000000000000")).status()).not.toBe(500);
});

test("keyboard navigation exposes skip link and public verification", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
  await page.getByTestId("link-footer-verify").click();
  await expect(page).toHaveURL(/\/certificate\/verify/);
});
