// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { MORE_NAV, PRIMARY_NAV, PROFILE_NAV, isActive, navTarget, visibleItems } from "../src/components/shell/nav-items";

let pathname = "/";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const { NavLink } = await import("../src/components/shell/nav-link");
const { MotionToggle } = await import("../src/components/shell/motion-toggle");

afterEach(() => {
  cleanup();
  delete document.documentElement.dataset.motion;
  document.cookie = "pylabs_motion=; max-age=0; path=/";
});

describe("nav items (P4)", () => {
  it("puts Courses, Lab, Quiz, Leaderboard and Playground at the top level", () => {
    expect(PRIMARY_NAV.map((item) => [item.label, item.href])).toEqual([
      ["Courses", "/courses"],
      ["Lab", "/lab"],
      ["Quiz", "/quizzes"],
      ["Leaderboard", "/leaderboard"],
      ["Playground", "/playground"],
    ]);
  });

  it("keeps Reference, Cheat sheets, Review and Flashcards under More, Review for learners only", () => {
    expect(MORE_NAV.map((item) => item.label)).toEqual(["Reference", "Cheat sheets", "Review", "Flashcards", "Docs"]);
    expect(visibleItems(MORE_NAV, false).map((item) => item.label)).not.toContain("Review");
    expect(visibleItems(MORE_NAV, true).map((item) => item.label)).toContain("Review");
  });

  it("offers Dashboard, XP, Certificates, Account and Files in the profile menu", () => {
    const labels = PROFILE_NAV.map((item) => item.label);
    for (const label of ["Dashboard", "XP", "Certificates", "Account", "Files"]) expect(labels).toContain(label);
  });

  it("never links to the retired Practice routes", () => {
    for (const item of [...PRIMARY_NAV, ...MORE_NAV, ...PROFILE_NAV]) expect(item.href).not.toMatch(/^\/practice/);
  });

  it.each([
    ["/courses", "Courses"],
    ["/course/python-from-scratch-v1", "Courses"],
    ["/module/basics", "Courses"],
    ["/lesson/first-program", "Courses"],
    ["/lab/module/basics", "Lab"],
    ["/quiz/first-program", "Quiz"],
    ["/exam/final", "Quiz"],
  ])("marks %s as inside %s", (path, label) => {
    expect(PRIMARY_NAV.filter((item) => isActive(item, path)).map((item) => item.label)).toEqual([label]);
  });

  it("gives client components only serialisable data (icons are functions and break server rendering)", () => {
    for (const item of [...PRIMARY_NAV, ...MORE_NAV, ...PROFILE_NAV]) {
      const target = navTarget(item);
      expect(JSON.parse(JSON.stringify(target))).toEqual(target);
    }
    const nav = readFileSync("src/components/nav.tsx", "utf8");
    expect(nav).toContain("item={navTarget(item)}");
    expect(nav).not.toMatch(/<NavLink[^>]*item=\{item\}/);
  });

  it("does not treat a shared prefix as the same section", () => {
    expect(isActive(PRIMARY_NAV[1], "/labyrinth")).toBe(false);
    expect(PRIMARY_NAV.some((item) => isActive(item, "/"))).toBe(false);
  });
});

describe("NavLink", () => {
  it("marks only the current section with aria-current", () => {
    pathname = "/lab/module/basics";
    render(
      <>
        <NavLink item={PRIMARY_NAV[0]} />
        <NavLink item={PRIMARY_NAV[1]} />
      </>,
    );
    expect(screen.getByRole("link", { name: "Lab" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "Courses" }).getAttribute("aria-current")).toBeNull();
  });
});

describe("Pause motion", () => {
  it("toggles data-motion on <html>, announces its state and remembers it in a cookie", () => {
    render(<MotionToggle initialPaused={false} />);
    const button = screen.getByRole("button", { name: "Pause motion" });
    expect(button.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(button);
    expect(button.getAttribute("aria-pressed")).toBe("true");
    expect(document.documentElement.dataset.motion).toBe("off");
    expect(document.cookie).toContain("pylabs_motion=off");
    fireEvent.click(button);
    expect(document.documentElement.dataset.motion).toBeUndefined();
    expect(document.cookie).toContain("pylabs_motion=on");
  });

  it("starts pressed when the server saw the cookie", () => {
    render(<MotionToggle initialPaused />);
    expect(screen.getByRole("button", { name: "Pause motion" }).getAttribute("aria-pressed")).toBe("true");
  });
});
