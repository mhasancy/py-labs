/**
 * Public read-only code links (improvement guide WI-19 step 2) through the real
 * actions, session cookies and migrated SQLite: create, open as a guest,
 * revoke (404), the Python-only, 20 KB and 20-link limits, one link per file,
 * quarantine, reports, erasure with the file, and the page's noindex. Local
 * storage stands in for R2; framework request context is adapted.
 */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { applyLocalMigrations } from "../../script/migrations";
import { uploadThroughRoute } from "../helpers/upload";

const boundary = vi.hoisted(() => ({
  values: new Map<string, string>(),
  headers: new Headers({ "cf-connecting-ip": "192.0.2.91" }),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => { throw new Error(`REDIRECT:${path}`); },
  notFound: () => { throw new Error("NOT_FOUND"); },
  usePathname: () => "/p/test",
  useRouter: () => ({ refresh() {}, push() {} }),
}));
vi.mock("next/headers", () => ({
  headers: async () => boundary.headers,
  cookies: async () => ({
    get: (name: string) => boundary.values.has(name) ? { value: boundary.values.get(name)! } : undefined,
    has: (name: string) => boundary.values.has(name),
    set: (name: string, value: string, options?: { maxAge?: number }) => {
      if (options?.maxAge === 0) boundary.values.delete(name); else boundary.values.set(name, value);
    },
    delete: (name: string) => boundary.values.delete(name),
  }),
}));
const directory = mkdtempSync(join(tmpdir(), "pylabs-public-links-"));
process.env.PYLABS_DB = join(directory, "links.db");
process.env.STORAGE_DIR = join(directory, "objects");
let sqlite: Database.Database;
let auth: typeof import("@/app/actions/auth");
let session: typeof import("@/lib/session");
let files: typeof import("@/app/actions/files");
let queries: typeof import("@/db/queries/files");
let reader: typeof import("@/lib/public-link-read");
let page: typeof import("@/app/p/[id]/page");

const password = "Public-link-Password-7!";
function form(values: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}
async function signup(username: string) {
  const result = await auth.signUp(null, form({ username, name: "Link Learner", password, confirm: password }));
  expect(result).toEqual({ ok: true, data: { redirectTo: "/dashboard" } });
  return await session.requireUser();
}
async function upload(ownerId: number, name: string, body: string) {
  expect((await uploadThroughRoute(new File([body], name, { type: "text/plain" }))).ok).toBe(true);
  return (await (await import("@/lib/queries")).findUserFileByName(ownerId, name))!;
}
function signOut() { boundary.values.clear(); }
async function render(id: string) {
  return renderToStaticMarkup(await page.default({ params: Promise.resolve({ id }) }));
}

beforeAll(async () => {
  sqlite = new Database(process.env.PYLABS_DB);
  sqlite.pragma("foreign_keys=ON");
  applyLocalMigrations(sqlite);
  [auth, session, files, queries, reader, page] = await Promise.all([
    import("@/app/actions/auth"), import("@/lib/session"), import("@/app/actions/files"),
    import("@/db/queries/files"), import("@/lib/public-link-read"), import("@/app/p/[id]/page"),
  ]);
});
beforeEach(() => {
  boundary.values.clear();
  sqlite.prepare("DELETE FROM rate_limit_buckets").run();
});
afterAll(async () => {
  (await import("@/db/client")).closeLocalDb(); sqlite.close();
  rmSync(directory, { recursive: true, force: true });
});

