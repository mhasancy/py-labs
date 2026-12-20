/** The row of practice and reference links under the header (owner 2026-12-20: every part should be visible). */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.pathname }));
vi.mock("server-only", () => ({}));

import { MORE_NAV } from "../src/components/shell/nav-items";
import { QuickLinks } from "../src/components/shell/quick-links";

describe("QuickLinks", () => {
  it("links every practice and reference page and the guide, and marks the current one", () => {
    nav.pathname = "/review";
    const html = renderToStaticMarkup(<QuickLinks />);
    for (const item of MORE_NAV) expect(html).toContain(`href="${item.href}"`);
    expect(html).toContain('href="/guide"');
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toMatch(/<a[^>]*href="\/review"[^>]*aria-current="page"|<a[^>]*aria-current="page"[^>]*href="\/review"/);
  });

  it("stays off Home, the Playground and admin, which have their own ways in", () => {
    for (const pathname of ["/", "/playground", "/admin/files"]) {
      nav.pathname = pathname;
      expect(renderToStaticMarkup(<QuickLinks />)).toBe("");
    }
  });
});
