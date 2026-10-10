import { expect, test } from "@playwright/test";
import { GOOD_PASSWORD, signIn, signOut, signUp, uniqueUsername } from "./helpers";

/**
 * Identity and credentials on /account: the display name, the password rule
 * checklist, the show/hide toggles and the change-password form.
 *
 * The username is not editable anywhere in this branch, so the only identity
 * field with a save button is the display name. That is asserted rather than
 * assumed, because a rename control appearing here would be a policy change.
 */

const NEW_PASSWORD = "Zz9!qwertySecure";

test("the username is shown but locked, and only the display name can be saved", async ({
  page,
}) => {
  const username = uniqueUsername("locked");
  await signUp(page, username, GOOD_PASSWORD, "Locked Learner");

  const idField = page.getByTestId("text-profile-username");
  await expect(idField).toContainText(`@${username}`);
  // A permanent handle needs the hint that says so, otherwise the box
  // just looks broken.
  await expect(page.getByText(/Usernames are permanent/i)).toBeVisible();

  await expect(page.getByTestId("input-first-name")).toHaveValue("Locked");
  await expect(page.getByTestId("input-last-name")).toHaveValue("Learner");
  await expect(page.getByTestId("button-save-profile")).toBeEnabled();
});

test("a new display name is saved and used everywhere the learner is named", async ({
  page,
}) => {
  await signUp(page, uniqueUsername("rename"), GOOD_PASSWORD, "Sofia Lopez");

  await page.getByTestId("input-first-name").fill("Nadia");
  await page.getByTestId("input-last-name").fill("Rahman");
  await page.getByTestId("button-save-profile").click();
  await expect(page.getByTestId("text-profile-status")).toContainText(
    /Profile updated/i,
  );
  await expect(page.getByTestId("text-account-name")).toContainText(
    "Nadia Rahman",
  );

  // The dashboard greeting reads from the same field, so a stale cache there is
  // the most likely way a rename looks like it did not work.
  await page.goto("/dashboard");
  await expect(
    page.getByRole("heading", { name: /Welcome back, Nadia Rahman/i }),
  ).toBeVisible();
});

test("a display name that is only padding is refused", async ({ page }) => {
  await signUp(page, uniqueUsername("padded"), GOOD_PASSWORD);

  // Each part is five characters as far as the inputs' minlength is concerned,
  // but only "A B" once the server trims it. The check has to happen after
  // trimming.
  await page.getByTestId("input-first-name").fill("  a  ");
  await page.getByTestId("input-last-name").fill("  b  ");
  await page.getByTestId("button-save-profile").click();
  await expect(page.getByTestId("text-profile-status")).toContainText(
    /Names are 4–30 characters/i,
  );
});

test("a display name may contain punctuation", async ({ page }) => {
  await signUp(page, uniqueUsername("punct"), GOOD_PASSWORD);

  // There is no character-class rule on display names, only a length rule.
  // Names with apostrophes, hyphens and other marks are ordinary, so a
  // letters-only filter here would be a bug rather than a safeguard.
  await page.getByTestId("input-first-name").fill("Nadia");
  await page.getByTestId("input-last-name").fill("O'Brien-Rahman");
  await page.getByTestId("button-save-profile").click();
  await expect(page.getByTestId("text-profile-status")).toContainText(
    /Profile updated/i,
  );
  await expect(page.getByTestId("text-account-name")).toContainText(
    "Nadia O'Brien-Rahman",
  );
});

test("the password checklist stays quiet until typing starts, then tracks each rule", async ({
  page,
}) => {
  await page.goto("/signup");
  const rules = page.getByTestId("password-rules");
  // An empty form should not open with five red crosses.
  await expect(rules).toHaveCount(0);

  const passwordBox = page.getByTestId("input-password");
  // Met rules are green and unmet ones red; the colour class is the only signal
  // the component exposes, so that is what is asserted.
  const met = rules.locator("li.text-success-text");

  await passwordBox.fill("abc");
  await expect(rules).toBeVisible();
  // Lowercase only, and too short.
  await expect(met).toHaveCount(1);

  await passwordBox.fill("abcdefghijkl");
  await expect(met).toHaveCount(2);

  await passwordBox.fill("Abcdefghijkl");
  await expect(met).toHaveCount(3);

  await passwordBox.fill("Abcdefghijk1");
  await expect(met).toHaveCount(4);

  await passwordBox.fill(GOOD_PASSWORD);
  await expect(met).toHaveCount(5);

  // Every form follows the 8–64-character server contract.
  await expect(passwordBox).toHaveAttribute("minlength", "8");
  await expect(passwordBox).toHaveAttribute("maxlength", "64");
  const maximum = `Aa1!${"x".repeat(60)}`;
  await passwordBox.fill(maximum + "z");
  await expect(passwordBox).toHaveValue(maximum);
  await expect(met).toHaveCount(5);
});