describe("public code links", () => {
  it("creates one unguessable link per file, opens it for a guest read-only with noindex, and a revoked link is 404", async () => {
    const owner = await signup("linkowner");
    const file = await upload(owner.id, "hello.py", "print('hello from a link')\n");

    const made = await files.createOwnPublicLink(file.id);
    if (!made.ok) throw new Error(made.message);
    expect(made.id).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(made.path).toBe(`/p/${made.id}`);
    const again = await files.createOwnPublicLink(file.id);
    expect(again.ok && again.id).toBe(made.id);
    expect(sqlite.prepare("SELECT COUNT(*) AS n FROM public_code_links").get()).toEqual({ n: 1 });
    expect(await files.listOwnFileShares(file.id)).toMatchObject({ ok: true, publicLinkId: made.id });

    signOut();
    const read = await reader.readPublicCode(made.id);
    expect(read.status).toBe("ok");
    if (read.status === "ok") {
      expect(read.code).toBe("print('hello from a link')\n");
      expect(read.link.ownerName).toBe("Link Learner");
    }
    const html = await render(made.id);
    expect(html).toContain("hello.py");
    // A public name only: no username a reader could share files with.
    expect(html).toContain("Shared by Link L.");
    expect(html).not.toContain("linkowner");
    expect(html).toContain(`/playground?link=${made.id}`);
    expect(html).toContain("Sign in to report this code");
    expect(page.metadata.robots).toEqual({ index: false, follow: false });
    const { isNoIndexPath, isNoIndexUrl } = await import("@/lib/seo");
    expect(isNoIndexPath(`/p/${made.id}`)).toBe(true);
    // "Open a copy" lands on /playground?link=..., which shows the owner's code.
    expect(isNoIndexUrl("/playground", `?link=${made.id}`)).toBe(true);

    await session.startSession(owner.id);
    expect((await files.revokeOwnPublicLink(file.id)).ok).toBe(true);
    signOut();
    expect((await reader.readPublicCode(made.id)).status).toBe("missing");
    await expect(render(made.id)).rejects.toThrow("NOT_FOUND");

    // A new press after revoking makes a new link; the old one stays dead.
    await session.startSession(owner.id);
    const fresh = await files.createOwnPublicLink(file.id);
    expect(fresh.ok && fresh.id).not.toBe(made.id);
    expect((await reader.readPublicCode(made.id)).status).toBe("missing");
  });

  it("never looks up an id this app did not issue", async () => {
    for (const id of ["", "short", "a".repeat(23), "../../etc/passwd012345", "aaaaaaaaaaaaaaaaaaaaa%"]) {
      expect((await reader.readPublicCode(id)).status).toBe("missing");
    }
    expect((await reader.readPublicCode("A".repeat(22))).status).toBe("missing");
    await expect(render("A".repeat(22))).rejects.toThrow("NOT_FOUND");
  });

  it("publishes only the owner's Python files up to 20 KB, and stops showing a file that grows, is renamed or is quarantined", async () => {
    const owner = await signup("linksizes");
    const notes = await upload(owner.id, "notes.txt", "plain text\n");
    expect(await files.createOwnPublicLink(notes.id)).toEqual({ ok: false, message: "Only Python (.py) files can have a public link." });
    const big = await upload(owner.id, "big.py", `x = 1\n${"#".repeat(20 * 1024)}\n`);
    expect((await files.createOwnPublicLink(big.id)).ok).toBe(false);

    const small = await upload(owner.id, "small.py", "print(1)\n");
    const made = await files.createOwnPublicLink(small.id);
    if (!made.ok) throw new Error(made.message);

    const other = await signup("linkintruder");
    expect((await files.createOwnPublicLink(small.id)).ok).toBe(false);
    expect((await files.revokeOwnPublicLink(small.id)).ok).toBe(false);
    expect((await reader.readPublicCode(made.id)).status).toBe("ok");
    expect(other.id).not.toBe(owner.id);

    sqlite.prepare("UPDATE files SET size = ? WHERE id = ?").run(20 * 1024 + 1, small.id);
    expect((await reader.readPublicCode(made.id)).status).toBe("missing");
    sqlite.prepare("UPDATE files SET size = 9, name = 'small.txt' WHERE id = ?").run(small.id);
    expect((await reader.readPublicCode(made.id)).status).toBe("missing");
    sqlite.prepare("UPDATE files SET name = 'small.py' WHERE id = ?").run(small.id);
    expect((await reader.readPublicCode(made.id)).status).toBe("ok");
    sqlite.prepare("UPDATE files SET quarantined = 1 WHERE id = ?").run(small.id);
    expect((await reader.readPublicCode(made.id)).status).toBe("missing");
    sqlite.prepare("UPDATE files SET quarantined = 0 WHERE id = ?").run(small.id);
    sqlite.prepare("UPDATE users SET active = 0 WHERE id = ?").run(owner.id);
    expect((await reader.readPublicCode(made.id)).status).toBe("missing");
    sqlite.prepare("UPDATE users SET active = 1 WHERE id = ?").run(owner.id);
  });

  it("allows at most 20 active links per learner", async () => {
    const owner = await signup("linkcount");
    const ids: number[] = [];
    for (let index = 0; index < 21; index++) ids.push((await upload(owner.id, `p${index}.py`, `print(${index})\n`)).id);
    for (const id of ids.slice(0, 20)) expect((await files.createOwnPublicLink(id)).ok).toBe(true);
    expect(await files.createOwnPublicLink(ids[20])).toEqual({ ok: false, message: "You have 20 public links. Turn one off to make another." });
    expect((await files.revokeOwnPublicLink(ids[0])).ok).toBe(true);
    expect((await files.createOwnPublicLink(ids[20])).ok).toBe(true);
    expect(await queries.activePublicLinkCount(owner.id)).toBe(20);
  });

  it("lets a signed-in reader report a link into the file report queue, lets an administrator turn it off, and removes links with the file", async () => {
    const owner = await signup("linkreported");
    const file = await upload(owner.id, "report.py", "print('report me')\n");
    const made = await files.createOwnPublicLink(file.id);
    if (!made.ok) throw new Error(made.message);

    const readerUser = await signup("linkreader");
    expect((await files.reportPublicLink(made.id, "short")).ok).toBe(false);
    expect((await files.reportPublicLink("A".repeat(22), "This looks like it collects passwords.")).ok).toBe(false);
    expect(await files.reportPublicLink(made.id, "This looks like it collects passwords.")).toEqual({ ok: true, message: "Report received. An administrator will review it." });
    expect(sqlite.prepare("SELECT file_id AS fileId, reporter_id AS reporterId FROM file_reports").all()).toEqual([{ fileId: file.id, reporterId: readerUser.id }]);
    const reports = await queries.recentFileReports(10);
    expect(reports.find((row) => row.fileId === file.id)?.publicLinks).toBe(1);
    expect((await files.adminRevokePublicLinks(file.id).catch((error: Error) => ({ ok: false, message: error.message }))).ok).toBe(false);

    expect(await queries.revokePublicCodeLinks(file.id)).toBe(1);
    expect((await reader.readPublicCode(made.id)).status).toBe("missing");

    await session.startSession(owner.id);
    const second = await files.createOwnPublicLink(file.id);
    expect(second.ok).toBe(true);
    expect((await files.removeFile(file.id)).ok).toBe(true);
    expect(sqlite.prepare("SELECT COUNT(*) AS n FROM public_code_links WHERE file_id = ?").get(file.id)).toEqual({ n: 0 });
  });

  it("lets only the owner ask for the gallery and only the administrator approve (plan T12)", async () => {
    const owner = await signup("linkgallery");
    const file = await upload(owner.id, "gallery.py", "print('gallery')\n");
    const made = await files.createOwnPublicLink(file.id);
    if (!made.ok) throw new Error(made.message);
    expect((await files.requestGalleryAction(made.id, "   ")).ok).toBe(false);
    expect(await files.requestGalleryAction(made.id, "My first game")).toMatchObject({ ok: true, gallery: { state: "requested", title: "My first game" } });
    const shares = await files.listOwnFileShares(file.id);
    expect(shares.ok && shares.publicLinkGallery?.state).toBe("requested");

    await signup("linksnoop");
    expect((await files.requestGalleryAction(made.id, "Taken over")).ok).toBe(false);
    expect((await files.withdrawGalleryAction(made.id)).ok).toBe(false);
    const denied = await files.adminSetGalleryState(made.id, "approved", 1).catch((error: Error) => ({ ok: false, message: error.message }));
    expect(denied.ok).toBe(false);
    expect(await queries.listGallery(60)).toEqual([]);
    expect(sqlite.prepare("SELECT gallery_title AS title FROM public_code_links WHERE id = ?").get(made.id)).toEqual({ title: "My first game" });
  });
});
