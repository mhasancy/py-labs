import { expect, test } from "@playwright/test";
import { LESSONS } from "../../src/content";
import { PHONE_RECOVERY_ENABLED } from "../../src/lib/recovery-channels";
import {
  fillFullName,
  GOOD_PASSWORD,
  pagesOf,
  requestRecoveryCode,
  savePhone,
  signIn,
  signInAsAdmin,
  signOut,
  signUp,
  uniquePhone,
  uniqueUsername,
} from "./helpers";

/**
 * The account lifecycle: create an ID, be told it cannot be recovered, save a
 * recovery number, then forget the password and get back in with a code.
 *
 * This branch has no on-screen echo of one-time codes, so the code is read out
 * from the explicit loopback test gateway (see `readSmsCode` in helpers). That is
 * a test-only path; production SMS requires an HTTPS gateway.
 *
 * Each test creates its own username and its own number, so nothing here
 * depends on another test's state even though the specs share one database.
 */

// A second password that also satisfies the 8–64 character policy with all four
// character classes, for the "the old one stops working" assertions.
const NEW_PASSWORD = "Zz9!qwertySecure";

// SMS recovery is paused behind a code flag; these run again when it is switched on.
const phoneTest = PHONE_RECOVERY_ENABLED ? test : test.skip;

test("a new ID needs only a username, a name and a password", async ({
  page,
}) => {
  const username = uniqueUsername("fresh");
  await signUp(page, username, GOOD_PASSWORD, "Olivia Brown");

  // Signup lands on the dashboard, where the first lesson is the next step and
  // the missing way back in is one line.
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByRole("main").getByTestId("text-no-recovery")).toContainText(
    /No recovery method configured/i,
  );
  await page.goto("/account");
  await expect(page.getByTestId("text-account-username")).toContainText(
    `@${username}`,
  );
  await expect(page.getByTestId("text-account-name")).toContainText(
    "Olivia Brown",
  );
  // Username-only accounts carry an internal placeholder address, which must
  // never be shown as if it were the learner's own email.
  await expect(page.getByTestId("text-account-email")).not.toContainText(
    /pylabs\.local|accounts\.invalid/,
  );
  const accountTrigger = page.getByRole("button", { name: "Account menu for O Olivia Brown" });
  await expect(accountTrigger).toBeVisible();

  // Dashboard and profile live in the account dropdown at every viewport.
  await accountTrigger.click();
  const accountMenu = page.getByRole("menu");
  await expect(accountMenu.getByRole("menuitem", { name: "Dashboard", exact: true })).toBeVisible();
  for (const name of ["XP and level", "Certificates", "Account", "Files"]) {
    await expect(accountMenu.getByRole("menuitem", { name, exact: true })).toBeVisible();
  }
  await accountMenu.getByRole("menuitem", { name: "Dashboard", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);

  // The desktop top level collapses into the mobile menu below lg; signed in,
  // the menu also carries the profile pages.
  if ((page.viewportSize()?.width ?? 0) >= 1024) {
    for (const testId of ["link-courses", "link-lab", "link-quizzes", "link-playground"]) {
      await expect(page.getByTestId(testId)).toBeVisible();
    }
    // The dashboard also sits in the header itself, not only in the profile menu.
    await expect(page.getByTestId("link-header-dashboard")).toHaveAttribute("href", "/dashboard");
  } else {
    await page.getByTestId("button-menu").click();
    const menu = page.getByTestId("menu-panel");
    for (const name of ["Courses", "Labs", "Quizzes", "Files"]) {
      await expect(menu.getByRole("link", { name, exact: true })).toBeVisible();
    }
  }

  await page.goto("/");
  const upNext = page.getByTestId("button-up-next");
  // A learner with no progress is pointed at the first lesson of the course.
  await expect(upNext).toContainText(LESSONS[0].title);
  await expect(upNext).toHaveAttribute("href", pagesOf(LESSONS[0].id).read);
});

test("a username cannot be claimed twice, in any case", async ({ page }) => {
  const username = uniqueUsername("dupe");
  await signUp(page, username, GOOD_PASSWORD);
  await signOut(page);

  await page.goto("/signup");
  // Typed in a different case. Usernames are folded to lowercase, so this is
  // the same name.
  await page.getByTestId("input-username").fill(username.toUpperCase());
  await fillFullName(page, "Liam Carter");
  await page.getByTestId("input-password").fill(GOOD_PASSWORD);
  await page.getByTestId("input-confirm").fill(GOOD_PASSWORD);
  await page.getByTestId("button-submit-auth").click();

  await expect(page.getByTestId("text-auth-error")).toContainText(/taken/i);
});

