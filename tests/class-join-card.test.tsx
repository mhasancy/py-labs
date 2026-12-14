/**
 * Printable join card (competitor review plan T7) and the teacher's class
 * overview (T6), rendered on the class page. Learners never get either.
 */
import { renderToStaticMarkup } from "react-dom/server";
import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  user: { id: 1 } as { id: number },
  teaching: true,
}));

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => { throw new Error(`redirect:${to}`); },
  notFound: () => { throw new Error("notFound"); },
}));
vi.mock("@/lib/session", () => ({ currentUser: async () => mocks.user, signInPath: async () => "/signin" }));
vi.mock("@/db/client", () => ({ rawGet: vi.fn(), rawAll: vi.fn(), rawRun: vi.fn() }));
vi.mock("@/app/actions/classes", () => ({
  deleteClassAction: vi.fn(),
  removeClassMemberAction: vi.fn(),
  removeClassShareAction: vi.fn(),
  renewClassCodeAction: vi.fn(),
  addClassAssignmentAction: vi.fn(),
  removeClassAssignmentAction: vi.fn(),
  setShareCommentAction: vi.fn(),
  setClassBoardAction: vi.fn(),
}));
vi.mock("@/db/queries/classes", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../src/db/queries/classes")>()),
  shareCommentsFor: async () => new Map(),
  classBoard: async () => null,
  classSpace: async () => ({ id: 5, name: "Class 9A", teacherName: "Teacher", teaching: mocks.teaching, files: [], notes: [] }),
  classRoster: async () => (mocks.teaching ? { id: 5, name: "Class 9A", code: "KQ7MZ2PA", members: [] } : null),
}));

async function render() {
  const { default: ClassPage } = await import("../src/app/classes/[id]/page");
  return renderToStaticMarkup((await ClassPage({ params: Promise.resolve({ id: "5" }) })) as ReactElement);
}

beforeEach(() => {
  mocks.teaching = true;
});

describe("class join card", () => {
  it("gives the teacher a card with the class name, the code and three steps", async () => {
    const html = await render();
    expect(html).toContain('data-testid="join-card"');
    expect(html).toContain("KQ7MZ2PA");
    expect(html).toMatch(/\/classes<\/strong>/);
    expect(html).toContain("Sign in or create a free ID");
    expect(html).toContain("Type the code and press Join");
    expect(html).toContain("Print join card");
    expect(html).toContain("How the class is doing");
    expect(html).toContain('href="/api/classes/5/export"');
  });

  it("is not shown to a learner", async () => {
    mocks.teaching = false;
    const html = await render();
    expect(html).not.toContain('data-testid="join-card"');
    expect(html).not.toContain("Print join card");
    expect(html).not.toContain("/api/classes/5/export");
  });
});
