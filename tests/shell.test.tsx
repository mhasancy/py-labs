// @vitest-environment jsdom
/**
 * R3 shell and P4 navigation: the nav data, current-section marking, the
 * "Pause motion" control, the page transition and the course catalog that
 * feeds /courses, /course/[courseId] and Home.
 */
import { readFileSync } from "node:fs";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.pathname }));
vi.mock("server-only", () => ({}));

import {
  ADMIN_NAV,
  GUIDE_NAV,
  EXPLORE_GROUPS,
  EXPLORE_LABEL,
  EXPLORE_PRACTICE_NAV,
  EXPLORE_REFERENCE_NAV,
  MORE_NAV,
  PRIMARY_NAV,
  PROFILE_EXTRA_NAV,
  PROFILE_NAV,
  isNavActive,
} from "../src/components/shell/nav-items";
import { DrawerLink, NavLink } from "../src/components/shell/nav-link";
import { PauseMotionButton } from "../src/components/shell/pause-motion";
import { CourseCard } from "../src/components/course-card";
import { MOTION_COOKIE, motionCookieString, motionPausedFromCookie } from "../src/lib/motion-preference";
import { courseCatalog, courseOfModule, DEFAULT_COURSE_PATH, formatStudyTime, releasedCourse } from "../src/lib/course-catalog";
import { COURSES_PATH, LABS_PATH, courseHref, moduleLabHref } from "../src/lib/course-url";
import { EMPTY_PROGRESS } from "../src/lib/scoring";
import { MODULES } from "../src/content";

const read = (path: string) => readFileSync(path, "utf8").replace(/\r\n/g, "\n");
const css = read("src/app/globals.css");

afterEach(() => {
  cleanup();
  nav.pathname = "/";
  delete document.documentElement.dataset.motion;
});

