/**
 * `/classes` for a guest (competitor review plan T2): an explainer with a
 * sign-in button and a link to /teachers, instead of a silent redirect, and
 * no class query at all.
 */
import { renderToStaticMarkup } from "react-dom/server";
import type { ReactElement } from "react";
import { describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  listLearnerClasses: vi.fn(async () => []),
  listTeacherClasses: vi.fn(async () => []),
  redirect: vi.fn((to: string) => {
    throw new Error(`redirect:${to}`);
  }),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("@/lib/session", () => ({
  currentUser: async () => null,
  signInPath: async (next: string) => `/signin?next=${encodeURIComponent(next)}`,
}));
vi.mock("@/db/client", () => ({ rawGet: vi.fn(), rawAll: vi.fn(), rawRun: vi.fn() }));
vi.mock("@/db/queries/classes", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../src/db/queries/classes")>()),
  listLearnerClasses: mocks.listLearnerClasses,
  listTeacherClasses: mocks.listTeacherClasses,
}));

describe("/classes for a guest", () => {
  it("explains classes and offers sign-in without reading any class", async () => {
    const { default: ClassesPage } = await import("../src/app/classes/page");
    const html = renderToStaticMarkup((await ClassesPage()) as ReactElement);

    expect(mocks.redirect).not.toHaveBeenCalled();
    expect(mocks.listLearnerClasses).not.toHaveBeenCalled();
    expect(mocks.listTeacherClasses).not.toHaveBeenCalled();
    expect(html).toContain('href="/signin?next=%2Fclasses"');
    expect(html).toContain("Sign in to join or make a class");
    expect(html).toContain('href="/teachers"');
  });
});
