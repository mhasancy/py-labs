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

test("the course pages reach a lesson through its module", async ({
  page,
}) => {
  await page.goto("/courses");
  await expect(page.getByRole("heading", { name: "Pick a course", level: 1 })).toBeVisible();
  // The legacy course is open; the three new courses are shown but not linked.
  await expect(page.getByTestId("course-card-python-from-scratch-v1")).toHaveAttribute("data-state", "open");
  for (const id of ["python-foundations-v1", "practical-python-v1", "python-in-depth-v1"]) {
    const card = page.getByTestId(`course-card-${id}`);
    await expect(card).toContainText("Coming soon");
    await expect(card.getByRole("link")).toHaveCount(0);
  }
  await page.getByTestId("course-card-python-from-scratch-v1").getByRole("link").click();
  await expect(page).toHaveURL(/\/course\/python-from-scratch-v1$/);
  await expect(page.getByTestId("course-final")).toBeVisible();
  await page.getByTestId("course-module-basics").getByRole("link").first().click();
  await expect(page).toHaveURL(/\/module\/basics$/);
});

test("old Course and Practice URLs land on their new pages", async ({ page }) => {
  await page.goto("/course");
  await expect(page).toHaveURL(/\/course\/python-from-scratch-v1$/);
  await page.goto("/practice");
  await expect(page).toHaveURL(/\/lab$/);
  await page.goto("/practice/basics");
  await expect(page).toHaveURL(/\/lab\/module\/basics$/);
  const missing = await page.goto("/course/python-foundations-v1");
  expect(missing?.status()).toBe(404);
});

test("a module page collects its lessons and its exam", async ({ page }) => {
  await page.goto("/module/basics");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/basics/i);
  await expect(page.getByTestId("button-module-exam")).toBeVisible();
  await page.getByTestId("button-module-exam").click();
  await expect(page).toHaveURL(/\/exam\/module\/basics$/);
  // Exams are graded on the server, so a visitor is asked to sign in first.
  await expect(page.getByTestId("quiz-locked")).toBeVisible();
});

test("the quiz hub leads to a lesson quiz and to the final exam", async ({
  page,
}) => {
  await page.goto("/quizzes");
  await expect(
    page.getByRole("heading", { name: "Quizzes & Examinations", level: 1 }),
  ).toBeVisible();

  // A visitor's lesson quiz link signs them in first and comes back to it.
  const quizSignIn = `/signin?next=${encodeURIComponent("/quiz/first-program")}`;
  await page.locator(`a[href="${quizSignIn}"]`).first().click();
  await expect(page).toHaveURL(quizSignIn);

  // The final exam button does the same for a visitor.
  await page.goto("/quizzes");
  await page.getByTestId("button-final-exam").click();
  await expect(page).toHaveURL(/\/signin\?next=(\/|%2F)exam(\/|%2F)final$/);
  await expect(page.getByRole("heading", { name: "Welcome back", level: 1 })).toBeVisible();
});

test("an exam is locked to visitors and issues no questions", async ({
  page,
}) => {
  await page.goto("/exam/final");
  const locked = page.getByTestId("quiz-locked");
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
  const response = await page.goto("/lesson/no-such-lesson");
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
    "/review",
    "/notes",
    "/bookmarks",
    "/certificate",
    "/files",
  ]) {
    await page.goto(path);
    // The path is carried as an encoded query value, so a learner lands where
    // they meant to go once they have signed in.
    await expect(page).toHaveURL(`/signin?next=${encodeURIComponent(path)}`);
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
  // It replaces the whole primary nav at this width, since those inline links
  // are hidden below lg.
  const panel = page.getByRole("group");
  for (const label of ["Courses", "Lab", "Quiz", "Playground", "Flashcards", "Reference"]) {
    await expect(panel.getByRole("link", { name: label, exact: true })).toBeVisible();
  }
  await expect(page.getByTestId("link-nav-lab")).toBeHidden();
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

test("lesson code samples become editors on the client", async ({ page }) => {
  await page.goto("/lesson/first-program");
  // Runnable samples are plain pre blocks until CodeMirror is fetched from the
  // CDN and mounted, which is also what makes them editable and runnable.
  await expect(page.locator(".CodeMirror").first()).toBeVisible({
    timeout: 60_000,
  });
  await expect(page.getByTestId("button-run").first()).toBeVisible();
  await expect(page.getByTestId("button-copy").first()).toBeVisible();
});
