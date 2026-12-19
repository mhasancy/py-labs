import { expect, test } from "@playwright/test";

/**
 * What a visitor sees before signing in: the marketing page, the course
 * outline, search, the exams, and the edges, an unknown address, and the
 * routes that hold nothing but a redirect for someone with no session.
 *
 * The header collapses its learning links into a drawer below lg (1024px);
 * the burger test narrows the desktop viewport to reach it.
 */

test("the home page states what the site is and links into the course", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/PyLabs/i);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  // The two things a visitor can do without an account are the two calls to
  // action: start the first lesson, or write Python straight away.
  await expect(
    page.getByRole("link", { name: /Start module 1/i }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Open playground/i }),
  ).toBeVisible();
  await expect(page.getByTestId("button-signup-benefits")).toBeVisible();
});

test("a visitor is offered an account rather than a dashboard", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByTestId("link-signup")).toBeVisible();
  await expect(page.getByTestId("link-dashboard")).toHaveCount(0);
  await expect(page.getByTestId("button-logout")).toHaveCount(0);
});

test("the course picker shows every course open, and what each one builds on", async ({ page }) => {
  await page.goto("/courses");
  await expect(page.getByRole("heading", { name: "Choose a course", level: 1 })).toBeVisible();
  for (const id of ["python-foundations-v1", "practical-python-v1", "python-in-depth-v1"]) {
    await expect(page.getByTestId(`course-card-${id}`)).not.toContainText("Coming soon");
  }
  await expect(page.getByTestId("course-card-practical-python-v1")).toContainText("Builds on Python Foundations.");
  await page.getByTestId("button-open-course-python-foundations-v1").click();
  await expect(page).toHaveURL(/\/courses\/python-foundations$/);
});

test("old Course address lands on Foundations, and the removed course is 404", async ({ page }) => {
  await page.goto("/course");
  await expect(page).toHaveURL(/\/courses\/python-foundations$/);
  await page.goto("/course/python-foundations-v1");
  await expect(page).toHaveURL(/\/courses\/python-foundations$/);
  await page.goto("/module/basics");
  await expect(page).toHaveURL(/\/courses\/python-foundations\/basics$/);
  await page.goto("/docs");
  await expect(page).toHaveURL(/\/guide$/);
  const response = await page.goto("/courses/python-from-scratch");
  expect(response?.status()).toBe(404);
});

test("a merged lesson's old address lands on the lesson that absorbed it", async ({ page }) => {
  await page.goto("/lesson/syntax-comments");
  await expect(page).toHaveURL(/\/courses\/python-foundations\/basics\/first-program$/);
  await page.goto("/quiz/syntax-comments");
  await expect(page).toHaveURL(/\/quizzes\/python-foundations\/basics\/first-program$/);
});

test("the course page reaches a lesson through its module", async ({
  page,
}) => {
  await page.goto("/courses/python-foundations");
  await expect(
    page.getByRole("heading", { name: "Python Foundations", level: 1 }),
  ).toBeVisible();

  // Every module has its own exam, and every lesson is linked by id.
  await expect(page.getByTestId("button-module-exam-basics")).toBeVisible();
  await expect(page.getByTestId("link-lesson-what-is-python")).toBeVisible();

  await page.getByTestId("link-lesson-first-program").click();
  await expect(page).toHaveURL(/\/courses\/python-foundations\/basics\/first-program$/);
  await expect(
    page.getByRole("heading", { name: "Your first Python program", level: 1 }),
  ).toBeVisible();
});

test("a module page collects its lessons and its exam", async ({ page }) => {
  await page.goto("/courses/python-foundations/basics");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Getting Started");
  await expect(page.getByTestId("button-module-exam")).toBeVisible();
  await page.getByTestId("button-module-exam").click();
  await expect(page).toHaveURL(/\/quizzes\/python-foundations\/basics\/exam$/);
  // Exams are graded on the server, so a visitor is asked to sign in first.
  await expect(page.getByTestId("quiz-signin")).toBeVisible();
});