test("each password box can be unmasked and masked again", async ({ page }) => {
  await page.goto("/signup");

  for (const testId of ["input-password", "input-confirm"]) {
    const field = page.getByTestId(testId);
    const toggle = page.getByTestId(`${testId}-toggle`);
    await field.fill(GOOD_PASSWORD);

    await expect(field).toHaveAttribute("type", "password");
    await expect(toggle).toHaveAttribute("aria-pressed", "false");

    await toggle.click();
    await expect(field).toHaveAttribute("type", "text");
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await expect(toggle).toHaveAttribute("aria-label", /Hide password/i);
    // Unmasking must not clear or alter what was typed.
    await expect(field).toHaveValue(GOOD_PASSWORD);

    await toggle.click();
    await expect(field).toHaveAttribute("type", "password");
  }

  // The eye is inside the form, so it must not submit it.
  await expect(page).toHaveURL(/\/signup/);
});

test("changing a password needs the current one to be right", async ({
  page,
}) => {
  await signUp(page, uniqueUsername("wrongcur"), GOOD_PASSWORD);

  await page.getByTestId("input-current-password").fill("Nope#2026a");
  await page.getByTestId("input-new-password").fill(NEW_PASSWORD);
  await page.getByTestId("input-confirm-new-password").fill(NEW_PASSWORD);
  await page.getByTestId("button-change-password").click();

  await expect(page.getByTestId("text-change-password-error")).toContainText(
    /current password is not correct/i,
  );
  await expect(page.getByTestId("text-change-password-ok")).toHaveCount(0);
});

test("the change-password button is blocked while the confirmation disagrees", async ({
  page,
}) => {
  await signUp(page, uniqueUsername("blocked"), GOOD_PASSWORD);

  await page.getByTestId("input-current-password").fill(GOOD_PASSWORD);
  await page.getByTestId("input-new-password").fill(NEW_PASSWORD);
  await page.getByTestId("input-confirm-new-password").fill("Aa1!different");

  // Asserted rather than clicked: a disabled button swallows the click and the
  // test would sit there until the timeout.
  await expect(page.getByTestId("text-confirm-status")).toContainText(
    /do not match/i,
  );
  await expect(page.getByTestId("button-change-password")).toBeDisabled();

  await page.getByTestId("input-confirm-new-password").fill(NEW_PASSWORD);
  await expect(page.getByTestId("text-confirm-status")).toContainText(
    /Passwords match/i,
  );
  await expect(page.getByTestId("button-change-password")).toBeEnabled();
});

test("the change-password form carries its own copy of the checklist", async ({
  page,
}) => {
  await signUp(page, uniqueUsername("ownrules"), GOOD_PASSWORD);

  const rules = page.getByTestId("change-password-rules");
  await expect(rules).toHaveCount(0);
  await page.getByTestId("input-new-password").fill("abc");
  await expect(rules).toBeVisible();
  await expect(rules.locator("li.text-success-text")).toHaveCount(1);
  // The signup checklist must not leak onto this page and confuse the counts.
  await expect(page.getByTestId("password-rules")).toHaveCount(0);
});

test("a changed password replaces the old one", async ({ page }) => {
  const username = uniqueUsername("changed");
  await signUp(page, username, GOOD_PASSWORD);

  await page.getByTestId("input-current-password").fill(GOOD_PASSWORD);
  await page.getByTestId("input-new-password").fill(NEW_PASSWORD);
  await page.getByTestId("input-confirm-new-password").fill(NEW_PASSWORD);
  await page.getByTestId("button-change-password").click();
  await expect(page.getByTestId("text-change-password-ok")).toBeVisible();

  // A password change signs every other device out but must keep this one in,
  // so the page still works straight afterwards.
  await page.goto("/account");
  await expect(page.getByTestId("text-account-username")).toContainText(
    `@${username}`,
  );

  await signOut(page);
  await page.goto("/signin");
  await page.getByTestId("input-identity").fill(username);
  await page.getByTestId("input-password").fill(GOOD_PASSWORD);
  await page.getByTestId("button-submit-auth").click();
  await expect(page.getByTestId("text-auth-error")).toBeVisible();

  await signIn(page, username, NEW_PASSWORD);
});
