// @vitest-environment jsdom
/**
 * The Playground's "Made by learners" list (plan T12, fixed in plan V0, moved to
 * the browser on 2026-12-21). It loads from /api/gallery once the reader nears
 * the end of the page, because signed-out visitors get the Playground from
 * copies built at deploy that hold no database data. It is optional: a failed
 * or empty read shows nothing. It shows titles only, never learner names.
 */
import { readFileSync } from "node:fs";
import type { ReactNode } from "react";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

vi.mock("server-only", () => ({}));
const queries = vi.hoisted(() => ({ listGallery: vi.fn() }));
vi.mock("@/db/queries/files", () => queries);
vi.mock("@/components/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import { MadeByLearners, galleryItems } from "../src/app/playground/made-by-learners";
import { GET } from "../src/app/api/gallery/route";
import { GALLERY_SHOWN } from "../src/lib/public-links";

const ID_A = "A".repeat(22);
const ID_B = "b".repeat(22);

let observed: Array<(entries: Array<{ isIntersecting: boolean }>) => void> = [];
class FakeObserver {
  private readonly callback: (entries: Array<{ isIntersecting: boolean }>) => void;
  constructor(callback: (entries: Array<{ isIntersecting: boolean }>) => void) { this.callback = callback; }
  observe() { observed.push(this.callback); }
  disconnect() {}
}
const near = async () => { await act(async () => { for (const callback of observed) callback([{ isIntersecting: true }]); await Promise.resolve(); }); };
const answer = (body: unknown, status = 200) => vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }));

beforeEach(() => {
  observed = [];
  vi.stubGlobal("IntersectionObserver", FakeObserver);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("Made by learners on the Playground", () => {
  it("asks for nothing until the reader nears it, then lists approved titles, each opening its public page", async () => {
    const fetcher = answer({ items: [{ id: ID_A, title: "Spiral" }] });
    vi.stubGlobal("fetch", fetcher);
    render(<MadeByLearners />);
    expect(fetcher).not.toHaveBeenCalled();
    expect(screen.queryByRole("heading", { name: "Made by learners" })).toBeNull();
    await near();
    expect(fetcher).toHaveBeenCalledWith("/api/gallery", expect.anything());
    expect(screen.getByRole("heading", { name: "Made by learners" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Spiral" }).getAttribute("href")).toBe(`/p/${ID_A}`);
  });
  it("shows nothing when the read fails or the list is empty", async () => {
    for (const fetcher of [answer({ error: "unavailable" }, 503), answer({ items: [] }), vi.fn(async () => { throw new Error("offline"); })]) {
      vi.stubGlobal("fetch", fetcher);
      const { container, unmount } = render(<MadeByLearners />);
      await near();
      expect(container.querySelector("section")).toBeNull();
      unmount();
      observed = [];
    }
  });
  it("keeps only well-formed entries, at most the shown count", () => {
    const many = Array.from({ length: GALLERY_SHOWN + 5 }, (_, index) => ({ id: `${index}`.padStart(22, "x"), title: `Program ${index}` }));
    expect(galleryItems({ items: many })).toHaveLength(GALLERY_SHOWN);
    expect(galleryItems({ items: [{ id: "short", title: "Bad id" }, { id: ID_B, title: " " }, { id: ID_B, title: 7 }, null, { id: ID_A, title: "Kept" }] })).toEqual([{ id: ID_A, title: "Kept" }]);
    expect(galleryItems(null)).toEqual([]);
    expect(galleryItems({ items: "nope" })).toEqual([]);
  });
  it("is loaded in the browser, so the Playground's own render reads no gallery", () => {
    const page = readFileSync("src/app/playground/page.tsx", "utf8");
    expect(page).toContain("<MadeByLearners />");
    expect(page).not.toContain("listGallery");
    expect(readFileSync("src/app/playground/made-by-learners.tsx", "utf8").startsWith('"use client";')).toBe(true);
  });
});

describe("GET /api/gallery", () => {
  it("answers ids and titles only, at most the shown count, never kept by the browser", async () => {
    queries.listGallery.mockResolvedValueOnce([{ id: ID_A, title: "Spiral", size: 120, name: "spiral.py" }]);
    const response = await GET(new Request("https://pylabs.mahadi.net/api/gallery"));
    expect(queries.listGallery).toHaveBeenCalledWith(GALLERY_SHOWN);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ items: [{ id: ID_A, title: "Spiral" }] });
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("x-request-id")).toBeNull();
    expect(response.headers.get("x-d1-bookmark")).toBeNull();
  });
  it("says so when the read fails, so no copy of a failure is kept", async () => {
    queries.listGallery.mockRejectedValueOnce(new Error("no such column: gallery_state"));
    const response = await GET(new Request("https://pylabs.mahadi.net/api/gallery"));
    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });
});