test("the quiz hub leads to a lesson quiz and to the final exam", async ({
  page,
}) => {
  await page.goto("/quizzes");
  await expect(
    page.getByRole("heading", { name: "Quizzes and exams", level: 1 }),
  ).toBeVisible();

  const quizPath = "/quizzes/python-foundations/basics/first-program";
  await page.locator(`a[href="${quizPath}"]`).first().click();
  await expect(page).toHaveURL(quizPath);
  await expect(page.getByTestId("quiz-signin")).toBeVisible();

  await page.goto("/quizzes");
  const finalPath = "/quizzes/python-foundations/final-exam";
  await page.getByTestId("final-exam-python-foundations-v1").getByTestId("button-final-exam").click();
  await expect(page).toHaveURL(finalPath);
  await page.getByTestId("quiz-signin").getByRole("link", { name: "Sign in to start exam" }).click();
  await expect(page).toHaveURL(`/signin?next=${encodeURIComponent(finalPath)}`);
  await expect(page.getByRole("heading", { name: "Welcome back", level: 1 })).toBeVisible();
});

test("an exam is locked to visitors and issues no questions", async ({
  page,
}) => {
  await page.goto("/quizzes/python-foundations/final-exam");
  const locked = page.getByTestId("quiz-signin");
  await expect(locked).toBeVisible();
  await expect(locked.getByRole("link", { name: /^Sign in to start exam$/ })).toHaveAttribute(
    "href",
    /^\/signin\?next=/,
  );
  // Questions and the answer key are only issued to a signed-in attempt.
  await expect(page.getByTestId("button-start-quiz")).toHaveCount(0);
  await expect(page.locator('[data-testid^="option-"]')).toHaveCount(0);
});

test("the search page finds a method and groups what it returns", async ({
  page,
}) => {
  await page.goto("/search");
  // The page's own form is addressed by id: the header carries a second box with
  // the same test id at wider viewports.
  const search = page.locator("#search-query");
  await search.fill("append");
  await search.press("Enter");

  await expect(page).toHaveURL(/\/search\?q=append$/);
  await expect(page.getByText(/results? for/i)).toBeVisible();
  // Results are grouped by what they are, so a method and a lesson are not
  // presented as the same kind of answer.
  await expect(page.getByRole("heading", { name: "Reference" })).toBeVisible();
});

test("the header search box appears only where there is room for it", async ({
  page,
}) => {
  await page.goto("/");
  const header = page.locator("header").getByTestId("input-search");
  const roomy = (page.viewportSize()?.width ?? 0) >= 768;

  if (!roomy) {
    // Below md the header would have to choose between the box and the drawer,
    // and it keeps the drawer, so search is reached from the page instead.
    // The markup is present but hidden by the breakpoint, so this is a
    // visibility check rather than a count.
    await expect(header).not.toBeVisible();
    return;
  }

  await header.fill("append");
  await header.press("Enter");
  await expect(page).toHaveURL(/\/search\?q=append$/);
  await expect(page.getByText(/results? for/i)).toBeVisible();
});

test("search says so when there is nothing to show", async ({ page }) => {
  await page.goto("/search");
  await expect(page.getByText("Start with a topic")).toBeVisible();

  await page.goto("/search?q=zzzznotathing");
  await expect(page.getByText("No matches found")).toBeVisible();
  await expect(page.getByText(/zzzznotathing/)).toBeVisible();
});

test("an unknown address offers a way back into the course", async ({
  page,
}) => {
  const response = await page.goto("/courses/python-foundations/basics/no-such-lesson");
  expect(response?.status()).toBe(404);
  await expect(
    page.getByRole("heading", { name: "That page is not here" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: /Browse courses/i })).toBeVisible();
});

test("every private route sends a visitor to sign in and remembers where they were going", async ({
  page,
}) => {
  // The list is the set of routes the proxy guards. A new private route that
  // forgets to redirect would show a signed-out learner an empty console or a
  // crash, so this checks all of them rather than a sample.
  for (const path of [
    "/dashboard",
    "/admin",
    "/account",
  ]) {
    await page.goto(path);
    // The path is carried as an encoded query value, so a learner lands where
    // they meant to go once they have signed in.
    await expect(page).toHaveURL(`/signin?next=${encodeURIComponent(path)}`);
  }
});

test("review, the drive, notes and certificates show a visitor what they are, with a sign-in link that remembers the page", async ({
  page,
}) => {
  // Plan V4, and gate G6 for notes and certificates: these explain themselves instead of redirecting.
  for (const path of ["/review", "/files", "/notes", "/certificates"]) {
    await page.goto(path);
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await expect(page.getByRole("main").getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      new RegExp(`/signin\\?next=${encodeURIComponent(path)}`),
    );
  }
});