test("a mismatched confirmation is called out live and refused on submit", async ({
  page,
}) => {
  const username = uniqueUsername("mismatch");
  await page.goto("/signup");
  await page.getByTestId("input-username").fill(username);
  await fillFullName(page, "Mismatch Learner");
  await page.getByTestId("input-password").fill(GOOD_PASSWORD);
  await page.getByTestId("input-confirm").fill(NEW_PASSWORD);

  // The live hint appears as soon as the confirmation box has anything in it.
  // It does not disable the submit button, so the server refusal below is the
  // assertion that actually matters.
  await expect(page.getByTestId("text-confirm-status")).toContainText(
    /do not match/i,
  );
  await page.getByTestId("button-submit-auth").click();
  await expect(page.getByTestId("text-auth-error")).toContainText(
    /Passwords do not match/i,
  );

  // Correcting the confirmation clears the hint and lets the existing values through.
  await page.getByTestId("input-username").fill(username);
  await fillFullName(page, "Mismatch Learner");
  await page.getByTestId("input-confirm").fill(GOOD_PASSWORD);
  await expect(page.getByTestId("text-confirm-status")).toContainText(
    /Passwords match/i,
  );
  await page.getByTestId("button-submit-auth").click();
  await expect(page.getByTestId("text-no-recovery")).toBeVisible();
});

test("a refused sign-up keeps every field, and the retry goes through", async ({
  page,
}) => {
  // React resets a form once its action returns, which used to empty the
  // uncontrolled username and name inputs on a refusal. Being told to pick
  // another username and finding that box blank is bad enough on its own, but
  // the input is also `required`, so the next click was swallowed by HTML
  // validation with nothing shown and the page looked hung. All four fields are
  // controlled now, so a refusal leaves something to edit.
  const taken = uniqueUsername("held");
  await signUp(page, taken, GOOD_PASSWORD);
  await signOut(page);

  await page.goto("/signup");
  await page.getByTestId("input-username").fill(taken);
  await fillFullName(page, "Held Name");
  await page.getByTestId("input-password").fill(GOOD_PASSWORD);
  await page.getByTestId("input-confirm").fill(GOOD_PASSWORD);
  await page.getByTestId("button-submit-auth").click();
  await expect(page.getByTestId("text-auth-error")).toContainText(/taken/i);

  await expect(page.getByTestId("input-username")).toHaveValue(taken);
  await expect(page.getByTestId("input-name")).toHaveValue("Held");
  await expect(page.getByTestId("input-name-last")).toHaveValue("Name");
  await expect(page.getByTestId("input-password")).toHaveValue(GOOD_PASSWORD);
  await expect(page.getByTestId("input-confirm")).toHaveValue(GOOD_PASSWORD);

  // The whole point of keeping the values: correct the one field that was wrong
  // and submit again, without retyping the rest.
  const free = uniqueUsername("freed");
  await page.getByTestId("input-username").fill(free);
  await page.getByTestId("button-submit-auth").click();
  // A new ID lands on the dashboard, which carries the recovery-method notice.
  await page.waitForURL(/\/dashboard/);
  await expect(page.getByTestId("text-no-recovery")).toBeVisible();
});

test("sign-up returns to the page that asked for an ID", async ({ page }) => {
  // The form has always carried a hidden `next` field, matching sign-in, but the
  // action ignored it and dropped every new ID on Account with no way back to
  // whatever they had been trying to open.
  await page.goto("/signup?next=%2Ffiles");

  await page.getByTestId("input-username").fill(uniqueUsername("sentback"));
  await fillFullName(page, "Noah Patel");
  await page.getByTestId("input-password").fill(GOOD_PASSWORD);
  await page.getByTestId("input-confirm").fill(GOOD_PASSWORD);
  await page.getByTestId("button-submit-auth").click();

  await page.waitForURL(/\/files/);
});

