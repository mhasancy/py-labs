import { readFileSync } from "node:fs";
import { describe, expect, it } from "vite-plus/test";
import { canonicalUrl, isNoIndexPath, isNoIndexUrl, serializeJsonLd } from "../src/lib/seo";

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
      "/certificate/verify/abc",
      "/certificates",
      "/certificates/python-foundations",
      "/signin?next=/files",
      "/quizzes/python-foundations/basics/exam",
      "/quizzes/python-foundations/final-exam",
      "/quizzes/python-foundations/placement-exam",
      "/review",
      "/leaderboard",
      "/leaderboard/practical-python",
    ]) {
      expect(isNoIndexPath(path)).toBe(true);
    }
    for (const path of [
      "/",
      "/courses",
      "/courses/python-foundations",
      "/courses/python-foundations/basics",
      "/courses/python-foundations/basics/introduction-to-python",
      "/labs/python-foundations/basics/first-program",
      "/reference/string",
      "/cheatsheets",
      "/cheatsheets/python-foundations/basics",
      "/guide",
      "/quizzes",
      "/quizzes?kind=trace",
      "/quizzes/python-foundations",
      "/quizzes/python-foundations/basics",
      "/quizzes/python-foundations/basics/first-program",
      "/quizzesque",
      "/playground",
      "/privacy",
    ]) {
      expect(isNoIndexPath(path)).toBe(false);
    }
  });
  it("keeps the blank Playground indexable and every opened file out", () => {
    expect(isNoIndexUrl("/playground")).toBe(false);
    expect(isNoIndexUrl("/playground", "")).toBe(false);
    expect(isNoIndexUrl("/playground", "?")).toBe(false);
    expect(isNoIndexUrl("/playground", "?fileId=12")).toBe(true);
    expect(isNoIndexUrl("/playground", "?snippet=lists-1")).toBe(true);
    expect(isNoIndexUrl("/playground", "?template=turtle-star")).toBe(true);
    expect(isNoIndexUrl("/playground?link=abc")).toBe(true);
    // Querystrings elsewhere change nothing.
    expect(isNoIndexUrl("/courses", "?tab=all")).toBe(false);
    expect(isNoIndexUrl("/dashboard")).toBe(true);
  });
  it("emits an X-Robots-Tag header from the middleware", () => {
    expect(middleware).toContain("isNoIndexUrl(request.nextUrl.pathname, request.nextUrl.search)");
    expect(middleware).toContain("X-Robots-Tag");
    expect(middleware).toContain("noindex");
  });
});

describe("serializeJsonLd", () => {
  it("keeps a learner-controlled label from closing the script element", () => {
    const label = '</script><img src=x onerror=alert(1)>&';
    const html = serializeJsonLd({ name: label });
    expect(html).not.toMatch(/[<>&]/);
    // The escapes are ordinary JSON, so the value parses back unchanged.
    expect(JSON.parse(html)).toEqual({ name: label });
  });

  it("is what the root layout renders", () => {
    expect(layout).toContain("serializeJsonLd(jsonLd)");
    expect(layout).not.toContain("JSON.stringify(jsonLd)");
  });

  it("is what the breadcrumb component renders", () => {
    const crumbs = readFileSync(new URL("../src/components/crumbs.tsx", import.meta.url), "utf8");
    expect(crumbs).toContain("serializeJsonLd(jsonLd)");
    expect(crumbs).not.toContain("JSON.stringify(jsonLd)");
  });
});
