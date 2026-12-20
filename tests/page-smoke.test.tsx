/**
 * Smoke render of the learner-facing and admin pages for guest, signed-in and admin visitors.
 * Real migrated SQLite, real session module and real queries; only framework request context
 * (cookies/headers/redirect/notFound/revalidate) is adapted. Pages are called as functions and
 * the returned element tree is inspected, so child components are NOT expanded: this proves the
 * page function runs and chooses the right guest/signed-in branch, not browser output.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vite-plus/test";
import { queryFixture } from "./db/queries/fixture";

const boundary = vi.hoisted(() => ({ values: new Map<string, string>() }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`REDIRECT:${path}`);
  },
  permanentRedirect: (path: string) => {
    throw new Error(`REDIRECT:${path}`);
  },
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));
vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
  cookies: async () => ({
    get: (name: string) => (boundary.values.has(name) ? { value: boundary.values.get(name)! } : undefined),
    has: (name: string) => boundary.values.has(name),
    set: (name: string, value: string) => void boundary.values.set(name, value),
    delete: (name: string) => boundary.values.delete(name),
  }),
}));

const fixture = queryFixture("page-smoke");
// operator@example.com is the ADMIN_EMAIL set by the fixture.
fixture.sqlite
  .prepare(`INSERT INTO users(id,email,username,name,password_hash,role,active,created_at,last_seen_at)
    VALUES(7,'operator@example.com','operator','Operator','test-hash','admin',1,?,?)`)
  .run(Date.now(), Date.now());

type Tree = { text: string; elements: Record<string, unknown>[] };

/** Collects every string (children and string props) and every element's props, without rendering components. */
function inspect(node: unknown): Tree {
  const tree: Tree = { text: "", elements: [] };
  const seen = new Set<unknown>();
  const parts: string[] = [];
  const walk = (value: unknown): void => {
    if (typeof value === "string" || typeof value === "number") {
      parts.push(String(value));
      return;
    }
    if (value === null || typeof value !== "object" || seen.has(value)) return;
    seen.add(value);
    if (Array.isArray(value)) return value.forEach(walk);
    const record = value as Record<string, unknown>;
    if ("$$typeof" in record && "props" in record) {
      const props = (record.props ?? {}) as Record<string, unknown>;
      tree.elements.push(props);
      Object.values(props).forEach(walk);
      return;
    }
    Object.values(record).forEach(walk);
  };
  walk(node);
  tree.text = parts.join(" ");
  return tree;
}

const find = (tree: Tree, ...keys: string[]) => tree.elements.find((props) => keys.every((key) => key in props));

/** URL segments of a lesson, module or course page, as the section-first routes take them. */
async function lessonSegments(id: string) {
  const { pagesForLesson } = await import("@/lib/routes");
  const pages = pagesForLesson(id);
  if (!pages) return { course: "python-foundations", module: "basics", lesson: id };
  const [course, module, lesson] = pages.read.split("/").slice(2);
  return { course, module, lesson };
}
async function moduleSegments(id: string) {
  const { pathForModule } = await import("@/lib/routes");
  const [course, module] = pathForModule(id).split("/").slice(2);
  return { course, module };
}
const courseSegments = async (courseId: string) => ({ course: (await import("@/lib/course-url")).courseSlug(courseId) });

let session: typeof import("@/lib/session");
const asGuest = () => boundary.values.clear();
const asStaleCookie = () => {
  boundary.values.clear();
  boundary.values.set(session.SESSION_COOKIE, "x".repeat(43));
};
async function asUser(id: number) {
  boundary.values.clear();
  await session.startSession(id);
}

beforeAll(async () => {
  session = await import("@/lib/session");
});
afterAll(() => fixture.close());

