import { readFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";

export const ADMIN = {
  username: process.env.ADMIN_USERNAME ?? "operator",
  password: process.env.ADMIN_PASSWORD ?? "Admin-8!Qx",
  // The console lists people by name and email, never by username, so the admin
  // spec needs the address to find the admin's own row.
  email: process.env.ADMIN_EMAIL ?? "operator@example.invalid",
  name: process.env.ADMIN_NAME ?? "Test Admin",
};

/**
 * A password that satisfies the policy: 6-12 characters with a lowercase
 * letter, an uppercase letter, a digit and a symbol. Shared so a policy change
 * breaks one constant rather than every spec.
 */
export const GOOD_PASSWORD = "Pq1!abcdef";

/**
 * Signs in with a username and a password.
 *
 * Sign-in takes one "username or email" field, so the input is `input-identity`
 * rather than `input-username`; that one belongs to the signup form.
 */
export async function signIn(
  page: Page,
  username: string,
  password: string,
): Promise<void> {
  await page.goto("/signin");
  await page.getByTestId("input-identity").fill(username);
  await page.getByTestId("input-password").fill(password);
  await page.getByTestId("button-submit-auth").click();
  // The dashboard link is the only signed-in control rendered at every width:
  // the sign-out icon lives in the desktop bar and moves into the menu below the
  // `sm` breakpoint, so asserting on it fails the mobile project.
  await expect(page.getByTestId("link-dashboard")).toBeVisible();
}

/**
 * Creates a fresh account and returns to a signed-in state.
 *
 * Signup lands on Account rather than the dashboard, because a brand new ID has
 * no recovery route and that is the moment to say so. Tests that only want a
 * signed-in learner can pass straight through it.
 */
export async function signUp(
  page: Page,
  username: string,
  password: string,
  name = "Test Learner",
): Promise<void> {
  await page.goto("/signup");
  await page.getByTestId("input-username").fill(username);
  await page.getByTestId("input-name").fill(name);
  await page.getByTestId("input-password").fill(password);
  await page.getByTestId("input-confirm").fill(password);
  await page.getByTestId("button-submit-auth").click();
  await expect(page.getByTestId("text-no-recovery")).toBeVisible();
}

/** A username unique to this run, so parallel or repeated runs cannot collide. */
export function uniqueUsername(prefix = "learner"): string {
  const stamp = Date.now().toString(36).slice(-5);
  const noise = Math.random().toString(36).slice(2, 6);
  const cleaned = prefix.toLowerCase().replace(/[^a-z0-9_]/g, "");
  const head = /^[a-z]/.test(cleaned) ? cleaned.slice(0, 6) : "user";
  // Reserve nine characters for entropy while staying inside the 15-char ID.
  return `${head}${stamp}${noise}`.slice(0, 15);
}

/**
 * A phone number unique to this call.
 *
 * A verified number can only belong to one account — otherwise an incoming code
 * would be ambiguous — so every test that verifies one needs its own. Hard-coded
 * numbers looked fine until the mobile project re-ran the same specs against the
 * same database and collided with the desktop project's numbers.
 */
let phoneCounter = 0;
export function uniquePhone(): string {
  phoneCounter += 1;
  const tail = String(
    (Date.now() % 100_000) * 10 + (phoneCounter % 10),
  ).padStart(9, "0");
  return `+880${tail.slice(-9)}`;
}

/**
 * Signs out by clearing cookies rather than clicking.
 *
 * The sign-out control lives in the desktop bar and moves into the burger menu
 * below the `sm` breakpoint, so a click has to know which project it is in.
 * Dropping the session cookie is width-independent and is not what these tests
 * are checking anyway — sign-out has its own coverage.
 */
export async function signOut(page: Page): Promise<void> {
  await page.context().clearCookies();
  await page.goto("/");
}

/** Builds an in-memory file of a given size, for upload limit tests. */
export function payload(bytes: number, fill = "x"): Buffer {
  return Buffer.alloc(bytes, fill);
}

/**
 * Where the running server's stdout is captured.
 *
 * This branch has no on-screen echo of recovery codes: with no `SMS_API_URL`
 * configured, `src/lib/sms.ts` falls back to a console transport. Reading that
 * log is the only way to drive the one-time-code flow end to end without
 * adding a test hook to application source.
 */
const SERVER_LOG = "/tmp/pq-e2e-server.log";

/**
 * The most recent six-digit code the server sent to `phone`.
 *
 * Matched on the number rather than on "the last code in the file", because the
 * specs share a database and several of them request codes; the number is what
 * makes the match unambiguous. Polled because the action returns to the browser
 * before Node has necessarily flushed the line.
 */
export async function readSmsCode(phone: string): Promise<string> {
  const pattern = new RegExp(
    `\\[sms\\] \\(console transport\\) to=${phone.replace("+", "\\+")} body=PyQuest code: (\\d{6})`,
    "g",
  );
  for (let attempt = 0; attempt < 40; attempt += 1) {
    let log = "";
    try {
      log = readFileSync(SERVER_LOG, "utf8");
    } catch {
      log = "";
    }
    const codes = [...log.matchAll(pattern)].map((match) => match[1]);
    if (codes.length) return codes[codes.length - 1];
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`No SMS code was logged for ${phone}.`);
}

/**
 * Verifies and saves a recovery number on /account for the signed-in learner.
 * The same console SMS transport used by recovery supplies the ownership code.
 */
export async function savePhone(page: Page, phone: string): Promise<void> {
  await page.goto("/account");
  await page.getByTestId("input-phone").fill(phone);
  await page.getByTestId("button-save-phone").click();
  await expect(page.getByTestId("text-phone-status")).toContainText(
    /six-digit code was sent/i,
  );
  const code = await readSmsCode(phone);
  await page.getByTestId("input-phone-otp").fill(code);
  await page.getByTestId("button-verify-phone").click();
  await expect(page.getByTestId("text-phone-verify-status")).toContainText(
    /Verified/i,
  );
}

/**
 * Asks /forgot for a code and returns it.
 *
 * The first step lists every available method; this helper explicitly chooses
 * the verified phone before reading the SMS code.
 */
export async function requestRecoveryCode(
  page: Page,
  identity: string,
  phone: string,
): Promise<string> {
  await page.goto("/forgot");
  await page.getByTestId("input-recovery-identity").fill(identity);
  await page.getByTestId("button-start-recovery").click();
  await page.getByTestId("button-send-recovery-code").click();
  await expect(page.getByTestId("text-masked-phone")).toBeVisible();
  return readSmsCode(phone);
}
