import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { canonicalUrl, isNoIndexPath } from "../src/lib/seo";

const middleware = readFileSync(
  new URL("../src/middleware.ts", import.meta.url),
  "utf8",
);
const layout = readFileSync(
  new URL("../src/app/layout.tsx", import.meta.url),
  "utf8",
);
const island = readFileSync(
  new URL("../src/components/canonical-url.tsx", import.meta.url),
  "utf8",
);

describe("canonical URLs", () => {
  it("joins the origin with a clean path", () => {
    expect(canonicalUrl("/course", "https://mahadi.net")).toBe(
      "https://mahadi.net/course",
    );
    expect(canonicalUrl("/", "https://mahadi.net")).toBe("https://mahadi.net/");
  });
  it("strips querystrings, hashes and trailing slashes", () => {
    expect(canonicalUrl("/lesson/x/?a=1#y", "https://mahadi.net")).toBe(
      "https://mahadi.net/lesson/x",
    );
    expect(canonicalUrl("course/", "https://mahadi.net/")).toBe(
      "https://mahadi.net/course",
    );
  });
  it("is maintained by a null-rendering client island wired into the layout", () => {
    expect(island).toContain('"use client"');
    expect(island).toContain('link[rel="canonical"]');
    expect(island).toContain("usePathname");
    expect(layout).toContain("<CanonicalUrl />");
  });
});

describe("noindex boundaries", () => {
  it("hides private surfaces but keeps public content indexable", () => {
    for (const path of [
      "/admin",
      "/admin/learners",
      "/dashboard",
      "/account",
      "/files",
      "/search",
      "/certificate",
      "/signin?next=/files",
      "/quiz/abc",
      "/exam/final",
      "/review",
      "/playground",
    ]) {
      expect(isNoIndexPath(path)).toBe(true);
    }
    for (const path of [
      "/",
      "/course",
      "/lesson/what-is-python",
      "/module/basics",
      "/reference/string",
      "/cheatsheets",
      "/docs",
      "/quizzes",
      "/leaderboard",
      "/privacy",
    ]) {
      expect(isNoIndexPath(path)).toBe(false);
    }
  });
  it("emits an X-Robots-Tag header from the middleware", () => {
    expect(middleware).toContain("isNoIndexPath");
    expect(middleware).toContain("X-Robots-Tag");
    expect(middleware).toContain("noindex");
  });
});
