/** Home names teachers, AI hints and flashcards (plan V9, owner answer R1, 2026-12-14). */
import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vite-plus/test";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/session", () => ({ currentUser: async () => null }));
vi.mock("@/db/queries/analytics", () => ({
  progressSnapshot: async () => ({ lessons: {}, quizzes: {}, exercises: {}, xp: 0 }),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import HomePage from "../src/app/page";
import { ACCOUNT_BENEFITS } from "../src/components/signup-benefits";

async function html() {
  return renderToString(await HomePage()).replaceAll("<!-- -->", "");
}

describe("Home for a visitor", () => {
  it("links teachers to /teachers after Open playground", async () => {
    const page = await html();
    expect(page).toMatch(/<a [^>]*href="\/teachers"[^>]*>\s*I teach a class\s*<\/a>/);
    expect(page.indexOf("Open playground")).toBeLessThan(page.indexOf("I teach a class"));
  });

  it("lists AI hints and flashcards under What an ID gets you", async () => {
    const page = await html();
    expect(page).toContain("AI hints when you are stuck");
    expect(page).toContain("Flashcards and review");
  });

  it("keeps every earlier item and grows the list to 12", () => {
    expect(ACCOUNT_BENEFITS).toHaveLength(12);
    for (const title of ["It remembers where you stopped", "Your marks are kept", "A drive for your own files", "Wrong answers come back", "The same place on every device"]) {
      expect(ACCOUNT_BENEFITS.map((item) => item.title)).toContain(title);
    }
  });
});
