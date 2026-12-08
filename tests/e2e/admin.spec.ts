import { expect, test, type Page } from "@playwright/test";
import { MODULES } from "../../src/content";
import {
  ADMIN,
  GOOD_PASSWORD,
  signIn,
  signInAsAdmin,
  signOut,
  signUp,
  uniqueName,
  uniqueUsername,
} from "./helpers";

/**
 * The admin console: who may open it, what the learner table shows, and the
 * account controls (ban, sign out everywhere, edit username, delete).
 *
 * Only the configured ADMIN_EMAIL account may hold the admin role, so
 * every test here signs in as the seeded admin and operates on throwaway
 * learners it creates itself. There is no multi-admin switch on this branch.
 */

/** The row id encodes the user id, which the action test ids need. */
async function rowIdFor(page: Page, text: string): Promise<string> {
  const row = page
    // Only visible rows: a streamed page can leave React's hidden copy of the table
    // (<div hidden id="S:n">) in the DOM, which learners never see.
    .locator('[data-testid^="row-admin-user-"]:visible')
    .filter({ hasText: text });
  await expect(row).toHaveCount(1);
  const testId = await row.getAttribute("data-testid");
  return (testId ?? "").replace("row-admin-user-", "");
}

/** Creates a learner and returns to the console as the admin. */
async function makeLearner(
  page: Page,
  prefix: string,
): Promise<{ username: string; name: string }> {
  const username = uniqueUsername(prefix);
  const name = uniqueName();
  await signUp(page, username, GOOD_PASSWORD, name);
  await signOut(page);
  await signInAsAdmin(page);
  await page.goto("/admin/learners");
  return { username, name };
}

test("the console is closed to visitors and to learners", async ({ page }) => {
  // A guest is turned away at the edge, before any admin data is rendered.
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/signin\?next=%2Fadmin/);

  // A signed-in learner gets a plain refusal rather than a redirect, so they are
  // not bounced around a sign-in form they have already satisfied.
  await signUp(page, uniqueUsername("nosy"), GOOD_PASSWORD);
  await page.goto("/admin");
  await expect(
    page.getByRole("heading", { name: /You need an admin account/i }),
  ).toBeVisible();
  await expect(page.locator('[data-testid^="row-admin-user-"]:visible')).toHaveCount(0);

  // The same refusal has to hold on sub-pages, which carry the same
  // data by another route.
  await page.goto("/admin/files");
  await expect(
    page.getByRole("heading", { name: /You need an admin account/i }),
  ).toBeVisible();
  await page.goto("/admin/learners");
  await expect(
    page.getByRole("heading", { name: /You need an admin account/i }),
  ).toBeVisible();
  await page.goto("/admin/activity");
  await expect(
    page.getByRole("heading", { name: /You need an admin account/i }),
  ).toBeVisible();
  await page.goto("/admin/users/1");
  await expect(
    page.getByRole("heading", { name: /You need an admin account/i }),
  ).toBeVisible();
});

test("the console lists learners with their progress columns", async ({
  page,
}) => {
  const { name } = await makeLearner(page, "listed");

  // Overview dashboard checks
  await page.goto("/admin");
  await expect(
    page.getByRole("heading", { name: "Admin console" }),
  ).toBeVisible();
  await expect(page.getByTestId("chart-storage-quota")).toBeVisible();
  // Signups come from the hourly published day snapshot, which a fresh test
  // database has not built yet, so the card may show its empty state.
  await expect(page.getByRole("heading", { name: "New signups" })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Learning activity" }),
  ).toBeVisible();

  // Navigate to dedicated learners tab
  await page.goto("/admin/learners");
  const row = page
    .locator('[data-testid^="row-admin-user-"]:visible')
    .filter({ hasText: name });
  await expect(row).toHaveCount(1);
  // A brand new learner: learner role, active, and nothing earned yet.
  await expect(row.locator("td").nth(1)).toHaveText("learner");
  await expect(row).toContainText("Active");
  await expect(row.getByRole("button", { name: /promote|make admin/i })).toHaveCount(0);

  // The table identifies people by display name, handle and, when there is a
  // real one, email, all in the name column.
  // The console also draws quiz and lesson breakdown tables once there is data
  // for them, so the header row has to be read off the learners table rather
  // than off whichever table comes first.
  const headers = page
    .locator("table")
    .filter({ has: page.locator('[data-testid^="row-admin-user-"]:visible') })
    .locator("thead th");
  await expect(headers).toHaveText([
    "Name",
    "Role",
    "Status",
    "XP",
    "Lessons",
    "Accuracy",
    "Leaderboard",
    "Last seen",
    "Actions",
  ]);
});

