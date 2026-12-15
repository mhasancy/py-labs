import { expect, test, type Page } from "@playwright/test";
import {
  GOOD_PASSWORD,
  payload,
  signIn,
  signInAsAdmin,
  signOut,
  signUp,
  uniqueUsername,
} from "./helpers";

/**
 * The private drive at /files: upload, download, rename, delete, and the two
 * limits that stop it filling up.
 *
 * Uploads use the raw-body streaming API through the real file picker.
 * Downloads use fetch inside the page so the session cookie travels with
 * each request and authorization is tested at the HTTP boundary.
 */

/**
 * Picks a file once the uploader has hydrated. A change event that fires before
 * React attaches its handler is lost, so retry until the dropzone names the file.
 */
async function chooseFile(
  page: Page,
  file: { name: string; mimeType: string; buffer: Buffer },
): Promise<void> {
  await expect(async () => {
    await page.getByTestId("input-file").setInputFiles(file);
    await expect(page.getByTestId("dropzone")).toContainText(file.name, { timeout: 1_000 });
  }).toPass({ timeout: 15_000 });
}

/** Uploads one in-memory file and returns the id of the row it created. */
async function upload(
  page: Page,
  name: string,
  contents: string,
): Promise<string> {
  const before = await page.locator('[data-testid^="file-row-"]').count();
  await chooseFile(page, {
    name,
    mimeType: "text/plain",
    buffer: Buffer.from(contents),
  });
  await page.getByTestId("button-upload").click();
  await expect(page.getByTestId("text-upload-status")).toContainText(
    `${name} uploaded.`,
  );
  await expect(page.locator('[data-testid^="file-row-"]')).toHaveCount(
    before + 1,
  );
  const row = page
    .locator('[data-testid^="file-row-"]')
    .filter({ hasText: name });
  const testId = await row.getAttribute("data-testid");
  return (testId ?? "").replace("file-row-", "");
}

async function download(page: Page, id: string) {
  return page.evaluate(async (fileId) => {
    const response = await fetch(`/api/files/${fileId}`);
    return {
      status: response.status,
      disposition: response.headers.get("content-disposition"),
      nosniff: response.headers.get("x-content-type-options"),
      cache: response.headers.get("cache-control"),
      body: await response.text(),
    };
  }, id);
}

test("the drive is closed to visitors, who see what it is and a way to sign in", async ({ page }) => {
  await page.goto("/files");
  await expect(page).toHaveURL(/\/files$/);
  await expect(page.getByRole("heading", { name: "Your Drive", level: 1 })).toBeVisible();
  await expect(page.getByRole("main").getByRole("link", { name: "Sign in" })).toHaveAttribute("href", /\/signin\?next=%2Ffiles/);
});

test("an empty drive says so and shows the quota", async ({ page }) => {
  await signUp(page, uniqueUsername("emptydr"), GOOD_PASSWORD);
  await page.goto("/files");

  await expect(page.getByRole("heading", { name: "PyLabs Drive", level: 1 })).toBeVisible();
  const meter = page.getByTestId("storage-meter");
  await expect(meter).toContainText("0 B of 100.0 MiB used");
  // The per-upload limit is stated up front, not only after a file is refused.
  await expect(meter).toContainText("25 MB");
  await expect(page.getByText(/No files yet/i)).toBeVisible();
  await expect(page.getByTestId("dropzone")).toBeVisible();
});

test("an uploaded file is listed and can be fetched back byte for byte", async ({
  page,
}) => {
  await signUp(page, uniqueUsername("upload"), GOOD_PASSWORD);
  await page.goto("/files");

  const body = "print('hello from the drive')\n";
  const id = await upload(page, "notes.py", body);

  const row = page.getByTestId(`file-row-${id}`);
  await expect(row).toContainText("notes.py");
  await expect(row).toContainText("30 B");
  await expect(page.getByTestId("storage-meter")).toContainText("30 B of");

  const response = await download(page, id);
  expect(response.status).toBe(200);
  expect(response.body).toBe(body);
  // Served as a download, never rendered: a stored .svg or .html would other-
  // wise run in the owner's own origin.
  expect(response.disposition).toContain("attachment");
  expect(response.disposition).toContain("notes.py");
  expect(response.nosniff).toBe("nosniff");
  expect(response.cache).toContain("no-store");
});

