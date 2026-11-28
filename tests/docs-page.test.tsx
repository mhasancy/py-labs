/**
 * R6 docs page (Run it): `DocsClient` rendered to static markup. Proves the
 * hero, the labelled search, the numbered sections and the contents links,
 * not browser behaviour (filtering and the FAQ toggles need a browser).
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DocsClient } from "../src/components/docs-client";
import { FAQ_ITEMS } from "../src/lib/faq";
import { docsFacts } from "../src/lib/docs-facts";
import { STATS } from "../src/content";

describe("/docs (R6)", () => {
  const html = renderToStaticMarkup(<DocsClient facts={docsFacts()} faq={FAQ_ITEMS} />);

  it("reads its counts and courses from the content bundle", () => {
    const facts = docsFacts();
    expect(facts.lessons).toBe(STATS.lessons);
    expect(facts.courses.reduce((sum, course) => sum + course.lessons, 0)).toBe(STATS.lessons);
    expect(html).toContain(`${STATS.labTasks} Lab Tasks`);
    for (const course of facts.courses) expect(html).toContain(course.name);
    expect(html).not.toContain("29 Lesson Quizzes");
    expect(html).not.toContain("53 Coding Challenges");
  });

  it("leads with one h1 in the Run it hero and a labelled search field", () => {
    expect(html.match(/<h1\b/g)).toHaveLength(1);
    expect(html).toContain('aria-labelledby="docs-title"');
    expect(html).toContain("Learn Everything You Can Do on");
    expect(html).toContain("search the guide");
    expect(html).toContain('for="docs-search"');
    expect(html).toContain('id="docs-search"');
  });

  it("numbers every section once and links each from the contents", () => {
    expect(html).toContain('aria-label="Documentation sections"');
    expect(html).toContain("Section 01");
    expect(html).toContain("Section 12");
    expect(html).not.toMatch(/>\d+\. [A-Z]/);
    const ids = [
      "getting-started",
      "curriculum-lessons",
      "playground",
      "quizzes-exams-certificates",
      "drive-storage",
      "practice-flashcards",
      "xp-leaderboard",
      "security-recovery",
      "shortcuts-tips",
      "accessibility-font-size",
      "feedback-support",
      "faq",
    ];
    for (const id of ids) {
      expect(html).toContain(`id="${id}"`);
      expect(html).toContain(`href="#${id}"`);
      expect(html).toContain(`aria-labelledby="${id}-title"`);
    }
  });

  it("closes every FAQ answer and names its toggle state", () => {
    expect(html.match(/aria-expanded="false"/g)?.length).toBe(FAQ_ITEMS.length);
    expect(html).not.toContain('aria-expanded="true"');
  });

  it("drops the old gradients", () => {
    expect(html).not.toContain("bg-gradient-to");
  });
});
