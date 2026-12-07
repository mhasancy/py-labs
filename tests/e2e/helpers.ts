import { readFileSync } from "node:fs";
import { expect, type Cookie, type Page } from "@playwright/test";
import { moduleForLesson } from "../../src/content";
import { lessonPages } from "../../src/lib/course-url";
import { correctLineOrder, correctMatches, isChoiceKind, publicQuestion, type QuizQuestion } from "../../src/lib/quiz-kinds";

/** Read, Lab and Quiz paths of a lesson, built the way the app builds them. */
export function pagesOf(lessonId: string) {
  const courseModule = moduleForLesson(lessonId);
  if (!courseModule) throw new Error(`No module holds lesson ${lessonId}`);
  return lessonPages(courseModule.course, courseModule.id, lessonId);
}

export const ADMIN = {
  username: process.env.ADMIN_USERNAME ?? "operator",
  password: process.env.E2E_ADMIN_PASSWORD ?? "Admin-8!Qx-Secure",
  // The console lists people by name and email, never by username, so the admin
  // spec needs the address to find the admin's own row.
  email: process.env.ADMIN_EMAIL ?? "operator@example.invalid",
  name: process.env.ADMIN_NAME ?? "Test Admin",
};

/**
 * A password that satisfies the policy: 8–64 characters with a lowercase
 * letter, an uppercase letter, a digit and a symbol. Shared so a policy change
 * breaks one constant rather than every spec.
 */
export const GOOD_PASSWORD = "Pq1!abcdefSecure";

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
  // The accessible account-menu trigger is present at desktop and mobile widths.
  await expect(page.getByRole("button", { name: /^Account menu for / })).toBeVisible();
}

/**
 * Signs in as the seeded admin, reusing one session across tests.
 *
 * The login budget allows 10 sign-ins per account per 15 minutes, and a full
 * run needs the admin more often than that. Admin mutations also require a
 * login within the last 15 minutes, so the session is renewed after 14. If the
 * cached session no longer works, this falls back to a real sign-in.
 */
let adminSession: { cookies: Cookie[]; at: number } | null = null;
export async function signInAsAdmin(page: Page): Promise<void> {
  if (adminSession && Date.now() - adminSession.at < 14 * 60_000) {
    await page.context().clearCookies();
    await page.context().addCookies(adminSession.cookies);
    await page.goto("/");
    if (await page.getByRole("button", { name: /^Account menu for / }).isVisible()) return;
  }
  await signIn(page, ADMIN.username, ADMIN.password);
  adminSession = { cookies: await page.context().cookies(), at: Date.now() };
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
  name = "Maria Garcia",
): Promise<void> {
  await page.goto("/signup");
  await page.getByTestId("input-username").fill(username);
  await fillFullName(page, name);
  await page.getByTestId("input-password").fill(password);
  await page.getByTestId("input-confirm").fill(password);
  await page.getByTestId("button-submit-auth").click();
  // Scoped to the main landmark: while the page streams, React can briefly hold
  // a second, hidden copy of a Suspense chunk outside it.
  await expect(page.getByRole("main").getByTestId("text-no-recovery")).toBeVisible();
}

/**
 * Production trusts only Cloudflare's edge-supplied CF-Connecting-IP. Every
 * browser test otherwise shares one address, so the per-IP sign-up budget
 * (10 per hour) would refuse most test accounts. Give each new visitor its
 * own synthetic address from the documentation range 198.18.0.0/15.
 */
export async function assignFreshEdgeAddress(page: Page): Promise<void> {
  const [a, b, c] = crypto.getRandomValues(new Uint8Array(3));
  await page.setExtraHTTPHeaders({ "cf-connecting-ip": `198.${18 + (a & 1)}.${b}.${c}` });
}

/**
 * Sign-up asks for a first and a last name; the form joins them into `name`.
 * Each sign-up form is a new visitor, so this also assigns a fresh edge address.
 */
export async function fillFullName(page: Page, fullName: string): Promise<void> {
  await assignFreshEdgeAddress(page);
  const [first, ...rest] = fullName.trim().split(/\s+/);
  await page.getByTestId("input-name").fill(first);
  await page.getByTestId("input-name-last").fill(rest.join(" ") || "Learner");
}

/** A username unique to this run, so parallel or repeated runs cannot collide. */
export function uniqueUsername(prefix = "learner"): string {
  const stamp = Date.now().toString(36).slice(-5);
  const noise = Math.random().toString(36).slice(2, 6);
  const cleaned = prefix.toLowerCase().replace(/[^a-z0-9_]/g, "");
  const head = /^[a-z]/.test(cleaned) ? cleaned.slice(0, 6) : "user";
  // Keep the generated username within the canonical 15-character maximum.
  return `${head}${stamp}${noise}`.slice(0, 15);
}