test("a password that breaks the policy is refused by the server too", async ({
  page,
}) => {
  await page.goto("/signup");
  await page.getByTestId("input-username").fill(uniqueUsername("weakpass"));
  await fillFullName(page, "Emma Wilson");
  // Long enough to clear the input's own minlength, so the request really does
  // reach the schema, but with no uppercase letter, digit or symbol.
  await page.getByTestId("input-password").fill("alllowercase");
  await page.getByTestId("input-confirm").fill("alllowercase");
  await page.getByTestId("button-submit-auth").click();

  const error = page.getByTestId("text-auth-error");
  await expect(error).toContainText(/Password needs/i);
  await expect(error).toContainText(/uppercase/i);
  await expect(error).toContainText(/digit/i);
  await expect(error).toContainText(/symbol/i);
});

test("sign-in gives the same answer for a wrong password and an unknown name", async ({
  page,
}) => {
  const username = uniqueUsername("vague");
  await signUp(page, username, GOOD_PASSWORD);
  await signOut(page);

  await page.goto("/signin");
  await page.getByTestId("input-identity").fill(username);
  await page.getByTestId("input-password").fill("Wrong#2026a");
  await page.getByTestId("button-submit-auth").click();
  const wrongPassword = await page.getByTestId("text-auth-error").textContent();

  await page.goto("/signin");
  await page.getByTestId("input-identity").fill("definitelynotauser");
  await page.getByTestId("input-password").fill("Wrong#2026a");
  await page.getByTestId("button-submit-auth").click();
  const unknownName = await page.getByTestId("text-auth-error").textContent();

  // Identical wording, so a guessing script learns nothing about which half of
  // the pair it got right.
  expect(wrongPassword).toBe(unknownName);
  expect(wrongPassword).toMatch(/do not match/i);
});

test("sign-in honours the page it was sent from", async ({ page }) => {
  const username = uniqueUsername("nexthop");
  await signUp(page, username, GOOD_PASSWORD);
  await signOut(page);

  // The proxy adds ?next= when it bounces a guest, and the form has to send it
  // back or every protected link lands on the dashboard instead.
  // /notes now shows guests a preview, so this uses /account, which the proxy
  // still guards.
  await page.goto("/account");
  await expect(page).toHaveURL(/\/signin\?next=%2Faccount/);
  await page.getByTestId("input-identity").fill(username);
  await page.getByTestId("input-password").fill(GOOD_PASSWORD);
  await page.getByTestId("button-submit-auth").click();
  await expect(page).toHaveURL(/\/account$/);
});

phoneTest("a recovery number can be saved, masked and removed again", async ({
  page,
}) => {
  const username = uniqueUsername("phone");
  const phone = uniquePhone();
  await signUp(page, username, GOOD_PASSWORD);

  await savePhone(page, phone);
  await page.reload();
  // Only the last two digits are ever shown back.
  await expect(page.getByTestId("text-phone-masked")).toContainText(
    phone.slice(-2),
  );
  // The number is a way back in, so the "no recovery method" warning is gone.
  await expect(page.getByTestId("text-no-recovery")).toHaveCount(0);

  await page.getByTestId("button-remove-phone").click();
  await expect(page.getByTestId("text-phone-remove-status")).toContainText(/removed/i);
  await page.reload();
  await expect(page.getByTestId("text-no-recovery")).toBeVisible();
});

phoneTest("a number that is not a number is refused", async ({ page }) => {
  await signUp(page, uniqueUsername("badphone"), GOOD_PASSWORD);
  await page.goto("/account");
  await page.getByTestId("input-phone").fill("not a phone at all");
  await page.getByTestId("button-save-phone").click();
  await expect(page.getByTestId("text-phone-status")).toContainText(
    /does not look like a phone number/i,
  );
});

test("an ID with no recovery route is told so plainly", async ({ page }) => {
  const username = uniqueUsername("stranded");
  await signUp(page, username, GOOD_PASSWORD);
  await signOut(page);

  await page.goto("/forgot");
  await page.getByTestId("input-recovery-identity").fill(username);
  await page.getByTestId("button-start-recovery").click();

  await expect(page.getByTestId("text-recovery-none")).toContainText(
    /no recovery method yet/i,
  );
  // Nothing to type a code into, because no code can be sent.
  await expect(page.getByTestId("input-otp")).toHaveCount(0);
});

