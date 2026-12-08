import { expect, test } from "@playwright/test";

test("feedback is keyboard reachable, labelled and returns focus on Escape", async ({ page }) => {
  await page.goto("/privacy");
  const trigger = page.getByRole("button", { name: "Send feedback", exact: true });
  await trigger.focus();
  await page.keyboard.press("Enter");
  const message = page.getByRole("textbox", { name: "Your feedback" });
  await expect(message).toBeFocused();
  await expect(message).toHaveAttribute("aria-describedby", "feedback-privacy");
  await expect(page.getByRole("region", { name: "Send feedback" })).toBeVisible();
  await message.fill("A draft should survive closing the panel.");
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await expect(page.getByRole("region", { name: "Send feedback" })).toHaveCount(0);
  await page.keyboard.press("Enter");
  await expect(message).toHaveValue("A draft should survive closing the panel.");
});