describe("navigation items", () => {
  // Gate G5 (owner 2026-12-19): More became Explore, in two groups, with Interview questions and For teachers.
  it("keeps the owner's top level, Explore and profile menus in order", () => {
    expect(PRIMARY_NAV.map((item) => [item.label, item.href])).toEqual([
      ["Courses", "/courses"],
      ["Labs", "/labs"],
      ["Quizzes", "/quizzes"],
      ["Playground", "/playground"],
    ]);
    expect(EXPLORE_PRACTICE_NAV.map((item) => item.label)).toEqual(["Flashcards", "Review", "Projects", "Interview questions"]);
    expect(EXPLORE_REFERENCE_NAV.map((item) => item.label)).toEqual(["Reference", "Cheat sheets", "Leaderboard", "Classes", "For teachers"]);
    expect(MORE_NAV).toEqual([...EXPLORE_PRACTICE_NAV, ...EXPLORE_REFERENCE_NAV]);
    // Owner 2026-12-20: "Explore" became "Practice and reference", in three groups.
    expect(EXPLORE_LABEL).toBe("Practice and reference");
    expect(EXPLORE_GROUPS.map((group) => [group.title, group.items.map((item) => item.label)])).toEqual([
      ["Practise", ["Flashcards", "Review", "Projects", "Interview questions"]],
      ["Look things up", ["Reference", "Cheat sheets"]],
      ["Classes and rankings", ["Leaderboard", "Classes", "For teachers"]],
    ]);
    expect(PROFILE_NAV.map((item) => [item.label, item.href])).toEqual([
      ["Dashboard", "/dashboard"],
      ["XP and level", "/xp"],
      ["Certificates", "/certificates"],
      ["Account", "/account"],
      ["Files", "/files"],
    ]);
  });

  it("names no retired address and gives every item a unique test id", () => {
    const all = [...PRIMARY_NAV, ...MORE_NAV, ...PROFILE_NAV, ...PROFILE_EXTRA_NAV, ADMIN_NAV, GUIDE_NAV];
    for (const item of all) {
      expect(item.href).not.toMatch(/^\/(practice|course)$/);
      expect(item.href.startsWith("/practice")).toBe(false);
    }
    expect(new Set(all.map((item) => item.testId)).size).toBe(all.length);
  });

  it("stays plain data, so the server header can hand it to client islands", () => {
    // Passing a component (a function) from a server render to a client
    // component fails at runtime; JSON round-tripping proves there is none.
    const all = [...PRIMARY_NAV, ...MORE_NAV, ...PROFILE_NAV, ...PROFILE_EXTRA_NAV, ADMIN_NAV, GUIDE_NAV];
    expect(JSON.parse(JSON.stringify(all))).toEqual(all);
    const header = read("src/components/shell/site-header.tsx");
    expect(header).not.toMatch(/icon=\{[A-Z]/);
  });

  it.each([
    ["/courses", "Courses"],
    ["/courses/python-foundations", "Courses"],
    ["/courses/python-foundations/basics", "Courses"],
    ["/courses/python-foundations/basics/first-program", "Courses"],
    ["/labs", "Labs"],
    ["/labs/python-foundations/basics", "Labs"],
    ["/labs/python-foundations/basics/first-program", "Labs"],
    ["/quizzes", "Quizzes"],
    ["/quizzes/python-foundations/basics/first-program", "Quizzes"],
    ["/quizzes/python-foundations/final-exam", "Quizzes"],
    ["/playground", "Playground"],
  ])("marks %s as inside %s", (pathname, label) => {
    expect(PRIMARY_NAV.filter((item) => isNavActive(pathname, item)).map((item) => item.label)).toEqual([label]);
  });

  it.each(["/", "/lab", "/labsx", "/coursework", "/dashboard", "/reference", "/leaderboard", "/classes"])("marks no top-level section for %s", (pathname) => {
    expect(PRIMARY_NAV.some((item) => isNavActive(pathname, item))).toBe(false);
  });

  it("treats a missing pathname as no section", () => {
    expect(isNavActive(null, PRIMARY_NAV[0])).toBe(false);
  });
});

describe("NavLink and DrawerLink", () => {
  it("marks the current section with aria-current and leaves the others plain", () => {
    nav.pathname = "/labs/python-foundations/basics";
    const html = renderToStaticMarkup(
      <>
        {PRIMARY_NAV.map((item) => (
          <NavLink key={item.href} item={item} />
        ))}
      </>,
    );
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toMatch(/<a[^>]*aria-current="page"[^>]*data-testid="link-lab"/);
    expect(html).toContain("shell-link");
  });

  it("marks the current page in the mobile menu", () => {
    nav.pathname = "/review";
    render(<DrawerLink item={MORE_NAV.find((item) => item.href === "/review")!} />);
    expect(screen.getByRole("link", { name: "Review" }).getAttribute("aria-current")).toBe("page");
  });
});

describe("Pause motion", () => {
  it("keeps one label and reports its state with aria-pressed", () => {
    expect(renderToStaticMarkup(<PauseMotionButton initialPaused={false} />)).toContain('aria-pressed="false"');
    expect(renderToStaticMarkup(<PauseMotionButton initialPaused />)).toContain('aria-pressed="true"');
    expect(renderToStaticMarkup(<PauseMotionButton initialPaused />)).toContain("Pause motion");
  });

  it("sets and clears html[data-motion] and the cookie the server reads", () => {
    const writes: string[] = [];
    const descriptor = Object.getOwnPropertyDescriptor(Document.prototype, "cookie");
    Object.defineProperty(document, "cookie", { configurable: true, get: () => "", set: (value: string) => void writes.push(value) });
    try {
      render(<PauseMotionButton initialPaused={false} />);
      const button = screen.getByRole("button", { name: "Pause motion" });
      fireEvent.click(button);
      expect(document.documentElement.dataset.motion).toBe("off");
      expect(button.getAttribute("aria-pressed")).toBe("true");
      fireEvent.click(button);
      expect(document.documentElement.dataset.motion).toBeUndefined();
      expect(button.getAttribute("aria-pressed")).toBe("false");
      expect(writes).toEqual([motionCookieString(true, false), motionCookieString(false, false)]);
    } finally {
      if (descriptor) Object.defineProperty(document, "cookie", descriptor);
      else delete (document as { cookie?: string }).cookie;
    }
  });

  it("stores only 'off', for a year, and clears it with Max-Age=0", () => {
    expect(motionCookieString(true, true)).toBe(`${MOTION_COOKIE}=off; Path=/; SameSite=Lax; Max-Age=31536000; Secure`);
    expect(motionCookieString(false, false)).toBe(`${MOTION_COOKIE}=; Path=/; SameSite=Lax; Max-Age=0`);
    expect(motionPausedFromCookie("off")).toBe(true);
    expect(motionPausedFromCookie(undefined)).toBe(false);
    expect(motionPausedFromCookie("on")).toBe(false);
  });

  it("is rendered by the server into the first byte, with no inline script", () => {
    const layout = read("src/app/layout.tsx");
    expect(layout).toContain("data-motion={motionPaused ? \"off\" : undefined}");
    expect(layout).toContain("cookies()).get(MOTION_COOKIE)");
    expect(layout).toContain("<SiteFooter motionPaused={motionPaused} />");
    expect(read("src/components/shell/site-footer.tsx")).toContain("<PauseMotionButton initialPaused={motionPaused} />");
    // For teachers reaches the footer through the Explore list (Community and schools).
    expect(read("src/components/shell/site-footer.tsx")).toContain("EXPLORE_REFERENCE_NAV");
  });

  it("rests the hide-on-scroll header and smooth scrolling while paused", () => {
    expect(css).toMatch(/html\[data-motion="off"\] \.nav-scroll-hide,\nhtml\[data-motion="off"\] \.nav-scroll-hide\[data-nav-hidden="true"\] \{\n  transition: none;\n  transform: none;/);
    expect(css).toMatch(/html\[data-motion="off"\] \{\n  scroll-behavior: auto;/);
  });
});

describe("page transition", () => {
  it("wraps every page in the CSS-only page-enter animation", () => {
    const template = read("src/app/template.tsx");
    expect(template).not.toContain('"use client"');
    expect(template).toContain('className="page-enter"');
  });

  it("uses the motion tokens, never starts invisible and leaves nothing behind", () => {
    const keyframes = css.slice(css.indexOf("@keyframes page-enter"), css.indexOf("@keyframes page-enter") + 200);
    expect(keyframes).toContain("translate: 0 calc(var(--motion-rise) / 2)");
    expect(keyframes).not.toMatch(/opacity:\s*0;/);
    const rule = css.slice(css.indexOf(".page-enter {"), css.indexOf(".page-enter {") + 120);
    expect(rule).toContain("animation: page-enter var(--motion-base) var(--ease-settle);");
    // A fill mode would keep a transform on the wrapper, which would make it
    // the containing block of every position: fixed element inside a page.
    expect(rule).not.toMatch(/both|forwards/);
  });
});

describe("course catalog", () => {
  it("lists the three released courses in order, Foundations first", () => {
    const catalog = courseCatalog(EMPTY_PROGRESS);
    expect(catalog.map((summary) => [summary.course.id, summary.availability])).toEqual([
      ["python-foundations-v1", "open"],
      ["practical-python-v1", "open"],
      ["python-in-depth-v1", "open"],
    ]);
    const [foundations, practical, depth] = catalog;
    expect(foundations.href).toBe(courseHref("python-foundations-v1"));
    expect(catalog.map((summary) => summary.modules.length)).toEqual([7, 8, 7]);
    expect(catalog.reduce((total, summary) => total + summary.modules.length, 0)).toBe(MODULES.length);
    expect(foundations.completed).toBe(0);
    expect(foundations.prerequisite).toBeUndefined();
    expect(practical.prerequisite?.id).toBe("python-foundations-v1");
    expect(depth.prerequisite?.id).toBe("practical-python-v1");
  });

  it("counts completed lessons per course from the progress snapshot", () => {
    const first = MODULES[0].lessons[0].id;
    const progress = { ...EMPTY_PROGRESS, lessons: { [first]: { completed: true, viewedAt: 1 } } };
    expect(courseCatalog(progress)[0].completed).toBe(1);
  });

  it("resolves only released course ids and finds a module's course", () => {
    expect(releasedCourse("python-foundations-v1")?.id).toBe("python-foundations-v1");
    expect(releasedCourse("python-from-scratch-v1")).toBeUndefined();
    expect(releasedCourse("nope")).toBeUndefined();
    expect(courseOfModule(MODULES[0]).id).toBe("python-foundations-v1");
    expect(courseOfModule(MODULES.find((m) => m.id === "depth-projects")!).id).toBe("python-in-depth-v1");
    expect(courseOfModule(MODULES.find((m) => m.id === "exam-skills")!).id).toBe("python-foundations-v1");
    expect(DEFAULT_COURSE_PATH).toBe("/courses/python-foundations");
  });

  it("formats study time in hours and minutes", () => {
    expect(formatStudyTime(45)).toBe("45 min");
    expect(formatStudyTime(120)).toBe("2 h");
    expect(formatStudyTime(200)).toBe("3 h 20 min");
  });

  it("builds the Lab and course paths", () => {
    expect([COURSES_PATH, LABS_PATH, moduleLabHref("python-foundations-v1", "basics"), courseHref("x-v1")]).toEqual([
      "/courses",
      "/labs",
      "/labs/python-foundations/basics",
      "/courses/x",
    ]);
  });

  it("renders a coming-soon card with its prerequisite and no link", () => {
    // Every course is released, so the coming-soon state is checked on a copy.
    const practical = { ...courseCatalog(EMPTY_PROGRESS)[1], availability: "coming-soon" as const, href: undefined };
    const html = renderToStaticMarkup(<CourseCard summary={practical} signedIn={false} />);
    expect(html).toContain("Coming soon");
    expect(html).toContain("Builds on Python Foundations.");
    expect(html).toContain("Opens to everyone when it is released.");
    expect(html).not.toContain("<a");
  });

  it("renders the open course with its link and, when signed in, progress", () => {
    const foundations = courseCatalog(EMPTY_PROGRESS)[0];
    const html = renderToStaticMarkup(<CourseCard summary={foundations} signedIn />);
    expect(html).toContain('href="/courses/python-foundations"');
    expect(html).toContain("Your progress");
    expect(html).not.toContain("Coming soon");
  });
});

beforeEach(() => {
  nav.pathname = "/";
});