test("the learner search narrows the table and says when nothing matches", async ({
  page,
}) => {
  const { name } = await makeLearner(page, "findme");

  await page.getByTestId("input-user-search").fill(name);
  // The current directory filters its loaded page immediately in the browser.
  await expect(page.locator('[data-testid^="row-admin-user-"]:visible')).toHaveCount(1);
  await expect(
    page.locator('[data-testid^="row-admin-user-"]:visible').first(),
  ).toContainText(name);

  await page.getByTestId("input-user-search").fill("zzz-nobody-zzz");
  await expect(page.getByText(/No learners match your current search/i)).toBeVisible();
});

test("banning a learner locks them out, and unbanning lets them back in", async ({
  page,
}) => {
  const { username, name } = await makeLearner(page, "banned");
  const id = await rowIdFor(page, name);

  await page.getByTestId(`button-active-${id}`).filter({ visible: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Ban Account", exact: true }).click();
  await expect(page.getByTestId(`row-admin-user-${id}`).filter({ visible: true })).toContainText(
    "Banned",
  );

  await signOut(page);
  await page.goto("/signin");
  await page.getByTestId("input-identity").fill(username);
  await page.getByTestId("input-password").fill(GOOD_PASSWORD);
  await page.getByTestId("button-submit-auth").click();
  await expect(page.getByTestId("text-auth-error")).toContainText(
    /banned/i,
  );

  // A banned account must also drop out of the recovery flow, or a ban could be
  // walked around by resetting the password.
  await page.goto("/forgot");
  await page.getByTestId("input-recovery-identity").fill(username);
  await page.getByTestId("button-start-recovery").click();
  await expect(page.getByTestId("text-recovery-unknown")).toBeVisible();

  await signInAsAdmin(page);
  await page.goto("/admin/learners");
  await page.getByTestId(`button-active-${id}`).filter({ visible: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Unban Account", exact: true }).click();
  await expect(page.getByTestId(`row-admin-user-${id}`).filter({ visible: true })).toContainText(
    "Active",
  );

  await signOut(page);
  await signIn(page, username, GOOD_PASSWORD);
});

test("signing a learner out of every device is confirmed first", async ({
  page,
}) => {
  const { username, name } = await makeLearner(page, "revoked");
  const id = await rowIdFor(page, name);
  const row = page.getByTestId(`row-admin-user-${id}`).filter({ visible: true });

  // Dismissing the confirmation modal must leave the sessions alone.
  await page.getByTestId(`button-revoke-${id}`).filter({ visible: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await expect(row).not.toContainText("Saved");

  // Confirming signs the learner out.
  await page.getByTestId(`button-revoke-${id}`).filter({ visible: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Sign out" }).click();
  await expect(row).toContainText("Saved");

  // The account itself is untouched, only its sessions.
  await signOut(page);
  await signIn(page, username, GOOD_PASSWORD);
});

test("deleting a learner removes the account for good", async ({ page }) => {
  const { username, name } = await makeLearner(page, "deleted");
  const id = await rowIdFor(page, name);

  // Dismissing the confirmation modal leaves the account untouched.
  await page.getByTestId(`button-delete-${id}`).filter({ visible: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await expect(page.getByTestId(`row-admin-user-${id}`).filter({ visible: true })).toBeVisible();

  // Confirming permanently removes the account only once the username matches.
  await page.getByTestId(`button-delete-${id}`).filter({ visible: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  const deleteButton = page.getByRole("dialog").getByRole("button", { name: "Delete Account" });
  await expect(deleteButton).toBeDisabled();
  await page.getByTestId(`input-confirm-delete-${id}`).fill(username);
  await expect(deleteButton).toBeEnabled();
  await deleteButton.click();
  await expect(page.getByTestId(`row-admin-user-${id}`).filter({ visible: true })).toHaveCount(0);

  await signOut(page);
  await page.goto("/signin");
  await page.getByTestId("input-identity").fill(username);
  await page.getByTestId("input-password").fill(GOOD_PASSWORD);
  await page.getByTestId("button-submit-auth").click();
  await expect(page.getByTestId("text-auth-error")).toContainText(
    /do not match/i,
  );
});

test("an admin cannot ban, delete or lock out their own account", async ({
  page,
}) => {
  await signInAsAdmin(page);
  await page.goto("/admin/learners");
  const id = await rowIdFor(page, ADMIN.email);
  const row = page.getByTestId(`row-admin-user-${id}`).filter({ visible: true });

  // With one admin seeded, these guards prevent lockout.
  await page.getByTestId(`button-active-${id}`).filter({ visible: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: /Ban Account/i }).click();
  await expect(row).toContainText(/cannot disable your own account/i);

  await page.getByTestId(`button-revoke-${id}`).filter({ visible: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Sign out" }).click();
  await expect(row).toContainText(
    /cannot sign out every session for your own account/i,
  );

  await page.getByTestId(`button-delete-${id}`).filter({ visible: true }).click();
  await page.getByTestId(`input-confirm-delete-${id}`).fill(ADMIN.username);
  await page.getByRole("dialog").getByRole("button", { name: "Delete Account" }).click();
  await expect(row).toContainText(/cannot delete your own account/i);

  // Still an admin, still active, still signed in.
  await page.reload();
  await expect(row).toContainText("admin");
  await expect(row).toContainText("Active");
});

test("a learner detail page gathers everything known about one account", async ({
  page,
}) => {
  const { username, name } = await makeLearner(page, "detail");
  const id = await rowIdFor(page, name);

  await page.getByTestId(`link-admin-user-${id}`).filter({ visible: true }).click();
  await expect(page).toHaveURL(new RegExp(`/admin/users/${id}$`));

  // The detail page is the one place the username is shown, next to the email.
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
  await expect(page.getByText(`@${username}`, { exact: true })).toBeVisible();
  await expect(page.getByTestId("admin-user-identity")).toBeVisible();
  await expect(page.getByTestId("admin-heatmap")).toBeVisible();
  await expect(page.getByTestId("admin-user-files")).toBeVisible();
  // Module progress is listed per module, so a learner with no progress still
  // shows the whole course rather than an empty card.
  await expect(page.locator('[data-testid^="admin-module-"]')).toHaveCount(MODULES.length);

  // The same four controls appear here, without the redundant View link.
  const sessions = page.getByTestId("admin-user-sessions");
  await expect(sessions).toContainText(/Sessions and access/i);
  await expect(sessions.getByTestId(`button-delete-${id}`)).toBeVisible();
  await expect(sessions.getByTestId(`link-user-${id}`)).toHaveCount(0);

  await page.getByTestId("link-admin").click();
  await expect(page).toHaveURL(/\/admin$/);
});

test("the stored-files page is reachable from the console", async ({
  page,
  isMobile,
}) => {
  await signInAsAdmin(page);
  await page.goto("/admin");
  // The files link lives in the sidebar: the mobile drawer has to be opened
  // first, and the desktop nav is hidden below `lg`.
  if (isMobile) {
    await page.getByRole("button", { name: "Open admin sidebar menu" }).click();
  }
  await page.locator('[data-testid="link-admin-files"]:visible').click();

  await expect(
    page.getByRole("heading", { name: "Stored files" }),
  ).toBeVisible();
  await page.getByTestId("link-admin").click();
  await expect(page).toHaveURL(/\/admin$/);
});
