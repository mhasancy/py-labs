// @vitest-environment jsdom
/**
 * The Playground's "Made by learners" list (plan T12, fixed in plan V0). It
 * streams after the editor and is optional: when the gallery read fails, as it
 * did on the deploying computer on 2026-12-14, it renders nothing instead of
 * failing the page. It shows titles only, never learner names.
 */
import type { ReactElement, ReactNode } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

const queries = vi.hoisted(() => ({ listGallery: vi.fn() }));
vi.mock("@/db/queries/files", () => queries);
vi.mock("@/components/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import { MadeByLearners } from "../src/app/playground/made-by-learners";
import { GALLERY_SHOWN } from "../src/lib/public-links";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("Made by learners", () => {
  it("renders nothing when the gallery read fails", async () => {
    queries.listGallery.mockRejectedValueOnce(new Error("no such column: gallery_state"));
    expect(await MadeByLearners()).toBeNull();
  });

  it("renders nothing when no program is approved", async () => {
    queries.listGallery.mockResolvedValueOnce([]);
    expect(await MadeByLearners()).toBeNull();
  });

  it("lists approved titles, each opening its public page, and asks for at most the shown count", async () => {
    queries.listGallery.mockResolvedValueOnce([{ id: "abc123", title: "Spiral" }]);
    render((await MadeByLearners()) as ReactElement);
    expect(queries.listGallery).toHaveBeenCalledWith(GALLERY_SHOWN);
    expect(screen.getByRole("heading", { name: "Made by learners" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Spiral" }).getAttribute("href")).toBe("/p/abc123");
  });
});
