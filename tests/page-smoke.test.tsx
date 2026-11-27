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
  describe("/lesson/[id]", () => {
    const render = async (id = "variables-constants") => {
      const { default: LessonPage } = await import("@/app/lesson/[id]/page");
      return inspect(await LessonPage({ params: Promise.resolve({ id }) }));
    };

    it("renders the lesson for a guest with no save button and signed-out editors", async () => {
      const { getLesson } = await import("@/content");
      asGuest();
      const tree = await render();
      expect(tree.text).toContain(getLesson("variables-constants")!.title);
      expect(find(tree, "kind", "initialSaved")).toBeUndefined();
      expect(find(tree, "lessonId", "moduleLessonIds")).toMatchObject({ signedIn: false });
      expect(find(tree, "lessonId", "initialNote")).toMatchObject({ signedIn: false });
    });

    it("renders the lesson for a signed-in learner with save button and signed-in editors", async () => {
      await asUser(1);
      const tree = await render();
      expect(find(tree, "kind", "initialSaved")).toMatchObject({ kind: "lesson", targetId: "variables-constants" });
      expect(find(tree, "lessonId", "moduleLessonIds")).toMatchObject({ signedIn: true });
      expect(find(tree, "lessonId", "initialNote")).toMatchObject({ signedIn: true });
    });

    it("keeps the quiz-completed lesson content-only", async () => {
      await asUser(1);
      const tree = await render("first-program");
      expect(find(tree, "lessonId", "moduleLessonIds")).toBeUndefined();
      expect(find(tree, "lessonId", "initialNote")).toBeUndefined();
    });

    it("gives the introductory lesson the same completion controls as every other lesson", async () => {
      await asUser(1);
      const tree = await render("introduction-to-python");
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

    it("redirects a guest to sign-in with the destination preserved", async () => {
      asGuest();
      await expect(render()).rejects.toThrow("REDIRECT:/signin?next=%2Ffiles");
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
      expect(tree.text).toContain("Ways Back In");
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
      expect(library.text).toContain("Browse by group");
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
      const { default: CheatSheetsPage } = await import("@/app/cheatsheets/page");
      const list = inspect(CheatSheetsPage());
      for (const item of CHEATSHEETS) expect(list.elements.some((props) => props.href === `/cheatsheet/${item.moduleId}`), item.moduleId).toBe(true);

      const { default: CheatSheetPage } = await import("@/app/cheatsheet/[id]/page");
      const tree = inspect(await CheatSheetPage({ params: Promise.resolve({ id: sheet.moduleId }) }));
      expect(tree.text).toContain(sheet.title);
      const anchors = tree.elements.filter((props) => typeof props.href === "string" && (props.href as string).startsWith("#sheet-"));
      expect(anchors).toHaveLength(sheet.sections.length);
      await expect(CheatSheetPage({ params: Promise.resolve({ id: "no-such-sheet" }) })).rejects.toThrow("NOT_FOUND");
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
      await expect(SignUpPage({ searchParams: Promise.resolve({}) })).rejects.toThrow("REDIRECT:/account");
      await expect(ForgotPage()).rejects.toThrow("REDIRECT:/account");
      const again = inspect(await SignInPage({ searchParams: Promise.resolve({ reason: "reauthenticate" }) }));
      expect(again.text).toContain("Confirm your sign-in again");
    });
  });

  describe("/bookmarks and /notes (R5)", () => {
    it("send a guest to sign in", async () => {
      const { default: BookmarksPage } = await import("@/app/bookmarks/page");
      const { default: NotesPage } = await import("@/app/notes/page");
      asGuest();
      await expect(BookmarksPage()).rejects.toThrow("REDIRECT:/signin?next=%2Fbookmarks");
      await expect(NotesPage()).rejects.toThrow("REDIRECT:/signin?next=%2Fnotes");
    });

    it("show a learner their saved groups and their notebook", async () => {
      const { default: BookmarksPage } = await import("@/app/bookmarks/page");
      const { default: NotesPage } = await import("@/app/notes/page");
      await asUser(1);
      const bookmarks = inspect(await BookmarksPage());
      expect(bookmarks.text).toContain("bookmarks-page");
      const saved = find(bookmarks, "groups") as { groups: { kind: string }[] };
      expect(saved.groups.map((group) => group.kind)).toEqual(["lesson", "reference", "cheatsheet"]);
      const notes = inspect(await NotesPage());
      expect(notes.text).toContain("notes-count");
      expect(find(notes, "notes")).toMatchObject({ notes: expect.any(Array) });
    });
  });

  describe("/review and /flashcards (R5)", () => {
    it("sends a guest to sign in and shows a learner the due panel and the box ladder", async () => {
      const { default: ReviewPage } = await import("@/app/review/page");
      asGuest();
      await expect(ReviewPage()).rejects.toThrow("REDIRECT:/signin?next=%2Freview");
      await asUser(1);
      const tree = inspect(await ReviewPage());
      expect(tree.text).toContain("Spaced Memory Review");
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
      expect(deck.decks.map((item) => item.id)).toEqual(MODULES.map((item) => item.id));
      for (const question of deck.decks.flatMap((item) => item.questions)) expect(question).not.toHaveProperty("answer");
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
      expect(found.text).not.toContain("search-feature-bookmarks");
    });

    it("answers a query with no match and offers bookmarks for a bookmark query", async () => {
      asGuest();
      expect((await render("zzzqqqxxnothing")).text).toContain("No matches found");
      expect((await render("my bookmarks")).text).toContain("search-feature-bookmarks");
    });
  });

  describe("/playground (R5)", () => {
    it("gives a guest the editor with no user and the shortcut pills, and ignores a file id", async () => {
      const { default: PlaygroundPage } = await import("@/app/playground/page");
      asGuest();
      const tree = inspect(await PlaygroundPage({ searchParams: Promise.resolve({ fileId: "1" }) }));
      expect(tree.text).toContain("A blank file and a Run button");
      expect(tree.text).toContain("playground-keys");
      expect(find(tree, "user", "initialFile")).toMatchObject({ user: null, initialFile: undefined });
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
      expect(find(tree, "stats", "label")).toMatchObject({ label: "Achievement summary" });
    });
  });

  describe("/certificate (R5, one per course since 2.0)", () => {
    const course = (courseId: string) => ({ params: Promise.resolve({ courseId }) });

    it("sends a guest to sign in", async () => {
      const { default: CertificatesPage } = await import("@/app/certificate/page");
      const { default: CertificatePage } = await import("@/app/certificate/[courseId]/page");
      asGuest();
      await expect(CertificatesPage()).rejects.toThrow("REDIRECT:/signin?next=%2Fcertificate");
      await expect(CertificatePage(course("python-foundations-v1"))).rejects.toThrow("REDIRECT:/signin?next=%2Fcertificate%2Fpython-foundations-v1");
    });

    it("lists every course's certificate state", async () => {
      const { default: CertificatesPage } = await import("@/app/certificate/page");
      await asUser(2);
      const tree = inspect(await CertificatesPage());
      for (const id of ["python-foundations-v1", "practical-python-v1", "python-in-depth-v1"]) {
        expect(tree.elements.some((props) => props.href === `/certificate/${id}`)).toBe(true);
      }
      expect(tree.text).toContain("In progress");
      expect(tree.text).toContain("Locked");
    });

    it("is a 404 for an unknown or removed course", async () => {
      const { default: CertificatePage } = await import("@/app/certificate/[courseId]/page");
      await asUser(2);
      await expect(CertificatePage(course("python-from-scratch-v1"))).rejects.toThrow("NOT_FOUND");
    });

    it("shows a learner without a certificate the checks still to pass", async () => {
      const { default: CertificatePage } = await import("@/app/certificate/[courseId]/page");
      await asUser(2);
      const tree = inspect(await CertificatePage(course("python-foundations-v1")));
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

  describe("/lab", () => {
    const render = async (kind?: string) => {
      const { default: LabPage } = await import("@/app/lab/page");
      return inspect(await LabPage({ searchParams: Promise.resolve(kind === undefined ? {} : { kind }) }));
    };

    it("locks the Lab behind a sign-in card for a guest", async () => {
      asGuest();
      const tree = await render();
      expect(tree.text).toContain("Sign in to use the Lab");
      expect(tree.text).toContain("earns no XP");
      expect(find(tree, "href")).toBeDefined();
      expect(tree.elements.some((props) => props.href === "/signup?next=/lab")).toBe(true);
    });

    it("shows personal pass counts and module Lab links to a signed-in learner", async () => {
      const { MODULES, STATS, exerciseIdsForModule } = await import("@/content");
      const total = MODULES.flatMap(exerciseIdsForModule).length + STATS.labTasks;
      await asUser(1);
      const tree = await render();
      expect(tree.text).toContain(`0/${total}`);
      expect(tree.text).toContain("You have done");
      expect(tree.elements.some((props) => props.href === "/lab/for-loop")).toBe(true);
      expect(tree.text).not.toContain("Sign in to use the Lab");
      expect(tree.elements.some((props) => props.href === `/lab/module/${MODULES[0].id}`)).toBe(true);
      expect(tree.elements.some((props) => typeof props.href === "string" && props.href.startsWith("/practice"))).toBe(false);
    });
  });

  describe("/lab kind filter", () => {
    const render = async (kind?: string) => {
      const { default: LabPage } = await import("@/app/lab/page");
      return inspect(await LabPage({ searchParams: Promise.resolve(kind === undefined ? {} : { kind }) }));
    };

    it("lists only lessons with that task kind and marks the active filter", async () => {
      asGuest();
      const tree = await render("trace");
      expect(tree.elements.some((props) => props.href === "/lab/for-loop")).toBe(true);
      // introspection was outside the three course plans and is deleted in 2.0.
      expect(tree.elements.some((props) => props.href === "/lab/introspection")).toBe(false);
      expect(tree.elements.some((props) => props.href === "/lab?kind=trace" && props["aria-current"] === "page")).toBe(true);
    });

    it("ignores an unknown kind", async () => {
      asGuest();
      const tree = await render("<script>");
      expect(tree.elements.some((props) => props.href === "/lab" && props["aria-current"] === "page")).toBe(true);
      expect(tree.elements.some((props) => props.href === "/lab/lists")).toBe(true);
    });
  });

  describe("/quizzes kind filter", () => {
    const render = async (kind?: string) => {
      const { default: QuizzesPage } = await import("@/app/quizzes/page");
      return inspect(await QuizzesPage({ searchParams: Promise.resolve(kind === undefined ? {} : { kind }) }));
    };
    const signInFor = (lessonId: string) => `/signin?next=${encodeURIComponent(`/quiz/${lessonId}`)}`;

    it("lists only lessons whose quiz has that kind and marks the active filter", async () => {
      asGuest();
      const tree = await render("order-lines");
      expect(tree.elements.some((props) => props.href === signInFor("for-loop"))).toBe(true);
      expect(tree.elements.some((props) => props.href === signInFor("lists"))).toBe(true);
      // syntax-comments merged into first-program in 2.0 and has no quiz of its own.
      expect(tree.elements.some((props) => props.href === signInFor("syntax-comments"))).toBe(false);
      expect(tree.elements.some((props) => props.href === "/quizzes?kind=order-lines#lesson-quizzes" && props["aria-current"] === "page")).toBe(true);
      expect(tree.text).toContain("Move the lines into the order that makes a working program.");
    });

    it("lists every lesson quiz without a filter and ignores an unknown kind", async () => {
      asGuest();
      for (const kind of [undefined, "<script>"]) {
        const tree = await render(kind);
        expect(tree.elements.some((props) => props.href === "/quizzes#lesson-quizzes" && props["aria-current"] === "page")).toBe(true);
        expect(tree.elements.some((props) => props.href === signInFor("first-program"))).toBe(true);
      }
    });
  });

  describe("/lab/[lessonId]", () => {
    const render = async (lessonId: string) => {
      const { default: LessonLabPage } = await import("@/app/lab/[lessonId]/page");
      return inspect(await LessonLabPage({ params: Promise.resolve({ lessonId }) }));
    };

    it("shows a guest the tasks behind a sign-in card, with no answers in the props", async () => {
      asGuest();
      const tree = await render("lists");
      expect(tree.text).toContain("Sign in to use this Lab");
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

    it("is a 404 for a lesson that is no longer served", async () => {
      asGuest();
      await expect(render("syntax-comments")).rejects.toThrow("NOT_FOUND");
    });
  });

  describe("/lab/module/[moduleId]", () => {
    const render = async (moduleId: string) => {
      const { default: ModuleLabPage } = await import("@/app/lab/module/[moduleId]/page");
      return inspect(await ModuleLabPage({ params: Promise.resolve({ moduleId }) }));
    };

    it("asks a guest to sign in and returns them to the new path", async () => {
      asGuest();
      const tree = await render("basics");
      expect(tree.text).toContain("Sign in to use this Lab");
      expect(tree.elements.some((props) => props.href === `/signin?next=${encodeURIComponent("/lab/module/basics")}`)).toBe(true);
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
        ["python-foundations-v1", "open", "/course/python-foundations-v1"],
        ["practical-python-v1", "open", "/course/practical-python-v1"],
        ["python-in-depth-v1", "open", "/course/python-in-depth-v1"],
      ]);
    });
  });

  describe("/course/[courseId]", () => {
    const render = async (courseId: string) => {
      const { default: CoursePage } = await import("@/app/course/[courseId]/page");
      return inspect(await CoursePage({ params: Promise.resolve({ courseId }) }));
    };

    it.each(["python-foundations-v1", "practical-python-v1", "python-in-depth-v1"])("shows %s's modules, Labs, final exam and certificate to a guest", async (courseId) => {
      const { courseModules, getCourse } = await import("@/content");
      asGuest();
      const tree = await render(courseId);
      expect(tree.text).toContain(getCourse(courseId)!.name);
      expect(tree.text).toContain("Sign in to track");
      for (const courseModule of courseModules(courseId)) {
        expect(tree.elements.some((props) => props.href === `/module/${courseModule.id}`)).toBe(true);
      }
      expect(tree.elements.some((props) => props.href === `/exam/final/${courseId}`)).toBe(true);
      expect(tree.elements.some((props) => props.href === `/certificate/${courseId}`)).toBe(true);
      const crumbs = tree.elements.find((props) => Array.isArray(props.items))?.items as { href?: string }[];
      expect(crumbs[0].href).toBe("/courses");
    });

    it("shows progress and an in-progress certificate state to a signed-in learner", async () => {
      await asUser(1);
      const tree = await render("python-foundations-v1");
      expect(tree.text).toContain("Your progress");
      expect(tree.text).toContain("In progress");
    });

    it.each(["python-from-scratch-v1", "no-such-course"])(
      "is a 404 for the removed or unknown id %s",
      async (courseId) => {
        asGuest();
        await expect(render(courseId)).rejects.toThrow("NOT_FOUND");
      },
    );

    it("prebuilds only released course ids", async () => {
      const page = await import("@/app/course/[courseId]/page");
      expect(page.dynamicParams).toBe(false);
      expect(page.generateStaticParams()).toEqual([
        { courseId: "python-foundations-v1" },
        { courseId: "practical-python-v1" },
        { courseId: "python-in-depth-v1" },
      ]);
    });
  });

  describe("/exam/final/[courseId]", () => {
    const render = async (courseId: string) => {
      const { default: FinalExamPage } = await import("@/app/exam/final/[courseId]/page");
      return inspect(await FinalExamPage({ params: Promise.resolve({ courseId }) }));
    };

    it("targets the course final and asks a guest to sign in", async () => {
      asGuest();
      const tree = await render("practical-python-v1");
      const runner = tree.elements.find((props) => props.scope === "final" && "targetId" in props)!;
      expect(runner).toMatchObject({ targetId: "practical-python-v1", locked: true, lockedActionHref: "/signin?next=%2Fexam%2Ffinal%2Fpractical-python-v1" });
      expect(tree.text).toContain("Practical Python");
    });

    it("shows a signed-in learner the locked course message before the prerequisite", async () => {
      await asUser(1);
      const tree = await render("python-in-depth-v1");
      expect(tree.elements.find((props) => props.scope === "final" && "targetId" in props)).toMatchObject({ locked: true, lockedReason: expect.stringContaining("This course is locked") });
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
      expect(tree.text).toContain("Welcome back,");
      expect(tree.text).toContain("Continue learning");
      expect(tree.text).toContain("Season rank");
      expect(tree.elements.some((props) => props.href === "/xp" && props["data-testid"] === "dashboard-level")).toBe(true);
      for (const testId of ["dashboard-next", "card-daily-goal", "card-review-due", "card-weak-areas", "link-header-certificate", "link-header-leaderboard"]) {
        expect(tree.elements.some((props) => props["data-testid"] === testId), testId).toBe(true);
      }
      for (const courseModule of MODULES) {
        expect(tree.elements.some((props) => props.href === `/module/${courseModule.id}`)).toBe(true);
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
      expect(tree.text).toContain("Season board");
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

  describe("/module/[id]", () => {
    const render = async (id: string) => {
      const { default: ModulePage } = await import("@/app/module/[id]/page");
      return inspect(await ModulePage({ params: Promise.resolve({ id }) }));
    };

    it("links a guest to every lesson, the module Lab and the module exam", async () => {
      const { getModule } = await import("@/content");
      const { lessonHref } = await import("@/lib/lesson-url");
      asGuest();
      const tree = await render("basics");
      expect(tree.text).toContain("Sign in to track");
      expect(tree.text).toContain("Module exam passed at 80%");
      for (const lesson of getModule("basics")!.lessons) {
        expect(tree.elements.some((props) => props.href === lessonHref(lesson.id))).toBe(true);
      }
      expect(tree.elements.some((props) => props.href === "/lab/module/basics")).toBe(true);
      expect(tree.elements.some((props) => props.href === "/exam/module/basics")).toBe(true);
    });

    it("shows a signed-in learner their module checks", async () => {
      await asUser(1);
      const tree = await render("basics");
      expect(tree.text).toContain("Your progress");
      expect(tree.text).toContain("Lessons complete");
    });

    it("is a 404 for an unknown module", async () => {
      asGuest();
      await expect(render("no-such-module")).rejects.toThrow("NOT_FOUND");
    });
  });

  describe("/exam/placement/[courseId]", () => {
    // Nothing requires Python in Depth, so it has no placement exam; the removed
    // and unknown ids are a 404 too. tests/placement-page.test.tsx covers the rest.
    it.each(["python-in-depth-v1", "python-from-scratch-v1", "no-such-course"])(
      "is a 404 for %s",
      async (courseId) => {
        const { default: PlacementExamPage } = await import("@/app/exam/placement/[courseId]/page");
        await asUser(1);
        await expect(PlacementExamPage({ params: Promise.resolve({ courseId }) })).rejects.toThrow("NOT_FOUND");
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

    it("R6: opens the console with a compact Run it hero and the totals as one stat strip", async () => {
      await asUser(7);
      const tree = await render();
      expect(find(tree, "id", "size", "title")).toMatchObject({ id: "admin-title", size: "compact", title: "Admin console" });
      const strip = find(tree, "stats", "label") as { stats: { label: string }[]; label: string } | undefined;
      expect(strip?.label).toBe("Platform totals");
      expect(strip?.stats.map((stat) => stat.label)).toContain("Active Week");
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
    it("opens learners, activity and a learner's detail with a compact Run it hero", async () => {
      const { default: AdminLearnersPage } = await import("@/app/admin/learners/page");
      const { default: AdminActivityPage } = await import("@/app/admin/activity/page");
      const { default: AdminLearnerPage } = await import("@/app/admin/users/[id]/page");
      await asUser(7);
      const learners = inspect(await AdminLearnersPage({ searchParams: Promise.resolve({}) }));
      expect(find(learners, "id", "size", "title")).toMatchObject({ id: "admin-learners-title", size: "compact" });
      const activity = inspect(await AdminActivityPage());
      expect(find(activity, "id", "size", "title")).toMatchObject({ id: "admin-activity-title", size: "compact" });
      expect(activity.text).toContain("audit event feed");
      const detail = inspect(await AdminLearnerPage({ params: Promise.resolve({ id: "1" }) }));
      expect(find(detail, "id", "size", "title")).toMatchObject({ id: "admin-user-title", size: "compact" });
      const strip = find(detail, "stats", "label") as { stats: { label: string }[]; label: string } | undefined;
      expect(strip?.label).toBe("Learner statistics");
      expect(strip?.stats).toHaveLength(6);
    });

    const opsPages: Record<string, () => Promise<{ default: () => Promise<unknown> }>> = {
      feedback: () => import("@/app/admin/feedback/page"),
      files: () => import("@/app/admin/files/page"),
      notifications: () => import("@/app/admin/notifications/page"),
      recovery: () => import("@/app/admin/recovery/page"),
      reports: () => import("@/app/admin/reports/page"),
    };
    it.each([
      ["feedback", "admin-feedback-title"],
      ["files", "admin-files-title"],
      ["notifications", "admin-notifications-title"],
      ["recovery", "admin-recovery-title"],
      ["reports", "admin-reports-title"],
    ])("opens /admin/%s with a compact Run it hero for the administrator", async (route, heroId) => {
      const { default: Page } = await opsPages[route]();
      await asUser(7);
      const tree = inspect(await Page());
      expect(find(tree, "id", "size", "title")).toMatchObject({ id: heroId, size: "compact" });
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
