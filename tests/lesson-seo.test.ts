import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vite-plus/test";

vi.mock("server-only", () => ({}));

import { LESSONS, REFERENCE } from "../src/content";
import {
  DESCRIPTION_MAX,
  LESSON_SEO_TITLES,
  lessonJsonLd,
  lessonSeoTitle,
  referenceSeoTitle,
  seoDescription,
} from "../src/lib/lesson-seo";

const EM_DASH = String.fromCharCode(0x2014);
/** The root layout's title template adds " · PyLabs" (9 characters). */
const SUFFIX = " · PyLabs";

describe("lesson search titles", () => {
  it("covers every lesson, and only real lessons", () => {
    const ids = LESSONS.map((lesson) => lesson.id).sort();
    expect(Object.keys(LESSON_SEO_TITLES).sort()).toEqual(ids);
  });
  it("keeps every title unique, short enough for a results page and free of the em dash", () => {
    const titles = Object.values(LESSON_SEO_TITLES);
    expect(new Set(titles).size).toBe(titles.length);
    for (const title of titles) {
      expect((title + SUFFIX).length, title).toBeLessThanOrEqual(62);
      expect(title).not.toContain(EM_DASH);
      expect(title).toMatch(/python/i);
    }
  });
  it("falls back to the visible title for an unknown lesson", () => {
    expect(lessonSeoTitle("no-such-lesson", "Visible")).toBe("Visible");
  });
  it("gives every lesson a unique description that fits", () => {
    const descriptions = LESSONS.map((lesson) => seoDescription(lesson.summary));
    expect(new Set(descriptions).size).toBe(descriptions.length);
    for (const text of descriptions) {
      expect(text.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
      expect(text.length).toBeGreaterThan(70);
    }
  });
});

describe("seoDescription", () => {
  it("keeps short text as it is, minus code backticks", () => {
    expect(seoDescription("Use `print()` to show text.")).toBe("Use print() to show text.");
  });
  it("cuts long text at a word and ends it with a full stop", () => {
    const long = "word ".repeat(60);
    const cut = seoDescription(long, 40);
    expect(cut.length).toBeLessThanOrEqual(40);
    expect(cut.endsWith("word.")).toBe(true);
  });
});

describe("lesson structured data", () => {
  const base = {
    id: "for-loop",
    title: "Definite iteration and for loops",
    summary: "Repeat work for every item with for loops.",
    minutes: 8,
    path: "/courses/python-foundations/flow/for-loop",
    courseName: "Python Foundations",
    coursePath: "/courses/python-foundations",
    moduleTitle: "Operators and Control Flow",
  };
  it("describes the lesson as a free LearningResource inside its course", () => {
    const data = lessonJsonLd(base);
    const [resource] = data["@graph"];
    expect(resource["@type"]).toBe("LearningResource");
    expect(resource.isAccessibleForFree).toBe(true);
    expect(resource.timeRequired).toBe("PT8M");
    expect(resource.url).toMatch(/\/courses\/python-foundations\/flow\/for-loop$/);
    expect((resource.isPartOf as { name: string }).name).toBe("Python Foundations");
    expect(data["@graph"]).toHaveLength(1);
  });
  it("adds an FAQPage only from the lesson's own visible questions", () => {
    const data = lessonJsonLd({
      ...base,
      faq: [
        { question: "Does `range(5)` include 5?", answer: "No, it stops at 4." },
        { question: " ", answer: "dropped" },
      ],
    });
    const faq = data["@graph"][1] as { "@type": string; mainEntity: { name: string }[] };
    expect(faq["@type"]).toBe("FAQPage");
    expect(faq.mainEntity).toHaveLength(1);
    expect(faq.mainEntity[0].name).toBe("Does range(5) include 5?");
  });
  it("adds dateModified only when the page gives one", () => {
    const [withDate] = lessonJsonLd({ ...base, dateModified: "2026-11-28T00:00:00.000Z" })["@graph"];
    expect(withDate.dateModified).toBe("2026-11-28T00:00:00.000Z");
    const [withoutDate] = lessonJsonLd(base)["@graph"];
    expect(withoutDate).not.toHaveProperty("dateModified");
  });
  it("heads the lesson with its search title and shows the same updated date", () => {
    const header = readFileSync(new URL("../src/components/lesson/lesson-header.tsx", import.meta.url), "utf8");
    expect(header).toContain("title={lessonSeoTitle(lesson.id, lesson.title)}");
    expect(header).not.toContain("Lesson: ${");
    expect(header).toContain("CONTENT_UPDATED");
    const page = readFileSync(new URL("../src/app/courses/[course]/[module]/[lesson]/page.tsx", import.meta.url), "utf8");
    expect(page).toContain("dateModified: CONTENT_UPDATED.toISOString()");
  });
  it("describes the Playground as a free web app and Projects as an ordered list", () => {
    const playground = readFileSync(new URL("../src/app/playground/page.tsx", import.meta.url), "utf8");
    expect(playground).toContain('"@type": "WebApplication"');
    expect(playground).toContain("<JsonLd data={playgroundJsonLd()} />");
    const projects = readFileSync(new URL("../src/app/projects/page.tsx", import.meta.url), "utf8");
    expect(projects).toContain('"@type": "ItemList"');
    expect(projects).toContain("<JsonLd data={projectsJsonLd(groups)} />");
  });
  it("is rendered by the lesson page through JsonLd, which escapes it", () => {
    const page = readFileSync(new URL("../src/app/courses/[course]/[module]/[lesson]/page.tsx", import.meta.url), "utf8");
    expect(page).toContain("lessonJsonLd(");
    expect(page).toContain("<JsonLd data={structured} />");
    expect(page).toContain("faq: lesson.enriched.faq");
  });
});

describe("reference search titles", () => {
  it("is unique for every entry and names functions and methods", () => {
    const titles = REFERENCE.flatMap((group) => group.entries.map((entry) => referenceSeoTitle(entry, group.category)));
    expect(new Set(titles).size).toBe(titles.length);
    expect(referenceSeoTitle({ name: "abs()", signature: "abs(num)" }, "builtin")).toBe("Python abs() function: syntax and examples");
    expect(referenceSeoTitle({ name: "split()", signature: "str.split(sep=None)" }, "string")).toBe(
      "Python str.split() method: syntax and examples",
    );
  });
});

describe("site-wide metadata", () => {
  const layout = readFileSync(new URL("../src/app/layout.tsx", import.meta.url), "utf8");
  it("lists the three real courses, not one made-up course", () => {
    for (const name of ["Python Foundations", "Practical Python", "Python in Depth"]) expect(layout).toContain(name);
    expect(layout).not.toContain("Python from Scratch");
  });
  it("ships a share image that exists", () => {
    expect(layout).toContain('url: "/og-image.png"');
    const png = readFileSync(new URL("../public/og-image.png", import.meta.url));
    // PNG signature, then a 1200 by 630 IHDR.
    expect(png.subarray(1, 4).toString()).toBe("PNG");
    expect(png.readUInt32BE(16)).toBe(1200);
    expect(png.readUInt32BE(20)).toBe(630);
  });
  it("has no page title that repeats the site name the template adds", () => {
    for (const page of ["terms", "privacy"]) {
      const source = readFileSync(new URL(`../src/app/${page}/page.tsx`, import.meta.url), "utf8");
      expect(source).not.toMatch(/title: "[^"]*\| PyLabs"/);
    }
  });
});