// Cold page imports pull in the whole curriculum.
describe("page smoke renders", { timeout: 60_000 }, () => {
  describe("not found", () => {
    it("gives a lost reader a search box that goes to the search page", async () => {
      const { default: NotFound } = await import("@/app/not-found");
      const tree = inspect(NotFound());
      expect(tree.elements.some((props) => props.action === "/search" && props.role === "search")).toBe(true);
      expect(tree.elements.some((props) => props.name === "q" && props.id === "not-found-q")).toBe(true);
      expect(tree.elements.some((props) => props.htmlFor === "not-found-q")).toBe(true);
    });
  });

  describe("/courses/[course]/[module]/[lesson]", () => {
    const render = async (id = "variables-constants") => {
      const { default: LessonPage } = await import("@/app/courses/[course]/[module]/[lesson]/page");
      return inspect(await LessonPage({ params: Promise.resolve(await lessonSegments(id)) }));
    };

    it("renders the lesson for a guest with no save button and signed-out editors", async () => {
      const { getLesson } = await import("@/content");
      asGuest();
      const tree = await render();
      expect(tree.text).toContain(getLesson("variables-constants")!.title);
      expect(find(tree, "kind", "initialSaved")).toBeUndefined();
      expect(find(tree, "lessonId", "moduleLessonIds")).toMatchObject({ signedIn: false });
      expect(find(tree, "noteKey", "label")).toMatchObject({ noteKey: "variables-constants" });
    });

    it("renders the lesson for a signed-in learner with signed-in editors and no save button", async () => {
      await asUser(1);
      const tree = await render();
      expect(find(tree, "kind", "initialSaved")).toBeUndefined();
      expect(find(tree, "lessonId", "moduleLessonIds")).toMatchObject({ signedIn: true });
      expect(find(tree, "noteKey", "label")).toMatchObject({ noteKey: "variables-constants" });
    });

    it("never asks a signed-in learner's browser to reload on a content-only lesson", async () => {
      const { StaleSession } = await import("@/components/stale-session");
      const { QUIZ_COMPLETED_LESSONS } = await import("@/lib/lesson-completion");
      const { default: LessonPage } = await import("@/app/courses/[course]/[module]/[lesson]/page");
      const hasStaleSession = (node: unknown, seen = new Set<unknown>()): boolean => {
        if (node === null || typeof node !== "object" || seen.has(node)) return false;
        seen.add(node);
        if (Array.isArray(node)) return node.some((item) => hasStaleSession(item, seen));
        const record = node as { type?: unknown; props?: Record<string, unknown> };
        if (record.type === StaleSession) return true;
        return Object.values(record.props ?? {}).some((value) => hasStaleSession(value, seen));
      };
      const page = async (id: string) => LessonPage({ params: Promise.resolve(await lessonSegments(id)) });
      expect(QUIZ_COMPLETED_LESSONS.size).toBeGreaterThan(0);
      for (const id of QUIZ_COMPLETED_LESSONS) {
        await asUser(1);
        expect(hasStaleSession(await page(id))).toBe(false);
        asGuest();
        expect(hasStaleSession(await page(id))).toBe(false);
      }
      // An ordinary lesson still renders it for a guest, and not for a learner.
      asGuest();
      expect(hasStaleSession(await page("variables-constants"))).toBe(true);
      await asUser(1);
      expect(hasStaleSession(await page("variables-constants"))).toBe(false);
    });

    it("lists the module's lessons at the end and, on phones, behind a button at the top", async () => {
      const { getLesson } = await import("@/content");
      const { pathForLesson } = await import("@/lib/routes");
      asGuest();
      const tree = await render();
      const lists = tree.elements.filter((props) => typeof props.testIdPrefix === "string");
      expect(lists.map((props) => props.testIdPrefix).sort()).toEqual(["link-outline-lesson-", "link-outline-top-"]);
      for (const list of lists) {
        expect(list.currentId).toBe("variables-constants");
        const lessons = list.lessons as { id: string }[];
        expect(lessons.length).toBeGreaterThan(1);
        expect(lessons.some((item) => item.id === "variables-constants")).toBe(true);
      }
      expect(tree.elements.some((props) => props["data-testid"] === "lesson-outline-toggle")).toBe(true);
      // The lesson is remembered for the header's Continue link.
      expect(tree.elements.some((props) => props.href === pathForLesson("variables-constants") && props.title === getLesson("variables-constants")!.title)).toBe(true);
    });

    it("marks the open lesson as the current page and ticks finished ones in the outline", async () => {
      const { ModuleOutlineList } = await import("@/components/lesson/module-outline");
      const tree = inspect(
        ModuleOutlineList({
          lessons: [
            { id: "a", title: "First" },
            { id: "b", title: "Second" },
          ],
          currentId: "b",
          completed: new Set(["a"]),
          testIdPrefix: "outline-",
        }),
      );
      const links = tree.elements.filter((props) => String(props["data-testid"] ?? "").startsWith("outline-"));
      expect(links.map((props) => props["aria-current"])).toEqual([undefined, "page"]);
      expect(tree.text).toContain(", completed");
    });

    it("numbers the outline from the course-wide number the module page uses", async () => {
      const { ModuleOutlineList } = await import("@/components/lesson/module-outline");
      const { firstLessonNumber } = await import("@/lib/routes");
      const { courseModules } = await import("@/content");
      const [first, second] = courseModules("python-foundations-v1");
      expect(firstLessonNumber("python-foundations-v1", first.id)).toBe(1);
      expect(firstLessonNumber("python-foundations-v1", second.id)).toBe(first.lessons.length + 1);
      const tree = inspect(
        ModuleOutlineList({
          lessons: [
            { id: "a", title: "First" },
            { id: "b", title: "Second" },
          ],
          currentId: "a",
          completed: new Set(),
          testIdPrefix: "outline-",
          firstNumber: 10,
        }),
      );
      expect(tree.text).toContain("10");
      expect(tree.text).toContain("11");
    });

    it("keeps the quiz-completed lesson content-only", async () => {
      await asUser(1);
      const tree = await render("first-program");
      expect(find(tree, "lessonId", "moduleLessonIds")).toBeUndefined();
    });

    it("gives the introductory lesson the same completion controls as every other lesson", async () => {
      await asUser(1);
      const tree = await render("what-is-python");
      expect(find(tree, "lessonId", "moduleLessonIds")).toMatchObject({ lessonId: "what-is-python", signedIn: true });
    });

    it("renders every lesson through the one generic renderer with no secret in its props", async () => {
      const { LESSONS } = await import("@/content");
      const { readdirSync, readFileSync } = await import("node:fs");
      const { splitLesson } = await import("../script/lesson-public.mjs");
      // Every authored secret, not only the revealable allowlist in lesson-secrets.json.
      const authored = (id: string) => splitLesson(JSON.parse(readFileSync(`content/lessons/${id}.json`, "utf8"))).secrets as Record<string, unknown>;
      // Like verify-client-secrets: a secret that authored public text repeats (a starter-code comment) is not a leak.
      const publicText = readdirSync("src/content/lessons-public").map((name) => readFileSync(`src/content/lessons-public/${name}`, "utf8")).join("\n");
      asGuest();
      for (const lesson of LESSONS) {
        const tree = await render(lesson.id);
        const props = find(tree, "lesson", "enriched");
        expect(props, lesson.id).toMatchObject({ signedIn: false });
        const serialized = JSON.stringify(props);
        for (const [path, value] of Object.entries(authored(lesson.id))) {
          for (const text of [value].flat()) {
            if (typeof text !== "string" || text.length < 12) continue;
            const escaped = JSON.stringify(text).slice(1, -1);
            if (!publicText.includes(escaped)) expect(serialized.includes(escaped), `${lesson.id} ${path}`).toBe(false);
          }
        }
      }
    });

    it("answers an unknown lesson with not-found", async () => {
      asGuest();
      await expect(render("no-such-lesson")).rejects.toThrow("NOT_FOUND");
    });
  });

  describe("/files", () => {
    const render = async () => {
      const { default: FilesPage } = await import("@/app/files/page");
      return inspect(await FilesPage());
    };

    it("shows a guest what the Drive is, with sign-in that keeps the destination (plan V4)", async () => {
      asGuest();
      const tree = await render();
      expect(tree.text).toContain("/signin?next=%2Ffiles");
      expect(tree.text).not.toContain("storage-meter");
    });

    it("redirects an invalid or expired session cookie with the session-expired reason", async () => {
      asStaleCookie();
      await expect(render()).rejects.toThrow("REDIRECT:/signin?next=%2Ffiles&reason=session-expired");
    });

    it("shows a signed-in learner only their own files and never another learner's private files", async () => {
      const files = await import("@/db/queries/files");
      await files.insertFile({ userId: 1, name: "private-notes.py", size: 4, mimeType: "text/plain", storageKey: "smoke/private-notes", kind: "code" });
      await asUser(1);
      const owner = await render();
      expect(owner.text).toContain("PyLabs Drive");
      expect(owner.text).toContain("storage-meter");
      expect(owner.text).toContain("shared-with-me");
      const ownerList = find(owner, "files", "emptyBody") as { files: { name: string }[] };
      expect(ownerList.files.map((file) => file.name)).toEqual(["private-notes.py"]);

      await asUser(2);
      const other = await render();
      expect((find(other, "files", "emptyBody") as { files: unknown[] }).files).toEqual([]);
      expect(other.text).not.toContain("private-notes.py");
    });
  });

  describe("/account", () => {
    const render = async () => {
      const { default: AccountPage } = await import("@/app/account/page");
      return inspect(await AccountPage({ searchParams: Promise.resolve({}) }));
    };

    it("redirects a guest to sign-in with the destination preserved", async () => {
      asGuest();
      await expect(render()).rejects.toThrow("REDIRECT:/signin?next=%2Faccount");
    });

    it("renders profile and sign-out controls for a signed-in learner", async () => {
      await asUser(1);
      const tree = await render();
      expect(tree.text).toContain("Account & Profile");
      expect(tree.text).toContain("text-account-name");
      expect(tree.text).toContain("button-account-signout");
      expect(tree.text).toContain("account-stats");
      expect(tree.text).toContain("Ways back in");
    });
  });

  describe("/xp", () => {
    const render = async () => {
      const { default: XpPage } = await import("@/app/xp/page");
      return inspect(await XpPage());
    };

    it("shows the XP guide and a sign-in prompt, not personal XP, to a guest", async () => {
      asGuest();
      const tree = await render();
      expect(tree.text).toContain("XP and level");
      expect(tree.text).toContain("Sign in to earn XP for verified results");
      expect(tree.text).toContain("Course final pass (80% or more)");
      expect(tree.elements.some((props) => props.href === "/signin?next=%2Fxp")).toBe(true);
      for (const testId of ["xp-stats", "xp-history"]) {
        expect(tree.elements.some((props) => props["data-testid"] === testId), testId).toBe(false);
      }
      expect(find(tree, "badges")).toBeUndefined();
    });

    it("shows a signed-in learner their level, standing, badges and ledger history", async () => {
      await asUser(1);
      const tree = await render();
      expect(tree.text).toMatch(/Level \d+/);
      expect(tree.text).toContain("Season rank");
      expect(tree.text).toContain("XP history");
      expect(tree.elements.some((props) => props["data-testid"] === "xp-stats")).toBe(true);
      expect(find(tree, "badges")).toMatchObject({ badges: expect.any(Array) });
      expect(typeof (find(tree, "xp") as { xp: unknown } | undefined)?.xp).toBe("number");
      expect(tree.text).not.toContain("Sign in to earn XP for verified results");
    });
  });

  describe("/reference and /cheatsheets (R5)", () => {
    it("renders the library, a group and an entry with its signature window", async () => {
      const { REFERENCE } = await import("@/content");
      const group = REFERENCE[0]!;
      const entry = group.entries[0]!;
      asGuest();
      const { default: ReferencePage } = await import("@/app/reference/page");
      const library = inspect(ReferencePage());
      // The heading breaks before "by group" from lg.
      expect(library.text).toContain("Browse");
      expect(library.text).toContain("by group");
      expect(library.text).toContain("input-search");

      const { default: GroupPage } = await import("@/app/reference/[category]/page");
      const groupTree = inspect(await GroupPage({ params: Promise.resolve({ category: group.category }) }));
      expect(groupTree.text).toContain(`link-reference-${entry.id}`);
      await expect(GroupPage({ params: Promise.resolve({ category: "no-such-group" }) })).rejects.toThrow("NOT_FOUND");

      const { default: EntryPage } = await import("@/app/reference/[category]/[id]/page");
      const entryTree = inspect(await EntryPage({ params: Promise.resolve({ category: group.category, id: entry.id }) }));
      expect(find(entryTree, "file", "lines")).toMatchObject({ file: "signature", lines: [entry.signature] });
      expect(find(entryTree, "kind", "initialSaved")).toBeUndefined();
      await expect(EntryPage({ params: Promise.resolve({ category: "no-such-group", id: entry.id }) })).rejects.toThrow("NOT_FOUND");
    });

    it("lists every cheat sheet and links each sheet section from its hero", async () => {
      const { CHEATSHEETS } = await import("@/content");
      const sheet = CHEATSHEETS[0]!;
      asGuest();
      const { default: CheatSheetsPage } = await import("@/app/cheatsheets/(index)/page");
      const { pathForCheatSheet } = await import("@/lib/routes");
      const list = inspect(CheatSheetsPage());
      for (const item of CHEATSHEETS) expect(list.elements.some((props) => props.href === pathForCheatSheet(item.moduleId)), item.moduleId).toBe(true);
      expect(pathForCheatSheet(sheet.moduleId)).toMatch(/^\/cheatsheets\/[a-z-]+\/[a-z-]+$/);

      const { default: CheatSheetPage } = await import("@/app/cheatsheets/[course]/[module]/page");
      const tree = inspect(await CheatSheetPage({ params: Promise.resolve(await moduleSegments(sheet.moduleId)) }));
      expect(tree.text).toContain(sheet.title);
      const anchors = tree.elements.filter((props) => typeof props.href === "string" && (props.href as string).startsWith("#sheet-"));
      expect(anchors).toHaveLength(sheet.sections.length);
      // WP-16: the sheet leads on to the module's flashcards and exam.
      expect(tree.elements.some((props) => props["data-testid"] === "link-sheet-flashcards" && String(props.href).startsWith("/flashcards?deck="))).toBe(true);
      expect(tree.elements.some((props) => props["data-testid"] === "link-sheet-exam" && String(props.href).endsWith("/exam"))).toBe(true);
      await expect(CheatSheetPage({ params: Promise.resolve({ course: "python-foundations", module: "no-such-sheet" }) })).rejects.toThrow("NOT_FOUND");
    });
  });

  describe("/signin, /signup and /forgot (R5)", () => {
    it("give a guest the form first and its Run it side column", async () => {
      const { default: SignInPage } = await import("@/app/signin/page");
      const { default: SignUpPage } = await import("@/app/signup/page");
      const { default: ForgotPage } = await import("@/app/forgot/page");
      asGuest();
      const signin = inspect(await SignInPage({ searchParams: Promise.resolve({ reset: "1" }) }));
      expect(find(signin, "mode", "action")).toMatchObject({ mode: "signin" });
      expect(signin.text).toContain("text-reset-done");
      const signup = inspect(await SignUpPage({ searchParams: Promise.resolve({}) }));
      expect(find(signup, "mode", "action")).toMatchObject({ mode: "signup" });
      expect(find(signup, "variant")).toMatchObject({ variant: "aside" });
      inspect(await ForgotPage());
    });

    it("send a signed-in learner on, except for a re-authentication", async () => {
      const { default: SignInPage } = await import("@/app/signin/page");
      const { default: SignUpPage } = await import("@/app/signup/page");
      const { default: ForgotPage } = await import("@/app/forgot/page");
      await asUser(1);
      await expect(SignInPage({ searchParams: Promise.resolve({}) })).rejects.toThrow("REDIRECT:/dashboard");
      await expect(SignUpPage({ searchParams: Promise.resolve({}) })).rejects.toThrow("REDIRECT:/dashboard");
      await expect(ForgotPage()).rejects.toThrow("REDIRECT:/account");
      const again = inspect(await SignInPage({ searchParams: Promise.resolve({ reason: "reauthenticate" }) }));
      expect(again.text).toContain("Confirm your sign-in again");
    });
  });

  describe("/notes (R5)", () => {
    it("shows a guest what notes are, with a sign-in link back here (gate G6)", async () => {
      const { default: NotesPage } = await import("@/app/notes/page");
      asGuest();
      // The page returns its guest view as one element; render that function once to see inside it.
      const guest = (await NotesPage()) as { type: (props: unknown) => unknown; props: unknown };
      const tree = inspect(guest.type(guest.props));
      expect(tree.text).toContain("Your notes");
      expect(tree.elements.some((props) => props.href === "/signin?next=%2Fnotes")).toBe(true);
      expect(tree.elements.some((props) => props.href === "/signup?next=%2Fnotes")).toBe(true);
    });

    it("shows a learner their notebook", async () => {
      const { default: NotesPage } = await import("@/app/notes/page");
      await asUser(1);
      const notes = inspect(await NotesPage());
      expect(notes.text).toContain("notes-count");
      expect(find(notes, "notes")).toMatchObject({ notes: expect.any(Array) });
    });
  });

  describe("/review and /flashcards (R5)", () => {
    it("shows a guest the sign-in prompt and a learner the due panel and the box ladder", async () => {
      const { default: ReviewPage } = await import("@/app/review/page");
      asGuest();
      expect(JSON.stringify(inspect(await ReviewPage()))).toContain("/signin?next=%2Freview");
      asStaleCookie();
      await expect(ReviewPage()).rejects.toThrow("REDIRECT:/signin?next=%2Freview&reason=session-expired");
      await asUser(1);
      const tree = inspect(await ReviewPage());
      expect(tree.text).toContain("Spaced memory review");
      expect(tree.text).toContain("review-due-panel");
      expect(tree.text).toContain("review-boxes");
      expect(find(tree, "stats", "label")).toMatchObject({ label: "Review statistics" });
    });

    it("gives a guest every module deck without answer keys", async () => {
      const { default: FlashcardsPage } = await import("@/app/flashcards/page");
      const { MODULES } = await import("@/content");
      asGuest();
      const tree = inspect(await FlashcardsPage());
      expect(tree.text).toContain("flashcards-keys");
      const deck = find(tree, "decks", "signedIn") as { decks: { id: string; questions: Record<string, unknown>[] }[]; signedIn: boolean };
      expect(deck.signedIn).toBe(false);
      // One deck per module, then the Python words deck (plan T14).
      expect(deck.decks.map((item) => item.id)).toEqual([...MODULES.map((item) => item.id), "words"]);
      for (const question of deck.decks.flatMap((item) => item.questions)) expect(question).not.toHaveProperty("answer");
    });

    it("opens the deck a warm-up link names, and ignores an unknown one", async () => {
      const { default: FlashcardsPage } = await import("@/app/flashcards/page");
      const { MODULES } = await import("@/content");
      asGuest();
      const opened = find(inspect(await FlashcardsPage({ searchParams: Promise.resolve({ deck: MODULES[1].id }) })), "decks", "signedIn") as { initialDeckId?: string };
      expect(opened.initialDeckId).toBe(MODULES[1].id);
      const listed = find(inspect(await FlashcardsPage({ searchParams: Promise.resolve({ deck: ["a", "b"] }) })), "decks", "signedIn") as { initialDeckId?: string };
      expect(listed.initialDeckId).toBeUndefined();
    });
  });

  describe("/search (R5)", () => {
    const render = async (q?: string) => {
      const { default: SearchPage } = await import("@/app/search/page");
      return inspect(await SearchPage({ searchParams: Promise.resolve(q === undefined ? {} : { q }) }));
    };

    it("starts empty, then groups matches into result windows", async () => {
      asGuest();
      const empty = await render();
      expect(empty.text).toContain("Start with a topic");
      expect(empty.text).not.toContain("search-results");

      const found = await render("append");
      expect(found.text).toContain("search-results");
      expect(found.text).toMatch(/\d+\s+result/);
    });

    it("answers a query with no match", async () => {
      asGuest();
      expect((await render("zzzqqqxxnothing")).text).toContain("No matches found");
    });
  });

  describe("/playground (R5)", () => {
    it("gives a guest the editor with no user and the shortcut pills, and ignores a file id", async () => {
      const { default: PlaygroundPage } = await import("@/app/playground/page");
      asGuest();
      const tree = inspect(await PlaygroundPage({ searchParams: Promise.resolve({ fileId: "1" }) }));
      expect(tree.text).toContain("input() asks in the output pane");
      // The examples come before the editor (owner 2026-12-20).
      expect(tree.text.indexOf("Start from an example")).toBeGreaterThan(-1);
      expect(tree.text).toContain("playground-keys");
      expect(find(tree, "user", "initialFile")).toMatchObject({ user: null, initialFile: undefined });
    });

    it("gives the editor a new key for each example, so a link from one example to another loads its code", async () => {
      const { default: PlaygroundPage } = await import("@/app/playground/page");
      asGuest();
      // The editor element is the one that receives initialSnippet; its React key decides whether it remounts.
      const editorKey = async (template?: string) => {
        const page = (await PlaygroundPage({ searchParams: Promise.resolve(template ? { template } : {}) })) as {
          props: { children: { key: string | null; props: Record<string, unknown> }[] };
        };
        return page.props.children.find((child) => child && typeof child === "object" && "initialSnippet" in (child.props ?? {}))?.key;
      };
      const star = await editorKey("turtle-star");
      const chart = await editorKey("matplotlib-chart");
      const blank = await editorKey();
      expect(star).toBeTruthy();
      expect(new Set([star, chart, blank]).size).toBe(3);
    });
  });

  describe("/contact", () => {
    it("gives the owner's email address as a mailto link, with no WhatsApp", async () => {
      const { default: ContactPage } = await import("@/app/contact/page");
      const tree = inspect(ContactPage());
      expect(tree.elements.some((props) => props.href === "mailto:mhasancy@gmail.com")).toBe(true);
      expect(tree.text).not.toContain("wa.me");
    });
  });

  describe("/achievements (R5)", () => {
    const render = async () => {
      const { default: AchievementsPage } = await import("@/app/achievements/page");
      return inspect(await AchievementsPage());
    };

    it("shows a guest the catalogue with a sign-in pill and no personal panel", async () => {
      asGuest();
      const tree = await render();
      expect(tree.text).toContain("Milestones worth keeping");
      expect(tree.text).toContain("carry no XP");
      expect(tree.elements.some((props) => props.href === "/signin?next=/achievements")).toBe(true);
      expect(tree.text).not.toContain("achievements-panel");
    });

    it("shows a signed-in learner their earned count and summary strip", async () => {
      await asUser(1);
      const tree = await render();
      expect(tree.text).toContain("Achievements");
      expect(tree.text).toContain("achievements-panel");
      expect(tree.text).toContain("in progress");
    });
  });

  describe("/certificates (R5, one per course since 2.0)", () => {
    const course = async (courseId: string) => ({ params: Promise.resolve(await courseSegments(courseId)) });

    it("shows a guest the three certificates and what each takes, and sends a guest on a course page to sign in (gate G6)", async () => {
      const { default: CertificatesPage } = await import("@/app/certificates/page");
      const { default: CertificatePage } = await import("@/app/certificates/[course]/page");
      asGuest();
      const guest = (await CertificatesPage()) as { type: (props: unknown) => unknown; props: unknown };
      const tree = inspect(guest.type(guest.props));
      expect(tree.elements.some((props) => props["data-testid"] === "certificate-preview")).toBe(true);
      for (const name of ["Python Foundations", "Practical Python", "Python in Depth"]) expect(tree.text).toContain(name);
      expect(tree.elements.some((props) => props.href === "/signin?next=%2Fcertificates")).toBe(true);
      expect(tree.elements.some((props) => props.href === "/certificate/verify")).toBe(true);
      await expect(CertificatePage(await course("python-foundations-v1"))).rejects.toThrow("REDIRECT:/signin?next=%2Fcertificates%2Fpython-foundations");
    });

    it("lists every course's certificate state", async () => {
      const { default: CertificatesPage } = await import("@/app/certificates/page");
      await asUser(2);
      const { courseSlug } = await import("@/lib/course-url");
      const tree = inspect(await CertificatesPage());
      for (const id of ["python-foundations-v1", "practical-python-v1", "python-in-depth-v1"]) {
        expect(tree.elements.some((props) => props.href === `/certificates/${courseSlug(id)}`)).toBe(true);
      }
      // Nothing is completed yet, and the page says so.
      expect(tree.text).toContain("Not started");
      expect(tree.text).not.toContain("In progress");
      expect(tree.text).not.toContain("Locked");
    });

    it("is a 404 for an unknown or removed course", async () => {
      const { default: CertificatePage } = await import("@/app/certificates/[course]/page");
      await asUser(2);
      await expect(CertificatePage(await course("python-from-scratch-v1"))).rejects.toThrow("NOT_FOUND");
    });

    it("shows a learner without a certificate the checks still to pass", async () => {
      const { default: CertificatePage } = await import("@/app/certificates/[course]/page");
      await asUser(2);
      const tree = inspect(await CertificatePage(await course("python-foundations-v1")));
      expect(tree.text).toContain("Keep going");
      expect(tree.text).toContain("certificate-checks");
      expect(tree.text).toContain("button-take-final-exam");
      expect(tree.text).not.toContain("button-print-certificate");
    });

    it("sends a well-formed lookup to its record and flags a malformed one", async () => {
      const { default: VerifyLookup } = await import("@/app/certificate/verify/page");
      asGuest();
      const id = "12345678-1234-4234-8234-123456789abc";
      await expect(VerifyLookup({ searchParams: Promise.resolve({ id }) })).rejects.toThrow(`REDIRECT:/certificate/verify/${id}`);
      const tree = inspect(await VerifyLookup({ searchParams: Promise.resolve({ id: "nope" }) }));
      expect(tree.text).toContain("Verify a certificate");
      expect(tree.text).toContain("Enter a valid verification ID.");
    });

    it("answers an unknown verification id as not valid, with no record fields", async () => {
      const { default: VerifyPage } = await import("@/app/certificate/verify/[id]/page");
      asGuest();
      const tree = inspect(await VerifyPage({ params: Promise.resolve({ id: "00000000-0000-4000-8000-000000000000" }) }));
      expect(tree.text).toContain("Certificate is not valid");
      expect(tree.text).toContain("No matching valid issuance record was found.");
      expect(tree.text).not.toContain("Recipient");
    });
  });

  // The /labs page renders LabHub, so the hub is called directly to see its links.
  const renderLabHub = async (kind?: string) => {
    const { LabHub } = await import("@/components/lab/lab-hub");
    return inspect(await LabHub({ kindParam: kind }));
  };
  const labOf = async (lessonId: string) => (await import("@/lib/routes")).pathForLessonLab(lessonId);

  describe("/labs", () => {
    const render = renderLabHub;

    it("renders the hub from the page with the kind it was given", async () => {
      const { default: LabsPage } = await import("@/app/labs/page");
      const tree = inspect(await LabsPage({ searchParams: Promise.resolve({ kind: "trace" }) }));
      expect(find(tree, "kindParam")).toMatchObject({ kindParam: "trace" });
    });

    it("tells a guest that Lesson Labs work without an ID and what an ID adds (B-27)", async () => {
      asGuest();
      const tree = await render();
      expect(tree.text).toContain("Sign in to keep your Lab progress");
      expect(tree.text).toContain("Every Lesson Lab task works without an ID");
      expect(tree.text).not.toContain("Lab tasks need a free ID");
      expect(tree.text).toContain("earns no XP");
      expect(find(tree, "href")).toBeDefined();
      expect(tree.elements.some((props) => props.href === "/signup?next=%2Flabs")).toBe(true);
    });

    it("links other practice tools at the bottom of the hub", async () => {
      asGuest();
      const tree = await render();
      expect(tree.text).toContain("Other ways to practise");
      expect(tree.elements.some((props) => props.href === "/flashcards")).toBe(true);
      expect(tree.elements.some((props) => props.href === "/review")).toBe(true);
    });

    it("shows personal pass counts and module Lab links to a signed-in learner", async () => {
      const { MODULES, STATS, exerciseIdsForModule } = await import("@/content");
      const total = MODULES.flatMap(exerciseIdsForModule).length + STATS.labTasks;
      await asUser(1);
      const tree = await render();
      expect(tree.text).toContain(`0/${total}`);
      expect(tree.text).toContain("You have done");
      const forLoop = await labOf("for-loop");
      expect(tree.elements.some((props) => props.href === forLoop)).toBe(true);
      expect(tree.text).not.toContain("Sign in to keep your Lab progress");
      const { pathForModuleLab } = await import("@/lib/routes");
      expect(tree.elements.some((props) => props.href === pathForModuleLab(MODULES[0].id))).toBe(true);
      expect(tree.elements.some((props) => typeof props.href === "string" && props.href.startsWith("/practice"))).toBe(false);
    });
  });

  describe("/labs kind filter", () => {
    const render = renderLabHub;

    it("lists only lessons with that task kind and marks the active filter", async () => {
      asGuest();
      const tree = await render("trace");
      const forLoop = await labOf("for-loop");
      expect(tree.elements.some((props) => props.href === forLoop)).toBe(true);
      // introspection was outside the three course plans and is deleted in 2.0.
      expect(tree.elements.some((props) => typeof props.href === "string" && props.href.endsWith("/introspection"))).toBe(false);
      expect(tree.elements.some((props) => props.href === "/labs?kind=trace" && props["aria-current"] === "page")).toBe(true);
    });

    it("ignores an unknown kind", async () => {
      asGuest();
      const tree = await render("<script>");
      const lists = await labOf("lists");
      expect(tree.elements.some((props) => props.href === "/labs" && props["aria-current"] === "page")).toBe(true);
      expect(tree.elements.some((props) => props.href === lists)).toBe(true);
    });
  });

  describe("/quizzes kind filter", () => {
    const render = async (kind?: string) => {
      const { QuizHub } = await import("@/components/quizzes/quiz-hub");
      return inspect(await QuizHub({ kindParam: kind }));
    };
    // Signed out too, a row opens its quiz: the page there asks to sign in, once.
    // A merged lesson has no quiz page of its own, so it maps to a path no row links.
    let quizOf: (lessonId: string) => string;
    beforeAll(async () => {
      const { getLesson } = await import("@/content");
      const { pathForLessonQuiz } = await import("@/lib/routes");
      quizOf = (lessonId) => (getLesson(lessonId) ? pathForLessonQuiz(lessonId) : `/quizzes/merged/${lessonId}`);
    });

    it("lists only lessons whose quiz has that kind and marks the active filter", async () => {
      asGuest();
      const tree = await render("order-lines");
      expect(tree.elements.some((props) => props.href === quizOf("for-loop"))).toBe(true);
      expect(tree.elements.some((props) => props.href === quizOf("lists"))).toBe(true);
      // syntax-comments merged into first-program in 2.0 and has no quiz of its own.
      expect(tree.elements.some((props) => props.href === quizOf("syntax-comments"))).toBe(false);
      expect(tree.elements.some((props) => props.href === "/quizzes?kind=order-lines#lesson-quizzes" && props["aria-current"] === "page")).toBe(true);
      expect(tree.text).toContain("Move the lines into the order that makes a working program.");
    });

    it("lists every lesson quiz without a filter and ignores an unknown kind", async () => {
      asGuest();
      for (const kind of [undefined, "<script>"]) {
        const tree = await render(kind);
        expect(tree.elements.some((props) => props.href === "/quizzes#lesson-quizzes" && props["aria-current"] === "page")).toBe(true);
        expect(tree.elements.some((props) => props.href === quizOf("first-program"))).toBe(true);
      }
    });

    it("offers jump links to each part of the long hub page", async () => {
      asGuest();
      const tree = await render(undefined);
      for (const href of ["#lesson-quizzes", "#module-exams", "#final-exams"]) {
        expect(tree.elements.some((props) => props.href === href)).toBe(true);
      }
      expect(tree.elements.some((props) => props.id === "module-exams")).toBe(true);
      expect(tree.elements.some((props) => props.id === "final-exams")).toBe(true);
    });

    it("puts lesson quizzes first and final exams last", async () => {
      asGuest();
      const tree = await render(undefined);
      const at = (id: string) => tree.elements.findIndex((props) => props.id === id);
      expect(at("lesson-quizzes")).toBeGreaterThan(-1);
      expect(at("lesson-quizzes")).toBeLessThan(at("module-exams"));
      expect(at("module-exams")).toBeLessThan(at("final-exams"));
    });

    it("lists the placement exams before the finals, and counts finals passed per course (B-28)", async () => {
      asGuest();
      const tree = await render(undefined);
      const at = (id: string) => tree.elements.findIndex((props) => props.id === id);
      expect(at("placement-exams")).toBeGreaterThan(at("module-exams"));
      expect(at("placement-exams")).toBeLessThan(at("final-exams"));
      expect(tree.elements.some((props) => props.href === "/quizzes/python-foundations/placement-exam")).toBe(true);
      expect(tree.elements.some((props) => props.href === "/quizzes/practical-python/placement-exam")).toBe(true);
      // Nothing builds on Python in Depth, so it has no placement exam.
      expect(tree.elements.some((props) => props.href === "/quizzes/python-in-depth/placement-exam")).toBe(false);
      expect(tree.elements.some((props) => props.href === "#placement-exams")).toBe(true);
    });
  });

  describe("/labs/[course]/[module]/[lesson]", () => {
    const render = async (lessonId: string) => {
      const { default: LessonLabPage } = await import("@/app/labs/[course]/[module]/[lesson]/page");
      return inspect(await LessonLabPage({ params: Promise.resolve(await lessonSegments(lessonId)) }));
    };

    it("lets a guest try the tasks, offers sign-in for progress, and puts no answers in the props", async () => {
      asGuest();
      const tree = await render("lists");
      expect(tree.text).toContain("Try every task below without an account.");
      const lab = find(tree, "tasks", "signedIn") as { tasks: Record<string, unknown>[]; signedIn: boolean };
      expect(lab.signedIn).toBe(false);
      expect(lab.tasks.map((task) => task.kind)).toEqual(["predict", "write", "complete", "fix", "trace", "refactor", "challenge"]);
      const predict = lab.tasks[0];
      expect(predict.progressId).toBe("lab:lists:append-vs-plus");
      expect(predict).not.toHaveProperty("expectedOutput");
      for (const task of lab.tasks) {
        expect(task).not.toHaveProperty("solution");
        expect(task).not.toHaveProperty("hints");
      }
    });

    it("sends a trace task's columns and row count, never its rows", async () => {
      await asUser(1);
      const tree = await render("for-loop");
      const lab = find(tree, "tasks", "signedIn") as { tasks: Record<string, unknown>[] };
      const trace = lab.tasks.find((task) => task.kind === "trace")!;
      expect(trace.trace).toEqual({ columns: ["i", "total"], rowCount: 6 });
      expect(JSON.stringify(lab.tasks)).not.toContain('"rows"');
    });

    it("sends a merged lesson to the lesson that absorbed it and is a 404 for an unknown one", async () => {
      const { default: LessonLabPage } = await import("@/app/labs/[course]/[module]/[lesson]/page");
      const page = (lesson: string) => LessonLabPage({ params: Promise.resolve({ course: "python-foundations", module: "basics", lesson }) });
      asGuest();
      await expect(page("syntax-comments")).rejects.toThrow(`REDIRECT:${await labOf("first-program")}`);
      await expect(page("no-such-lesson")).rejects.toThrow("NOT_FOUND");
    });
  });

  describe("/labs/[course]/[module]", () => {
    const render = async (moduleId: string) => {
      const { default: ModuleLabPage } = await import("@/app/labs/[course]/[module]/page");
      const segments = moduleId === "no-such-module" ? { course: "python-foundations", module: moduleId } : await moduleSegments(moduleId);
      return inspect(await ModuleLabPage({ params: Promise.resolve(segments) }));
    };

    it("asks a guest to sign in and returns them to the new path", async () => {
      asGuest();
      const tree = await render("basics");
      expect(tree.text).toContain("Sign in to use this Lab");
      // SignInPrompt builds /signin?next=<next> from this prop.
      expect(tree.elements.some((props) => props.testId === "lab-signin" && props.next === "/labs/python-foundations/basics")).toBe(true);
    });

    it("is a 404 for an unknown module", async () => {
      asGuest();
      await expect(render("no-such-module")).rejects.toThrow("NOT_FOUND");
    });
  });

  describe("/courses", () => {
    const render = async () => {
      const { default: CoursesPage } = await import("@/app/courses/page");
      return inspect(await CoursesPage());
    };

    it("lists the three courses with their prerequisites", async () => {
      asGuest();
      const tree = await render();
      for (const name of ["Python Foundations", "Practical Python", "Python in Depth"]) {
        expect(tree.text).toContain(name);
      }
      expect(tree.text).not.toContain("Python from scratch");
      const summaries = tree.elements
        .map((props) => props.summary as { course: { id: string }; availability: string; href?: string } | undefined)
        .filter((summary): summary is { course: { id: string }; availability: string; href?: string } => Boolean(summary));
      expect(summaries.map((summary) => [summary.course.id, summary.availability, summary.href])).toEqual([
        ["python-foundations-v1", "open", "/courses/python-foundations"],
        ["practical-python-v1", "open", "/courses/practical-python"],
        ["python-in-depth-v1", "open", "/courses/python-in-depth"],
      ]);
    });

    it("links both placement exams, one for each course something builds on (WP-12)", async () => {
      asGuest();
      const tree = await render();
      expect(tree.elements.some((props) => props.href === "/quizzes/python-foundations/placement-exam")).toBe(true);
      expect(tree.elements.some((props) => props["data-testid"] === "link-courses-placement-2" && props.href === "/quizzes/practical-python/placement-exam")).toBe(true);
    });
  });

  describe("/courses/[course]", () => {
    const render = async (courseId: string) => {
      const { default: CoursePage } = await import("@/app/courses/[course]/page");
      return inspect(await CoursePage({ params: Promise.resolve(await courseSegments(courseId)) }));
    };

    it.each(["python-foundations-v1", "practical-python-v1", "python-in-depth-v1"])("shows %s's modules, Labs, final exam and certificate to a guest", async (courseId) => {
      const { courseModules, getCourse } = await import("@/content");
      const { courseSlug } = await import("@/lib/course-url");
      asGuest();
      const tree = await render(courseId);
      expect(tree.text).toContain(getCourse(courseId)!.name);
      expect(tree.text).toContain("Sign in to track");
      expect(tree.text).toContain("free certificate");
      const slug = courseSlug(courseId);
      for (const courseModule of courseModules(courseId)) {
        expect(tree.elements.some((props) => props.href === `/courses/${slug}/${courseModule.id}`)).toBe(true);
      }
      expect(tree.elements.some((props) => props.href === `/quizzes/${slug}/final-exam`)).toBe(true);
      expect(tree.elements.some((props) => props.href === `/certificates/${slug}`)).toBe(true);
      const crumbs = tree.elements.find((props) => Array.isArray(props.items))?.items as { href?: string }[];
      expect(crumbs[0].href).toBe("/courses");
    });

    it("shows progress and an in-progress certificate state to a signed-in learner", async () => {
      await asUser(1);
      const tree = await render("python-foundations-v1");
      expect(tree.text).toContain("Your progress");
      expect(tree.text).toContain("Not started");
    });

    it.each(["python-from-scratch-v1", "no-such-course"])(
      "is a 404 for the removed or unknown id %s",
      async (courseId) => {
        asGuest();
        await expect(render(courseId)).rejects.toThrow("NOT_FOUND");
      },
    );

    it("prebuilds only released course ids", async () => {
      const page = await import("@/app/courses/[course]/page");
      expect(page.dynamicParams).toBe(false);
      expect(page.generateStaticParams()).toEqual([
        { course: "python-foundations" },
        { course: "practical-python" },
        { course: "python-in-depth" },
      ]);
    });
  });

  describe("/quizzes/[course]/final-exam", () => {
    const render = async (courseId: string) => {
      const { default: FinalExamPage } = await import("@/app/quizzes/[course]/final-exam/page");
      return inspect(await FinalExamPage({ params: Promise.resolve(await courseSegments(courseId)) }));
    };

    it("targets the course final and asks a guest to sign in", async () => {
      asGuest();
      const tree = await render("practical-python-v1");
      const runner = tree.elements.find((props) => props.scope === "final" && "targetId" in props)!;
      expect(runner).toMatchObject({ targetId: "practical-python-v1", signedIn: false, signInHref: "/signin?next=%2Fquizzes%2Fpractical-python%2Ffinal-exam" });
      expect(tree.text).toContain("Practical Python");
    });

    it("opens the final to a signed-in learner with no prerequisite or progress", async () => {
      await asUser(1);
      const tree = await render("python-in-depth-v1");
      const runner = tree.elements.find((props) => props.scope === "final" && "targetId" in props)!;
      expect(runner).toMatchObject({ signedIn: true });
      expect(runner).not.toHaveProperty("locked");
    });

    it("is a 404 for a removed or unknown course", async () => {
      asGuest();
      await expect(render("python-from-scratch-v1")).rejects.toThrow("NOT_FOUND");
      await expect(render("all")).rejects.toThrow("NOT_FOUND");
    });
  });

  describe("/dashboard", () => {
    const render = async () => {
      const { default: DashboardPage } = await import("@/app/dashboard/page");
      return inspect(await DashboardPage());
    };

    it("sends a guest to sign in", async () => {
      asGuest();
      await expect(render()).rejects.toThrow(/REDIRECT/);
    });

    it("shows a learner the next lesson, the day's cards and every module", async () => {
      const { MODULES } = await import("@/content");
      await asUser(1);
      const tree = await render();
      // Learner 1 has done nothing yet, so nobody is welcomed back.
      expect(tree.text).toContain("Welcome,");
      expect(tree.text).toContain("Start your first lesson");
      // A learner with nothing yet gets the first lesson, not a warm-up.
      expect(tree.elements.some((props) => props["data-testid"] === "card-warm-up")).toBe(false);
      expect(tree.text).toContain("Season rank");
      expect(tree.elements.some((props) => props.href === "/xp" && props["data-testid"] === "dashboard-level")).toBe(true);
      for (const testId of ["dashboard-next", "card-daily-goal", "card-review-due", "card-weak-areas", "link-header-notes", "link-header-certificate", "link-header-leaderboard"]) {
        expect(tree.elements.some((props) => props["data-testid"] === testId), testId).toBe(true);
      }
      const { pathForModule } = await import("@/lib/routes");
      for (const courseModule of MODULES) {
        expect(tree.elements.some((props) => props.href === pathForModule(courseModule.id))).toBe(true);
      }
    });
  });

  describe("/leaderboard", () => {
    const render = async (params: Record<string, string> = {}) => {
      const { default: LeaderboardPage } = await import("@/app/leaderboard/page");
      return inspect(await LeaderboardPage({ searchParams: Promise.resolve(params) }));
    };
    const COURSE = "python-foundations-v1";

    it("opens a guest on the current season across all courses, with course tabs and no personal panel", async () => {
      const { currentSeason } = await import("@/lib/xp/seasons");
      asGuest();
      const tree = await render();
      expect(tree.text).toContain("Leaderboard");
      expect(tree.text).toContain("Season XP from verified learning");
      expect(tree.text).not.toContain("Season board");
      const board = tree.elements.some((props) => props["data-testid"] === "leaderboard-refresh-note");
      expect(board || tree.text.includes("No learners on this board yet")).toBe(true);
      expect(tree.elements.some((props) => props["data-testid"] === "leaderboard-you")).toBe(false);
      expect(tree.elements.some((props) => props.href === "/leaderboard" && props["aria-current"] === "page")).toBe(true);
      expect(tree.elements.some((props) => props.href === `/leaderboard?course=${COURSE}`)).toBe(true);
      const picker = find(tree, "options", "value") as { value: string; options: { value: string; href: string }[] };
      expect(picker.value).toBe(currentSeason().id);
      expect(picker.options.at(-1)).toMatchObject({ value: "all-time", href: "/leaderboard?season=all-time" });
    });

    it("shows a course board with its tab current", async () => {
      asGuest();
      const tree = await render({ course: COURSE });
      expect(tree.elements.some((props) => props.href === `/leaderboard?course=${COURSE}` && props["aria-current"] === "page")).toBe(true);
    });

    it("shows the all-time board without course tabs", async () => {
      asGuest();
      const tree = await render({ season: "all-time", course: COURSE });
      expect(tree.text).toContain("All time");
      expect(tree.elements.some((props) => props["data-testid"] === "leaderboard-courses-note")).toBe(true);
      expect(tree.elements.some((props) => props["data-testid"] === "leaderboard-courses")).toBe(false);
    });

    it("gives a signed-in learner their rank and XP for the picked board", async () => {
      await asUser(1);
      const season = await render();
      expect(season.text).toContain("Your rank");
      expect(season.text).toContain("Your season XP");
      const allTime = await render({ season: "all-time" });
      expect(allTime.text).toContain("Your lifetime XP");
    });
  });

  describe("/courses/[course]/[module]", () => {
    const render = async (id: string) => {
      const { default: ModulePage } = await import("@/app/courses/[course]/[module]/page");
      const segments = id === "no-such-module" ? { course: "python-foundations", module: id } : await moduleSegments(id);
      return inspect(await ModulePage({ params: Promise.resolve(segments) }));
    };

    it("links a guest to every lesson, the module Lab, its quizzes and the module exam, with no Lab inline", async () => {
      const { getModule } = await import("@/content");
      const { pathForLesson } = await import("@/lib/routes");
      asGuest();
      const tree = await render("basics");
      expect(tree.text).toContain("Module exam passed at 80%");
      for (const lesson of getModule("basics")!.lessons) {
        expect(tree.elements.some((props) => props.href === pathForLesson(lesson.id))).toBe(true);
      }
      expect(tree.elements.some((props) => props.href === "/labs/python-foundations/basics")).toBe(true);
      expect(tree.elements.some((props) => props.href === "/quizzes/python-foundations/basics")).toBe(true);
      expect(tree.elements.some((props) => props.href === "/quizzes/python-foundations/basics/exam")).toBe(true);
      expect(find(tree, "labs", "initialPassed")).toBeUndefined();
    });

    it("sends a module asked for under the wrong course to its own course", async () => {
      const { default: ModulePage } = await import("@/app/courses/[course]/[module]/page");
      asGuest();
      await expect(ModulePage({ params: Promise.resolve({ course: "python-in-depth", module: "basics" }) })).rejects.toThrow(
        "REDIRECT:/courses/python-foundations/basics",
      );
    });

    it("shows a signed-in learner their module checks", async () => {
      await asUser(1);
      const tree = await render("basics");
      expect(tree.text).toContain("To finish this module");
      expect(tree.text).toContain("Lessons complete");
    });

    it("is a 404 for an unknown module", async () => {
      asGuest();
      await expect(render("no-such-module")).rejects.toThrow("NOT_FOUND");
    });
  });

  describe("/quizzes/[course]/placement-exam", () => {
    // Nothing requires Python in Depth, so it has no placement exam; the removed
    // and unknown ids are a 404 too. tests/placement-page.test.tsx covers the rest.
    it.each(["python-in-depth-v1", "python-from-scratch-v1", "no-such-course"])(
      "is a 404 for %s",
      async (courseId) => {
        const { default: PlacementExamPage } = await import("@/app/quizzes/[course]/placement-exam/page");
        await asUser(1);
        await expect(PlacementExamPage({ params: Promise.resolve(await courseSegments(courseId)) })).rejects.toThrow("NOT_FOUND");
      },
    );
  });

  describe("/admin", () => {
    const render = async () => {
      const { default: AdminPage } = await import("@/app/admin/page");
      return inspect(await AdminPage());
    };

    it("redirects a guest to sign-in without rendering the console", async () => {
      asGuest();
      await expect(render()).rejects.toThrow("REDIRECT:/signin?next=%2Fadmin");
    });

    it("refuses a signed-in non-admin learner with the admin-account card and no console data", async () => {
      await asUser(1);
      const tree = await render();
      expect(tree.text).toContain("You need an admin account");
      expect(tree.text).not.toContain("Admin console");
      expect(tree.text).not.toContain("Hardest quizzes");
    });

    it("renders the console for the administrator", async () => {
      await asUser(7);
      const tree = await render();
      expect(tree.text).toContain("Admin console");
      expect(tree.text).toContain("Hardest quizzes");
      expect(tree.text).not.toContain("You need an admin account");
    });

    it("R6: opens the console with the one page head and the totals as one stat strip", async () => {
      await asUser(7);
      const tree = await render();
      expect(find(tree, "id", "title")).toMatchObject({ id: "admin-title", title: "Admin console" });
      const strip = find(tree, "stats", "label") as { stats: { label: string }[]; label: string } | undefined;
      expect(strip?.label).toBe("Platform totals");
      expect(strip?.stats.map((stat) => stat.label)).toContain("Active week");
    });

    it("wraps pages in the admin shell only for the administrator", async () => {
      const { default: AdminLayout } = await import("@/app/admin/layout");
      const child = "child-page";
      asGuest();
      expect(await AdminLayout({ children: child })).toBe(child);
      await asUser(1);
      expect(await AdminLayout({ children: child })).toBe(child);
      await asUser(7);
      const shell = inspect(await AdminLayout({ children: child }));
      expect(shell.text).toContain(child);
      expect(find(shell, "feedbackCount", "storagePercent")).toBeDefined();
      // R6: the sidebar footer shows the real release, not a hard-coded one.
      expect(find(shell, "feedbackCount", "version")).toMatchObject({ version: expect.stringMatching(/^v\d/) });
    });
  });

  describe("R6 admin learner pages", () => {
    it("opens learners, activity and a learner's detail with the one page head", async () => {
      const { default: AdminLearnersPage } = await import("@/app/admin/learners/page");
      const { default: AdminActivityPage } = await import("@/app/admin/activity/page");
      const { default: AdminLearnerPage } = await import("@/app/admin/users/[id]/page");
      await asUser(7);
      const learners = inspect(await AdminLearnersPage({ searchParams: Promise.resolve({}) }));
      expect(find(learners, "id", "title")).toMatchObject({ id: "admin-learners-title" });
      const activity = inspect(await AdminActivityPage());
      expect(find(activity, "id", "title")).toMatchObject({ id: "admin-activity-title" });
      expect(activity.text).toContain("Recent activity");
      const detail = inspect(await AdminLearnerPage({ params: Promise.resolve({ id: "1" }) }));
      expect(find(detail, "id", "title")).toMatchObject({ id: "admin-user-title" });
      const strip = find(detail, "stats", "label") as { stats: { label: string }[]; label: string } | undefined;
      expect(strip?.label).toBe("Learner statistics");
      expect(strip?.stats).toHaveLength(6);
    });

    const opsPages: Record<string, () => Promise<{ default: () => Promise<unknown> }>> = {
      feedback: () => import("@/app/admin/feedback/page"),
      files: () => import("@/app/admin/files/page"),
      recovery: () => import("@/app/admin/recovery/page"),
      reports: () => import("@/app/admin/reports/page"),
    };
    it.each([
      ["feedback", "admin-feedback-title"],
      ["files", "admin-files-title"],
      ["recovery", "admin-recovery-title"],
      ["reports", "admin-reports-title"],
    ])("opens /admin/%s with the one page head for the administrator", async (route, heroId) => {
      const { default: Page } = await opsPages[route]();
      await asUser(7);
      const tree = inspect(await Page());
      expect(find(tree, "id", "title")).toMatchObject({ id: heroId });
      expect(tree.text).not.toContain("You need an admin account");
    });

    it("shows the file and report figures as stat strips", async () => {
      const { default: AdminFilesPage } = await import("@/app/admin/files/page");
      const { default: FileReportsPage } = await import("@/app/admin/reports/page");
      await asUser(7);
      const files = find(inspect(await AdminFilesPage()), "stats", "label") as { stats: unknown[] } | undefined;
      expect(files?.stats).toHaveLength(3);
      const reports = find(inspect(await FileReportsPage()), "stats", "label") as { stats: unknown[] } | undefined;
      expect(reports?.stats).toHaveLength(4);
    });

    it("still refuses a non-admin learner on the activity page", async () => {
      const { default: AdminActivityPage } = await import("@/app/admin/activity/page");
      await asUser(1);
      expect(inspect(await AdminActivityPage()).text).toContain("You need an admin account");
    });
  });
});