test("a file can be renamed, but not into a different type", async ({
  page,
}) => {
  await signUp(page, uniqueUsername("rename"), GOOD_PASSWORD);
  await page.goto("/files");
  const id = await upload(page, "draft.py", "x = 1\n");

  // Escape abandons the edit without touching the name.
  await page.getByTestId(`button-rename-${id}`).click();
  await page.getByTestId(`input-rename-${id}`).fill("abandoned.py");
  await page.getByTestId(`input-rename-${id}`).press("Escape");
  await expect(page.getByTestId(`input-rename-${id}`)).toHaveCount(0);
  await expect(page.getByTestId(`file-row-${id}`)).toContainText("draft.py");

  // Changing the extension is refused: the stored bytes do not change, so the
  // name would start lying about what the file is.
  await page.getByTestId(`button-rename-${id}`).click();
  await page.getByTestId(`input-rename-${id}`).fill("draft.txt");
  await page.getByTestId(`button-save-rename-${id}`).click();
  await expect(page.getByTestId("text-file-status")).toContainText(
    /Keep the same file extension/i,
  );
  await expect(page.getByTestId(`file-row-${id}`)).toContainText("draft.py");

  // Same extension, new name: accepted, and Enter is enough to commit it.
  await page.getByTestId(`button-rename-${id}`).click();
  await page.getByTestId(`input-rename-${id}`).fill("final.py");
  await page.getByTestId(`input-rename-${id}`).press("Enter");
  await expect(page.getByTestId("text-file-status")).toContainText("Saved");
  await expect(page.getByTestId(`file-row-${id}`)).toContainText("final.py");
});

test("an empty new name is refused", async ({ page }) => {
  await signUp(page, uniqueUsername("blankren"), GOOD_PASSWORD);
  await page.goto("/files");
  const id = await upload(page, "keep.py", "y = 2\n");

  await page.getByTestId(`button-rename-${id}`).click();
  await page.getByTestId(`input-rename-${id}`).fill("   ");
  await page.getByTestId(`button-save-rename-${id}`).click();
  await expect(page.getByTestId("text-file-status")).toContainText(
    /Enter a name/i,
  );
  await expect(page.getByTestId(`file-row-${id}`)).toContainText("keep.py");
});

test("deleting a file revokes access and releases capacity once the object is gone", async ({
  page,
}) => {
  await signUp(page, uniqueUsername("delete"), GOOD_PASSWORD);
  await page.goto("/files");
  const id = await upload(page, "scratch.py", "z = 3\n");

  // The application uses an accessible React confirmation dialog.
  await page.getByTestId(`button-delete-${id}`).click();
  const dialog=page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button",{name:"Cancel",exact:true}).click();
  await expect(page.getByTestId(`file-row-${id}`)).toBeVisible();
  await page.getByTestId(`button-delete-${id}`).click();
  await dialog.getByRole("button",{name:"Delete",exact:true}).click();
  await expect(page.getByTestId(`file-row-${id}`)).toHaveCount(0);
  // The local store deletes the object inline, so the bytes are released at once.
  // If that inline delete fails, the bytes stay charged until the cleanup sweep;
  // tests/storage-accounting.integration.test.ts covers that branch.
  await expect(page.getByTestId("storage-meter")).toContainText("0 B of");

  // The download route must not keep serving a deleted file.
  const response = await download(page, id);
  expect(response.status).toBe(404);
});

test("a file type that is not on the list is refused before it is sent", async ({
  page,
}) => {
  await signUp(page, uniqueUsername("badtype"), GOOD_PASSWORD);
  await page.goto("/files");

  await chooseFile(page, {
    name: "installer.exe",
    mimeType: "application/octet-stream",
    buffer: payload(64),
  });

  await expect(page.getByTestId("text-upload-status")).toContainText(
    /That file type is not accepted\. Allowed:/i,
  );
  // The allowed list is spelled out, so the learner does not have to guess.
  await expect(page.getByTestId("text-upload-status")).toContainText(".py");
  // The button is disabled rather than left clickable, so the refusal cannot be
  // clicked past.
  await expect(page.getByTestId("button-upload")).toBeDisabled();
  await expect(page.locator('[data-testid^="file-row-"]')).toHaveCount(0);
});