/**
 * Explicitly completes a lesson and waits for the saved state that unlocks its quiz.
 */
export async function studyLesson(page: Page): Promise<void> {
  const panel = page.getByTestId("lesson-completion-panel");
  await expect(panel).toContainText("Finished this lesson?");
  const complete = panel.getByTestId("button-complete");
  await expect(complete).toBeEnabled();
  await complete.click();
  await expect(panel).toContainText("Lesson complete");
}

/**
 * A display name unique to this call. The surname is built from four
 * consonant-vowel syllables so names stay readable in screenshots.
 */
const SYLLABLES = ["ba", "de", "ki", "lo", "ma", "ne", "ri", "so", "tu", "va", "ze", "ha"];
export function uniqueName(first = "Amara"): string {
  const picks = crypto.getRandomValues(new Uint8Array(4));
  const last = Array.from(picks, (n) => SYLLABLES[n % SYLLABLES.length]).join("");
  return `${first} ${last[0].toUpperCase()}${last.slice(1)}`;
}

/**
 * A phone number unique to this call.
 *
 * A verified number can only belong to one account, otherwise an incoming code
 * would be ambiguous, so every test that verifies one needs its own. Hard-coded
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
 * are checking anyway, sign-out has its own coverage.
 */
export async function signOut(page: Page): Promise<void> {
  await page.context().clearCookies();
  await page.goto("/");
}

/** Builds an in-memory file of a given size, for upload limit tests. */
export function payload(bytes: number, fill = "x"): Buffer {
  return Buffer.alloc(bytes, fill);
}

/** Read the explicit local test gateway fixture, never application logs. */
export async function readSmsCode(phone: string): Promise<string> {
  for (let attempt = 0; attempt < 40; attempt++) {
    try {
      const messages = readFileSync("test-results/e2e-sms.jsonl", "utf8").trim().split("\n")
        .map(line => JSON.parse(line) as { to: string; body: string });
      const code = messages.filter(message => message.to === phone).at(-1)?.body.match(/\b(\d{6})\b/)?.[1];
      if (code) return code;
    } catch { /* Gateway has not received a message yet. */ }
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  throw new Error("No SMS code was received by the explicit test gateway.");
}

/**
 * Verifies and saves a recovery number on /account for the signed-in learner.
 * The explicit loopback test gateway supplies the ownership code; application logs never do.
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

/**
 * Answers the quiz question on screen, right or wrong, whatever its kind.
 * Every 2.0 lesson bank mixes all nine kinds, so a flow that only clicks
 * `option-N` can no longer answer a whole quiz. A wrong order-lines or
 * match-output answer is left as shown, which grades as incorrect.
 */
export async function answerQuestion(page: Page, question: QuizQuestion, right: boolean): Promise<void> {
  const quiz = page.getByTestId("quiz");
  if (isChoiceKind(question.kind) && "options" in question && typeof question.answer === "number") {
    await quiz.getByTestId(`option-${right ? question.answer : (question.answer + 1) % question.options.length}`).click();
    return;
  }
  switch (question.kind) {
    case "true-false":
      await quiz.getByTestId(`option-${question.answer === right ? 0 : 1}`).click();
      return;
    case "multi-select":
      for (const index of right ? question.answer : question.options.map((_, i) => i)) await quiz.getByTestId(`option-${index}`).click();
      return;
    case "fill-blank":
      await quiz.getByTestId("input-blank").fill(right ? question.answer[0] : "not-the-answer");
      return;
    case "order-lines": {
      if (!right) return;
      const shown = publicQuestion(question);
      if (shown.kind !== "order-lines") return;
      const current = shown.lines.map((line) => line.id);
      for (const [target, id] of correctLineOrder(question).entries()) {
        for (let position = current.indexOf(id); position > target; position -= 1) {
          await quiz.getByRole("button", { name: `Move line ${position + 1} up` }).click();
          [current[position - 1], current[position]] = [current[position], current[position - 1]];
        }
      }
      return;
    }
    case "match-output": {
      if (!right) return;
      const shown = publicQuestion(question);
      if (shown.kind !== "match-output") return;
      for (const [index, match] of correctMatches(question).entries()) {
        const letter = String.fromCharCode(65 + shown.outputs.findIndex((output) => output.id === match.outputId));
        await quiz.getByTestId(`match-${index}`).click();
        await page.getByRole("option", { name: `Output ${letter}`, exact: true }).click();
      }
      return;
    }
  }
}
