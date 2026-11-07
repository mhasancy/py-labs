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
      expect(tree.text).toContain("XP System & Tracker");
      expect(tree.text).toContain("Sign in to track your personal XP");
      expect(tree.text).not.toContain("Your XP Summary");
    });

    it("shows the personal XP summary to a signed-in learner", async () => {
      await asUser(1);
      const tree = await render();
      expect(tree.text).toContain("Your XP Summary");
      expect(tree.text).toContain("Total Verified XP");
      expect(tree.text).not.toContain("Sign in to track your personal XP");
    });
  });

  describe("/lab", () => {
    const render = async () => {
      const { default: LabPage } = await import("@/app/lab/page");
      return inspect(await LabPage({ searchParams: Promise.resolve({}) }));
    };

    it("locks the Lab behind a sign-in card for a guest", async () => {
      asGuest();
      const tree = await render();
      expect(tree.text).toContain("Sign in to use the Lab");
      expect(tree.text).toContain("Lab tasks");
    });

    it("shows personal pass counts and no sign-in lock to a signed-in learner", async () => {
      const { MODULES, exerciseIdsForModule } = await import("@/content");
      const total = MODULES.flatMap(exerciseIdsForModule).length;
      await asUser(1);
      const tree = await render();
      expect(tree.text).toContain(`0/${total}`);
      expect(tree.text).toContain("You have passed");
      expect(tree.text).not.toContain("Sign in to use the Lab");
    });
  });

  describe("course cards", () => {
    it("links released courses and shows unreleased ones as locked Coming soon cards", async () => {
      const { CourseCards } = await import("@/components/course-cards");
      const { COURSES } = await import("@/content");
      const tree = inspect(CourseCards({ lessons: null }));
      for (const course of COURSES) {
        expect(tree.text).toContain(course.name);
        const link = tree.elements.find((props) => props["data-testid"] === `link-course-${course.id}`);
        const card = tree.elements.find((props) => props["data-testid"] === `card-course-${course.id}`);
        if (course.released) {
          expect(link?.href).toBe(`/course/${course.id}`);
          expect(card).toBeUndefined();
        } else {
          expect(link).toBeUndefined();
          expect(card).toBeDefined();
        }
      }
      expect(tree.text).toContain("Coming soon.");
      expect(tree.text).toContain("Unlocks after Python Foundations.");
      expect(tree.text).not.toContain("lessons done");
    });

    it("shows lesson progress to a signed-in learner", async () => {
      const { CourseCards } = await import("@/components/course-cards");
      const { courseModules, getCourse } = await import("@/content");
      const LEGACY_COURSE = getCourse("python-foundations-v1")!;
      const first = courseModules(LEGACY_COURSE.id)[0].lessons[0].id;
      const total = courseModules(LEGACY_COURSE.id).flatMap((courseModule) => courseModule.lessons).length;
      const tree = inspect(CourseCards({ lessons: { [first]: { completed: true } } }));
      expect(tree.text).toContain(`1 / ${total}  lessons done`);
    });
  });

  describe("/", () => {
    const render = async () => {
      const { default: HomePage } = await import("@/app/page");
      return inspect(await HomePage());
    };

    it("pitches the site to a guest and keeps the sign-up path", async () => {
      asGuest();
      const tree = await render();
      expect(tree.text).toContain("Learn Python by running it.");
      expect(tree.text).toContain("Start module 1");
      expect(tree.text).toContain("What an ID Gets You");
      expect(tree.elements.some((props) => props["data-testid"] === "button-signup-benefits")).toBe(true);
      expect(tree.text).not.toContain("[streak]");
    });

    it("shows a signed-in learner their day instead of the pitch", async () => {
      await asUser(7);
      const tree = await render();
      expect(tree.text).toContain("Welcome back, Operator.");
      for (const label of ["[streak]", "[goal]", "[review]", "[next]", "[inbox]"]) expect(tree.text).toContain(label);
      expect(tree.text).not.toContain("What an ID Gets You");
      expect(tree.elements.some((props) => props["data-testid"] === "button-up-next")).toBe(true);
    });
  });

  describe("/course/[courseId]", () => {
    const render = async (courseId: string) => {
      const { default: CoursePage } = await import("@/app/course/[courseId]/page");
      return inspect(await CoursePage({ params: Promise.resolve({ courseId }) }));
    };

    it("renders the released Foundations course with its modules, Labs and final exam", async () => {
      const { courseModules, getCourse } = await import("@/content");
      const LEGACY_COURSE = getCourse("python-foundations-v1")!;
      asGuest();
      const tree = await render(LEGACY_COURSE.id);
      expect(tree.text).toContain(LEGACY_COURSE.name);
      for (const courseModule of courseModules(LEGACY_COURSE.id)) {
        expect(tree.elements.some((props) => props.href === `/lab/module/${courseModule.id}`)).toBe(true);
      }
      expect(tree.elements.some((props) => props.href === "/exam/final/python-foundations-v1")).toBe(true);
    });

    it("answers unreleased and unknown courses with not-found", async () => {
      asGuest();
      await expect(render("python-in-depth-v1")).rejects.toThrow("NOT_FOUND");
      await expect(render("no-such-course")).rejects.toThrow("NOT_FOUND");
    });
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
    });
  });
});
