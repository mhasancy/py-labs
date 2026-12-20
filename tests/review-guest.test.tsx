/** `/review` for a guest (plan V4): an explainer with sign-in and a flashcards link, not a silent redirect. */
import { renderToStaticMarkup } from "react-dom/server";
import type { ReactElement } from "react";
import { describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  redirect: vi.fn((to: string) => {
    throw new Error(`redirect:${to}`);
  }),
  reviewStats: vi.fn(),
  dueAssessmentReviews: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("@/lib/session", () => ({
  currentUser: async () => null,
  requireUser: async () => {
    throw new Error("UNAUTHENTICATED");
  },
  signInPath: async (next: string) => `/signin?next=${encodeURIComponent(next)}`,
}));
vi.mock("@/db/client", () => ({ rawGet: vi.fn(), rawAll: vi.fn(), rawRun: vi.fn() }));
vi.mock("@/db/queries/learning", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../src/db/queries/learning")>()),
  reviewStats: mocks.reviewStats,
}));
vi.mock("@/lib/assessment", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../src/lib/assessment")>()),
  dueAssessmentReviews: mocks.dueAssessmentReviews,
}));

describe("/review for a guest", () => {
  it("explains review and offers sign-in and flashcards without reading any card", async () => {
    const { default: ReviewPage } = await import("../src/app/review/page");
    const html = renderToStaticMarkup((await ReviewPage()) as ReactElement);

    expect(mocks.redirect).not.toHaveBeenCalled();
    expect(mocks.reviewStats).not.toHaveBeenCalled();
    expect(mocks.dueAssessmentReviews).not.toHaveBeenCalled();
    expect(html).toContain("Spaced review");
    expect(html).toContain("come back");
    expect(html).toContain('href="/signin?next=%2Freview"');
    expect(html).toContain(">Sign in<");
    expect(html).toContain('href="/flashcards"');
    expect(html).toContain("Try flashcards now");
    // The seven boxes with their real waits (owner 2026-12-20).
    expect(html).toContain('data-testid="review-ladder"');
    expect(html).toContain("Box 7");
    expect(html).toContain("10 min");
  });
});
