import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vite-plus/test";
vi.mock("server-only", () => ({}));
import { isLessonHref, parseLastLesson } from "@/lib/last-lesson";
import { pathForLesson } from "@/lib/routes";

const read = (file: string) => fs.readFileSync(path.resolve(__dirname, "..", file), "utf-8");

describe("the lesson to continue from", () => {
  it("accepts every real lesson address", () => {
    expect(isLessonHref(pathForLesson("variables-constants"))).toBe(true);
    expect(isLessonHref(pathForLesson("first-program"))).toBe(true);
  });

  it("refuses anything that could send a visitor off the site or off the lessons", () => {
    for (const href of ["https://example.com/courses/a/b/c", "//example.com/a/b", "/courses/a/b", "/courses/a/b/c/d", "/labs/a/b/c", "javascript:alert(1)", "/courses/a/b/c?x=1", 42, null]) {
      expect(isLessonHref(href)).toBe(false);
    }
  });

  it("reads a stored value only when it is whole and safe", () => {
    expect(parseLastLesson(JSON.stringify({ href: "/courses/a/b/c", title: "Loops" }))).toEqual({ href: "/courses/a/b/c", title: "Loops" });
    expect(parseLastLesson(JSON.stringify({ href: "https://example.com", title: "Loops" }))).toBeNull();
    expect(parseLastLesson(JSON.stringify({ href: "/courses/a/b/c", title: "  " }))).toBeNull();
    expect(parseLastLesson("not json")).toBeNull();
    expect(parseLastLesson(null)).toBeNull();
    expect(parseLastLesson(JSON.stringify({ href: "/courses/a/b/c", title: "x".repeat(500) }))!.title).toHaveLength(120);
  });
});

describe("the phone tab bar", () => {
  it("takes its sections from the one navigation list", () => {
    const source = read("src/components/shell/bottom-tabs.tsx");
    expect(source).toContain("PRIMARY_NAV.map");
    expect(source).toContain('aria-label="Sections"');
  });

  it("leaves room at the foot of the page and hides from tablet width up", () => {
    const css = read("src/app/trace.css");
    const source = read("src/components/shell/bottom-tabs.tsx");
    expect(source).toContain('<div className="bottom-tabs-space" aria-hidden="true" />');
    expect(css).toMatch(/\.bottom-tabs-space\s*\{\s*block-size:/);
    expect(css).toMatch(/@media \(width >= 48rem\)\s*\{\s*\.bottom-tabs,\s*\.bottom-tabs-space\s*\{\s*display: none;/);
  });
});

describe("where the new navigation is mounted", () => {
  it("puts the Continue link in the header, before the theme switch", () => {
    const header = read("src/components/shell/site-header.tsx");
    expect(header).toContain('import { ContinueLink } from "./continue-link";');
    expect(header.indexOf("<ContinueLink />")).toBeGreaterThan(-1);
    expect(header.indexOf("<ContinueLink />")).toBeLessThan(header.indexOf("<ThemeToggle"));
  });

  it("mounts the phone tab bar once, in the root layout", () => {
    const layout = read("src/app/layout.tsx");
    expect(layout.match(/<BottomTabs \/>/g)).toHaveLength(1);
  });
});