test("the burger drawer carries the learning links at this width", async ({
  page,
}) => {
  // The drawer replaces the inline links below the lg breakpoint (1024px).
  const viewport = page.viewportSize();
  if (viewport && viewport.width >= 1024) await page.setViewportSize({ width: 1000, height: viewport.height });
  await page.goto("/");
  const drawer = page.getByTestId("button-menu");
  await expect(drawer).toBeVisible();
  await drawer.click();

  // The drawer is a native details element, so its contents are one group.
  // It replaces the whole top level and the More menu at this width, since
  // those inline links are hidden below lg.
  const panel = page.getByRole("group");
  for (const label of ["Courses", "Labs", "Quizzes", "Playground", "Reference", "Cheat sheets", "Review", "Flashcards", "Leaderboard", "Classes"]) {
    await expect(panel.getByRole("link", { name: label, exact: true })).toBeVisible();
  }
  await expect(page.getByTestId("link-lab")).toBeHidden();
  await expect(page.getByTestId("menu-panel")).toHaveCSS("overflow-y", "auto");
  // Signed out, the drawer ends in a way back to sign-in rather than a sign-out
  // control for a session that does not exist.
  await expect(
    panel.getByRole("link", { name: "Sign in", exact: true }),
  ).toBeVisible();
  await expect(panel.getByRole("button", { name: "Sign out" })).toHaveCount(0);

  await panel.getByRole("link", { name: "Cheat sheets", exact: true }).click();
  await expect(page).toHaveURL(/\/cheatsheets$/);
});

test("a cheat sheet row copies, opens in the Playground and the sheet links to its Lab", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/cheatsheets/python-in-depth/robust-code");
  await expect(page.getByTestId("link-sheet-lab")).toHaveAttribute("href", "/labs/python-in-depth/robust-code");
  await expect(page.getByTestId("button-print-sheet")).toBeVisible();

  const first = page.getByTestId("sheet-row").first();
  await first.getByTestId("button-copy-row").click();
  await expect(first.getByTestId("button-copy-row")).toContainText("Copied");
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain("def greet(name: str, times: int = 1) -> str:");

  // The address names the row; the code comes from the server, never the URL.
  await first.getByTestId("link-row-playground").click();
  await expect(page).toHaveURL(/\/playground\?snippet=cs%3Arobust-code%3A1$/);
  await expect(page.getByText("robust-code-1.py").first()).toBeVisible();
  await expect(page.locator("[data-testid=playground-workspace]")).toContainText("def greet", { timeout: 60_000 });
});

test("an unknown cheat sheet snippet opens the usual blank Playground file", async ({ page }) => {
  await page.goto("/playground?snippet=cs:robust-code:999");
  await expect(page.locator("[data-testid=playground-workspace]")).toContainText("Hello, PyLabs!", { timeout: 60_000 });
});

test("lesson code samples become editors on the client", async ({ page }) => {
  await page.goto("/courses/python-foundations/basics/first-program");
  // Runnable samples are plain pre blocks until CodeMirror is fetched from the
  // CDN and mounted, which is also what makes them editable and runnable. Each
  // is built only when near the screen (buildWhenNear), so scroll to the first.
  await page.locator("[data-python-editor]").first().scrollIntoViewIfNeeded();
  await expect(page.locator(".CodeMirror").first()).toBeVisible({
    timeout: 60_000,
  });
  await expect(page.getByTestId("button-run").first()).toBeVisible();
  await expect(page.getByTestId("button-copy").first()).toBeVisible();
});

test("Pause motion in the footer rests the page and survives a reload", async ({ page }) => {
  await page.goto("/");
  const pause = page.getByTestId("button-pause-motion");
  await expect(pause).toHaveAttribute("aria-pressed", "false");
  await pause.click();
  await expect(page.locator("html")).toHaveAttribute("data-motion", "off");
  await expect(pause).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  // The server reads the cookie, so the first byte already rests.
  await expect(page.locator("html")).toHaveAttribute("data-motion", "off");
  await page.getByTestId("button-pause-motion").click();
  await expect(page.locator("html")).not.toHaveAttribute("data-motion", "off");
});

test("search finds a Lab task by its title and groups it under Labs (WI-18)", async ({ page }) => {
  await page.goto("/search?q=Make%20a%20pet%20card");
  await expect(page.getByRole("heading", { name: /^Labs/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Make a pet card/ }).first()).toHaveAttribute("href", /#lab-task-2$/);
});