test("administrator approval unlocks one code-free reset in the requesting browser", async ({
  page,
  browser,
}) => {
  const username = uniqueUsername("adminrec");
  await signUp(page, username, GOOD_PASSWORD);
  await signOut(page);

  await page.goto("/forgot");
  await page.getByTestId("input-recovery-identity").fill(username);
  await page.getByTestId("button-start-recovery").click();
  await page.getByTestId("button-request-admin-recovery").click();
  await expect(page.getByTestId("text-admin-recovery-request")).toContainText(
    /Request sent/i,
  );

  // Pending is not a reset capability. Refresh the recovery state and make
  // sure no administrator-reset link appears before an administrator acts.
  await page.goto("/forgot");
  await page.getByTestId("input-recovery-identity").fill(username);
  await page.getByTestId("button-start-recovery").click();
  await expect(page.getByTestId("text-admin-recovery-pending")).toBeVisible();
  await expect(page.getByTestId("button-use-admin-reset")).toHaveCount(0);
  const reference = (await page.getByTestId("text-admin-recovery-reference").innerText()).trim();
  expect(reference).toMatch(/^[0-9A-F]{4}-[0-9A-F]{4}$/);

  // The administrator works in another browser, so the learner's anonymous
  // browser-bound recovery cookie remains intact.
  const adminContext = await browser.newContext();
  const adminPage = await adminContext.newPage();
  await signInAsAdmin(adminPage);
  await adminPage.goto("/admin/recovery");
  const requestCard = adminPage
    .locator('[data-testid^="card-recovery-request-"]')
    .filter({ hasText: `@${username}` });
  await expect(requestCard).toHaveCount(1);
  await requestCard.locator('[data-testid^="input-recovery-reference-"]').fill(reference);
  await requestCard.locator('[data-testid^="button-approve-recovery-"]').click();
  const decision = requestCard.locator(
    '[data-testid^="text-recovery-decision-"]',
  );
  await expect(decision).toContainText(/learner can now reset/i);
  await expect(decision).not.toContainText(/PQ-|copy code/i);
  await adminContext.close();

  await page.getByRole("button", { name: "Check approval status" }).click();
  const approved = page.getByRole("listitem").filter({
    hasText: "Administrator-approved reset",
  });
  await expect(approved).toContainText(
    /Administrator has approved your request/i,
  );
  await expect(page.getByTestId("input-admin-reset-code")).toHaveCount(0);

  await page.getByTestId("button-use-admin-reset").click();
  await page.getByTestId("input-new-password").fill(NEW_PASSWORD);
  await page.getByTestId("input-confirm-new-password").fill(NEW_PASSWORD);
  await page.getByTestId("button-confirm-recovery").click();
  await expect(page).toHaveURL(/\/signin\?reset=1/);

  // The consumed approval is gone. A repeat request starts at a one-minute
  // cooldown; the pure/query tests cover the later 2, 4 and 8 minute steps.
  await page.goto("/forgot");
  await page.getByTestId("input-recovery-identity").fill(username);
  await page.getByTestId("button-start-recovery").click();
  await expect(page.getByTestId("button-use-admin-reset")).toHaveCount(0);
  await expect(page.getByTestId("text-admin-recovery-cooldown")).toContainText(
    /request administrator help again in/i,
  );
  await expect(page.getByTestId("text-admin-recovery-cooldown")).toContainText(
    /doubles the next waiting time/i,
  );
  await expect(page.getByTestId("button-request-admin-recovery")).toBeDisabled();

  await signIn(page, username, NEW_PASSWORD);
});

test("forgot-password refuses an ID that does not exist", async ({ page }) => {
  await page.goto("/forgot");
  await page.getByTestId("input-recovery-identity").fill("nobodyhere123");
  await page.getByTestId("button-start-recovery").click();

  await expect(page.getByTestId("text-recovery-unknown")).toContainText(
    /Recovery is unavailable for that ID/i,
  );
});

