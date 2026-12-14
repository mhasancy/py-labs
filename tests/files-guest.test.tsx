/** `/files` for a guest (plan V4): an explainer with sign-in and sign-up, not a silent redirect. */
import { renderToStaticMarkup } from "react-dom/server";
import type { ReactElement } from "react";
import { describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  redirect: vi.fn((to: string) => {
    throw new Error(`redirect:${to}`);
  }),
  listFiles: vi.fn(async () => []),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("@/lib/session", () => ({
  currentUser: async () => null,
  signInPath: async (next: string) => `/signin?next=${encodeURIComponent(next)}`,
}));
vi.mock("@/db/client", () => ({ rawGet: vi.fn(), rawAll: vi.fn(), rawRun: vi.fn() }));
vi.mock("@/db/queries/files", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../src/db/queries/files")>()),
  listFiles: mocks.listFiles,
}));

describe("/files for a guest", () => {
  it("explains the Drive and offers sign-in and sign-up without reading any file", async () => {
    const { guideLimits } = await import("../src/lib/guide/limits");
    const { default: FilesPage } = await import("../src/app/files/page");
    const html = renderToStaticMarkup((await FilesPage()) as ReactElement);

    expect(mocks.redirect).not.toHaveBeenCalled();
    expect(mocks.listFiles).not.toHaveBeenCalled();
    expect(html).toContain("Your Drive");
    expect(html).toContain(`${guideLimits().storageMb} MB`);
    expect(html).toContain('href="/signin?next=%2Ffiles"');
    expect(html).toContain(">Sign in<");
    expect(html).toContain('href="/signup"');
    expect(html).toContain("Create a free ID");
  });
});