test("a file over the batch limit is refused with its own size named", async ({
  page,
}) => {
  await signUp(page, uniqueUsername("toobig"), GOOD_PASSWORD);
  await page.goto("/files");

  await chooseFile(page, {
    name: "huge.py",
    mimeType: "text/x-python",
    buffer: payload(26 * 1024 * 1024),
  });

  await expect(page.getByTestId("text-upload-status")).toContainText(
    "That file is 26.0 MB. Upload at most 25 MB at a time.",
  );
  await expect(page.getByTestId("button-upload")).toBeDisabled();
  await expect(page.locator('[data-testid^="file-row-"]')).toHaveCount(0);
});

test("a file over one MiB streams through the upload route", async ({
  page,
}) => {
  await signUp(page, uniqueUsername("bigfile"), GOOD_PASSWORD);
  await page.goto("/files");

  // This raw-body route must preserve the 25 MiB promise without buffering a
  // multipart Server Action. A two MiB text dataset exercises its streaming path.
  await chooseFile(page, {
    name: "dataset.csv",
    mimeType: "text/csv",
    buffer: payload(2 * 1024 * 1024),
  });
  await page.getByTestId("button-upload").click();

  await expect(page.getByTestId("text-upload-status")).toContainText(
    "dataset.csv uploaded.",
    { timeout: 30_000 },
  );
  await expect(
    page.locator('[data-testid^="file-row-"]').filter({ hasText: "dataset.csv" }),
  ).toHaveCount(1);
  await expect(page.getByTestId("storage-meter")).toContainText("2.0 MiB");
});

test("an empty file is refused", async ({ page }) => {
  await signUp(page, uniqueUsername("zerobyte"), GOOD_PASSWORD);
  await page.goto("/files");

  await chooseFile(page, {
    name: "blank.py",
    mimeType: "text/x-python",
    buffer: Buffer.alloc(0),
  });

  await expect(page.getByTestId("text-upload-status")).toContainText(
    /That file is empty/i,
  );
  await expect(page.getByTestId("button-upload")).toBeDisabled();
});

test("a drive is private to its owner", async ({ page }) => {
  await signUp(page, uniqueUsername("owner"), GOOD_PASSWORD);
  await page.goto("/files");
  const id = await upload(page, "private.py", "secret = True\n");

  // Signed out: the route says what to do rather than leaking a 404 or the file.
  await signOut(page);
  const asVisitor = await download(page, id);
  expect(asVisitor.status).toBe(401);
  expect(asVisitor.body).toMatch(/Sign in to download files/i);

  // Signed in as somebody else: not found, because the drive is per account.
  await signUp(page, uniqueUsername("nosy"), GOOD_PASSWORD);
  await page.goto("/files");
  await expect(page.getByText(/No files yet/i)).toBeVisible();
  const asStranger = await download(page, id);
  expect(asStranger.status).toBe(404);
});

test("an owner can share with one learner ID and revoke it", async ({
  page,
}) => {
  const owner = uniqueUsername("shareown");
  const recipient = uniqueUsername("friend");

  await signUp(page, owner, GOOD_PASSWORD);
  await signOut(page);
  await signUp(page, recipient, GOOD_PASSWORD);
  await signOut(page);
  await signIn(page, owner, GOOD_PASSWORD);
  await page.goto("/files");

  const body = "message = 'shared deliberately'\n";
  const id = await upload(page, `shared-${owner}.py`, body);
  await page.getByTestId(`button-share-${id}`).click();
  await page.getByTestId(`input-share-id-${id}`).fill(recipient);
  await page.getByTestId(`button-share-id-${id}`).click();
  await expect(page.getByTestId("text-file-status")).toContainText(
    `Shared with @${recipient}`,
  );

  await signOut(page);
  await signIn(page, recipient, GOOD_PASSWORD);
  await page.goto("/files");
  await expect(page.getByTestId(`shared-file-${id}`)).toContainText(
    `@${owner}`,
  );
  const granted = await download(page, id);
  expect(granted.status).toBe(200);
  expect(granted.body).toBe(body);

  await signOut(page);
  await signIn(page, owner, GOOD_PASSWORD);
  await page.goto("/files");
  await page.getByTestId(`button-share-${id}`).click();
  await page
    .getByRole("button", { name: `Stop sharing with @${recipient}` })
    .click();
  await expect(page.getByTestId("text-file-status")).toContainText(
    "Sharing removed",
  );

  await signOut(page);
  await signIn(page, recipient, GOOD_PASSWORD);
  await page.goto("/files");
  await expect(page.getByTestId(`shared-file-${id}`)).toHaveCount(0);
  expect((await download(page, id)).status).toBe(404);
});