phoneTest("a wrong code is refused and counted", async ({ page }) => {
  const username = uniqueUsername("badcode");
  const phone = uniquePhone();
  await signUp(page, username, GOOD_PASSWORD);
  await savePhone(page, phone);
  await signOut(page);

  await requestRecoveryCode(page, username, phone);
  // The page shows a sample message so nobody mistakes the illustration for a
  // real code; the sample must never be the code that works.
  await expect(page.getByTestId("sample-sms")).toContainText("123456");

  await page.getByTestId("input-otp").fill("000000");
  await page.getByTestId("input-new-password").fill(NEW_PASSWORD);
  await page.getByTestId("input-confirm-new-password").fill(NEW_PASSWORD);
  await page.getByTestId("button-confirm-recovery").click();
  await expect(page.getByTestId("text-recovery-error")).toContainText(
    /not right/i,
  );

  // A refusal used to empty all three boxes, so one mistyped digit cost the
  // learner their new password twice over, on the page people reach when they
  // are already locked out. The fields are controlled now: only the code needs
  // correcting.
  await expect(page.getByTestId("input-new-password")).toHaveValue(NEW_PASSWORD);
  await expect(
    page.getByTestId("input-confirm-new-password"),
  ).toHaveValue(NEW_PASSWORD);

  // Five wrong entries burn the code, and the message changes to say so rather
  // than letting someone keep guessing forever. Each submit is awaited, because
  // the attempt counter only moves once the server has answered.
  for (let attempt = 0; attempt < 4; attempt += 1) {
    await page.getByTestId("input-otp").fill("000000");
    await Promise.all([
      page.waitForResponse((response) => response.request().method() === "POST"),
      page.getByTestId("button-confirm-recovery").click(),
    ]);
  }
  await expect(page.getByTestId("text-recovery-error")).toContainText(
    /Too many wrong codes|expired/i,
  );

  // The original password still works: a failed recovery must not change it.
  await signIn(page, username, GOOD_PASSWORD);
});

phoneTest("a forgotten password is recovered with a code and the old one stops working", async ({
  page,
}) => {
  const username = uniqueUsername("recover");
  const phone = uniquePhone();
  await signUp(page, username, GOOD_PASSWORD);
  await savePhone(page, phone);
  await signOut(page);

  const code = await requestRecoveryCode(page, username, phone);
  await page.getByTestId("input-otp").fill(code);
  await page.getByTestId("input-new-password").fill(NEW_PASSWORD);
  await page.getByTestId("input-confirm-new-password").fill(NEW_PASSWORD);
  await page.getByTestId("button-confirm-recovery").click();

  await expect(page).toHaveURL(/\/signin\?reset=1/);
  await expect(page.getByTestId("text-reset-done")).toBeVisible();

  // The old password is dead.
  await page.getByTestId("input-identity").fill(username);
  await page.getByTestId("input-password").fill(GOOD_PASSWORD);
  await page.getByTestId("button-submit-auth").click();
  await expect(page.getByTestId("text-auth-error")).toBeVisible();

  // The new one works.
  await signIn(page, username, NEW_PASSWORD);
});

phoneTest("a spent code cannot be used a second time", async ({ page }) => {
  const username = uniqueUsername("oneshot");
  const phone = uniquePhone();
  await signUp(page, username, GOOD_PASSWORD);
  await savePhone(page, phone);
  await signOut(page);

  const code = await requestRecoveryCode(page, username, phone);
  await page.getByTestId("input-otp").fill(code);
  await page.getByTestId("input-new-password").fill(NEW_PASSWORD);
  await page.getByTestId("input-confirm-new-password").fill(NEW_PASSWORD);
  await page.getByTestId("button-confirm-recovery").click();
  await expect(page).toHaveURL(/\/signin\?reset=1/);

  // Select the phone method again and issue one fresh proof. The spent code
  // must remain invalid, while the newly delivered proof is accepted.
  const second = await requestRecoveryCode(page, username, phone);
  await page.getByTestId("input-otp").fill(code);
  await page.getByTestId("input-new-password").fill(GOOD_PASSWORD);
  await page.getByTestId("input-confirm-new-password").fill(GOOD_PASSWORD);
  await page.getByTestId("button-confirm-recovery").click();
  await expect(page.getByTestId("text-recovery-error")).toBeVisible();
  await page.getByTestId("input-otp").fill(second);
  await page.getByTestId("button-confirm-recovery").click();
  await expect(page).toHaveURL(/\/signin\?reset=1/);

});

test("a signed-in learner has no use for the recovery flow", async ({
  page,
}) => {
  await signUp(page, uniqueUsername("nonever"), GOOD_PASSWORD);
  // Their password is changeable from /account without any code, so /forgot
  // sends them there instead of asking them to name their own account.
  await page.goto("/forgot");
  await expect(page).toHaveURL(/\/account/);
});

test("the account page is closed to visitors", async ({ page }) => {
  await page.goto("/account");
  await expect(page).toHaveURL(/\/signin\?next=%2Faccount/);
});
