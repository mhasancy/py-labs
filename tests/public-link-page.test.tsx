/**
 * `/p/[id]` invites a guest in (competitor review plan T4): a short box with
 * links to the first lesson and the Playground. Signed-in readers never see it.
 */
import { renderToStaticMarkup } from "react-dom/server";
import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({ user: null as null | { id: number } }));

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("notFound"); } }));
vi.mock("@/lib/session", () => ({ currentUser: async () => mocks.user, signInPath: async (next: string) => `/signin?next=${next}` }));
vi.mock("@/lib/public-link-read", () => ({
  readPublicCode: async () => ({ status: "ok", link: { id: "abcdefghijklmnopqrstuv", fileName: "game.py", ownerName: "Asha Rahman" }, code: "print('hi')" }),
}));
vi.mock("@/components/public-link-report", () => ({ PublicLinkReport: () => null }));

async function render() {
  const { default: Page } = await import("../src/app/p/[id]/page");
  return renderToStaticMarkup((await Page({ params: Promise.resolve({ id: "abcdefghijklmnopqrstuv" }) })) as ReactElement);
}

beforeEach(() => {
  mocks.user = null;
});

describe("/p/[id] guest invitation", () => {
  it("invites a guest to the first lesson and the Playground", async () => {
    const { LESSONS } = await import("../src/content");
    const { pathForLesson } = await import("../src/lib/routes");
    const html = await render();
    expect(html).toContain("Made on PyLabs");
    expect(html).toContain(`href="${pathForLesson(LESSONS[0].id)}"`);
    expect(html).toContain('href="/playground"');
  });

  it("is not shown to a signed-in reader", async () => {
    mocks.user = { id: 4 };
    const html = await render();
    expect(html).not.toContain("Made on PyLabs");
  });
});
