/**
 * R6 guide page (Run it, renamed from Docs on 2026-12-07): `GuideClient` rendered to static markup. Proves the
 * head, the labelled search, the sections and the contents links,
 * not browser behaviour (filtering and the FAQ toggles need a browser).
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GuideClient } from "../src/components/guide-client";
import { FAQ_ITEMS } from "../src/lib/faq";
import { docsFacts } from "../src/lib/docs-facts";
import { STATS } from "../src/content";
import { GUIDE_AREAS, guideEntries, type GuideLimits } from "../src/lib/guide/entries";

const LIMITS: GuideLimits = {
  storageMb: 100,
  uploadsPerHour: 30,
  classesTaught: 10,
  classesJoined: 10,
  classMembers: 60,
  classNameMax: 80,
  classFileShares: 200,
  classNoteShares: 200,
  classAssignments: 100,
  assignmentNoteMax: 280,
  shareCommentMax: 1000,
};

describe("/guide (R6)", () => {
  const html = renderToStaticMarkup(<GuideClient facts={docsFacts()} faq={FAQ_ITEMS} limits={LIMITS} />);

  it("reads its counts and courses from the content bundle", () => {
    const facts = docsFacts();
    expect(facts.lessons).toBe(STATS.lessons);
    expect(facts.courses.reduce((sum, course) => sum + course.lessons, 0)).toBe(STATS.lessons);
    expect(html).toContain(`${STATS.labTasks} Lab tasks`);
    for (const course of facts.courses) expect(html).toContain(course.name);
    expect(html).not.toContain("29 Lesson quizzes");
    expect(html).not.toContain("53 Coding Challenges");
  });

  it("leads with one h1 and a labelled search field", () => {
    expect(html.match(/<h1\b/g)).toHaveLength(1);
    expect(html).toContain('aria-labelledby="docs-title"');
    expect(html).toContain("How PyLabs works");
    expect(html).toContain("Search the guide");
    expect(html).toContain('for="docs-search"');
    expect(html).toContain('id="docs-search"');
  });

  it("names every section once and links each from the contents", () => {
    expect(html).toContain('aria-label="Guide sections"');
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

  it("lists every feature area in the contents and every feature with its steps", () => {
    for (const area of GUIDE_AREAS) {
      expect(html).toContain(`id="${area.id}"`);
      if (area.id === "area-admin") continue;
      expect(html).toContain(`href="#${area.id}"`);
      expect(html).toContain(`aria-labelledby="${area.id}-title"`);
    }
    for (const entry of guideEntries(LIMITS)) {
      expect(html).toContain(`id="f-${entry.id}"`);
      expect(html).toContain(`id="f-${entry.id}-title"`);
    }
    expect(html).toContain("How to use it");
  });

  it("keeps the admin area out of the contents and closed at the end of the page (gate G6)", () => {
    expect(html).not.toContain('href="#area-admin"');
    expect(html).toMatch(/<details[^>]*id="area-admin"/);
    expect(html).not.toMatch(/<details[^>]*id="area-admin"[^>]*open/);
    expect(html.indexOf('id="area-admin"')).toBeGreaterThan(html.indexOf('id="area-comfort"'));
  });

  it("closes every FAQ answer and names its toggle state", () => {
    expect(html.match(/aria-expanded="false"/g)?.length).toBe(FAQ_ITEMS.length);
    expect(html).not.toContain('aria-expanded="true"');
  });

  it("drops the old gradients", () => {
    expect(html).not.toContain("bg-gradient-to");
  });
});