test("admins see storage totals but only files explicitly shared with them", async ({
  page,
}) => {
  const owner = uniqueUsername("admshare");
  const fileName = `admin-${owner}.py`;
  await signUp(page, owner, GOOD_PASSWORD);
  await page.goto("/files");
  const id = await upload(page, fileName, "visible = 'only after sharing'\n");

  await signOut(page);
  await signInAsAdmin(page);
  expect((await download(page, id)).status).toBe(404);
  await page.goto("/admin/files");
  await expect(page.getByText(fileName, { exact: true })).toHaveCount(0);
  await expect(page.getByText(/Active storage$/)).toBeVisible();

  await signOut(page);
  await signIn(page, owner, GOOD_PASSWORD);
  await page.goto("/files");
  await page.getByTestId(`button-share-${id}`).click();
  await page.getByTestId(`button-share-admin-${id}`).click();
  await expect(page.getByTestId("text-file-status")).toContainText(
    "Shared with administrators",
  );

  await signOut(page);
  await signInAsAdmin(page);
  expect((await download(page, id)).status).toBe(200);
  await page.goto("/admin/files");
  await expect(page.getByText(fileName, { exact: true })).toBeVisible();

  await signOut(page);
  await signIn(page, owner, GOOD_PASSWORD);
  await page.goto("/files");
  await page.getByTestId(`button-share-${id}`).click();
  await page
    .getByRole("button", { name: "Stop sharing with Administrators" })
    .click();

  await signOut(page);
  await signInAsAdmin(page);
  expect((await download(page, id)).status).toBe(404);
  await page.goto("/admin/files");
  await expect(page.getByText(fileName, { exact: true })).toHaveCount(0);
});

test("several files add up in the storage meter", async ({ page }) => {
  await signUp(page, uniqueUsername("meter"), GOOD_PASSWORD);
  await page.goto("/files");

  await upload(page, "one.py", "a".repeat(1024));
  await upload(page, "two.md", "b".repeat(1024));

  await expect(page.locator('[data-testid^="file-row-"]')).toHaveCount(2);
  await expect(page.getByTestId("storage-meter")).toContainText(
    "2.0 KiB of 100.0 MiB used",
  );
  // The bar is announced as a percentage, and two kilobytes of a hundred
  // megabytes rounds to nothing, so it must report zero rather than a stray 1.
  await expect(
    page.getByTestId("storage-meter").getByRole("progressbar"),
  ).toHaveAttribute("aria-valuenow", "0");
});


test("archives, macro documents and web files upload but are only ever served as downloads", async ({
  page,
}) => {
  await signUp(page, uniqueUsername("policy"), GOOD_PASSWORD);
  await page.goto("/files");

  // These types are on the operator-approved allowlist in src/lib/storage.ts.
  // What keeps them safe is how they are served, never rendered in the app origin.
  for (const name of ["untrusted.zip", "macros.docm", "active.html", "vector.svg"]) {
    const id = await upload(page, name, "fixture");
    const response = await download(page, id);
    expect(response.status).toBe(200);
    expect(response.disposition).toContain("attachment");
    expect(response.nosniff).toBe("nosniff");
    expect(response.cache).toContain("no-store");
  }

  // A recognizable executable is still refused, whatever its name claims.
  const before = await page.locator('[data-testid^="file-row-"]').count();
  await chooseFile(page, {
    name: "renamed.zip",
    mimeType: "application/zip",
    buffer: Buffer.from("MZ fixture"),
  });
  await page.getByTestId("button-upload").click();
  await expect(page.getByTestId("text-upload-status")).toHaveAttribute("role", "alert");
  await expect(page.getByTestId("text-upload-status")).toContainText("Executable programs cannot be uploaded");
  await expect(page.locator('[data-testid^="file-row-"]')).toHaveCount(before);
});
