/**
 * Teacher comments on shared files (plan T9) and the optional class board
 * (plan T10) on the class page.
 */
import { renderToStaticMarkup } from "react-dom/server";
import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  userId: 1,
  board: null as { userId: number; name: string; xp: number }[] | null,
}));

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => { throw new Error(`redirect:${to}`); },
  notFound: () => { throw new Error("notFound"); },
}));
vi.mock("@/lib/session", () => ({ currentUser: async () => ({ id: mocks.userId }), signInPath: async () => "/signin" }));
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
const file = (id: number, sharedBy: number, ownerName: string) => ({
  id, name: `f${id}.py`, size: 10, createdAt: 0, sharedAt: 0, sharedBy, ownerName, ownerUsername: null,
});
vi.mock("@/db/queries/classes", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../src/db/queries/classes")>()),
  classSpace: async () => ({
    id: 5, name: "Class 9A", teacherId: 1, teacherName: "Teacher", teaching: mocks.userId === 1,
    files: [file(20, 2, "Asha Rahman"), file(30, 3, "Babu Khan"), file(10, 1, "Teacher")], notes: [],
  }),
  classRoster: async () => (mocks.userId === 1 ? { id: 5, name: "Class 9A", code: "KQ7MZ2PA", members: [] } : null),
  listClassAssignments: async () => [],
  shareCommentsFor: async (userId: number) =>
    new Map(userId === 1 ? [[20, "Nice loop"], [30, "Check line 3"]] : userId === 2 ? [[20, "Nice loop"]] : []),
  classBoard: async () => mocks.board,
}));

async function render() {
  const { default: ClassPage } = await import("../src/app/classes/[id]/page");
  return renderToStaticMarkup((await ClassPage({ params: Promise.resolve({ id: "5" }) })) as ReactElement);
}

beforeEach(() => {
  mocks.userId = 1;
  mocks.board = null;
});

describe("teacher comments on shared files", () => {
  it("gives the teacher a comment form on learners' shares only", async () => {
    const html = await render();
    expect(html).toContain('data-testid="input-share-comment-20"');
    expect(html).toContain('data-testid="input-share-comment-30"');
    expect(html).not.toContain('data-testid="input-share-comment-10"');
    expect(html).toContain("Nice loop");
  });

  it("shows a learner the comment on their own share and nothing else", async () => {
    mocks.userId = 2;
    const html = await render();
    expect(html).toContain('data-testid="text-share-comment-20"');
    expect(html).toContain("Your teacher wrote:");
    expect(html).not.toContain("Check line 3");
    expect(html).not.toContain("input-share-comment");
  });
});

describe("class board", () => {
  it("offers the teacher a switch while it is off, and hides it from learners", async () => {
    expect(await render()).toContain('data-testid="button-toggle-class-board"');
    mocks.userId = 2;
    expect(await render()).not.toContain("Class board");
  });

  it("lists short names and XP when on", async () => {
    mocks.userId = 2;
    mocks.board = [{ userId: 3, name: "Babu Khan", xp: 30 }, { userId: 2, name: "Asha Rahman", xp: 10 }];
    const html = await render();
    expect(html).toContain('data-testid="list-class-board"');
    expect(html).toContain("Babu K.");
    const list = html.slice(html.indexOf("list-class-board"));
    expect(list.slice(0, list.indexOf("</ol>"))).not.toContain("Babu Khan");
    expect(html).not.toContain('data-testid="button-toggle-class-board"');
  });
});
