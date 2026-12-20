// @vitest-environment jsdom
/**
 * R4 Home (/). The page is rendered on the server path (renderToString) with
 * session and progress stubbed, then the two client demos are driven in jsdom.
 * What is checked: the e2e contracts (calls to action, the ID pitch for
 * signed-out visitors only, Up next), the facts come from the bundle, the
 * server HTML holds each demo's resting state, the trace steps by hand and never
 * speaks on its own, and the order-lines sample checks and moves lines with
 * buttons only.
 */
import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

vi.mock("server-only", () => ({}));

const state = vi.hoisted(() => ({
  user: null as null | { id: number },
  lessons: {} as Record<string, { completed: boolean }>,
}));

vi.mock("@/lib/session", () => ({ currentUser: async () => state.user }));
vi.mock("@/db/queries/analytics", () => ({
  progressSnapshot: async () => ({ lessons: state.lessons, quizzes: {}, exercises: {}, xp: 42 }),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import HomePage from "../src/app/page";
import { FixItDemo } from "../src/components/home/fix-it-demo";
import { TraceDemo, traceSteps } from "../src/components/home/trace-demo";
import { OrderLinesDemo } from "../src/components/home/order-lines-demo";
import { COURSES, LESSONS, STATS, courseModules } from "../src/content";
import { pathForLesson } from "../src/lib/routes";

function media(reduce: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: query.includes("reduced-motion") ? reduce : false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
}

async function html() {
  // React marks text boundaries with empty comments; drop them to match text.
  return renderToString(await HomePage()).replaceAll("<!-- -->", "");
}

beforeEach(() => {
  state.user = null;
  state.lessons = {};
  media(true);
});
afterEach(cleanup);

describe("Home page", () => {
  it("offers a visitor the first lesson, the playground and the ID pitch", async () => {
    const page = await html();
    // Each line of the headline has its own mask, so the words are read without the markup.
    const headline = page.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1].replace(/<[^>]+>/g, "");
    expect(headline).toBe("Python, one line at a time");
    expect(page).toContain("Start lesson 1");
    expect(page).toContain("Try Python now");
    // The feature map (owner 2026-12-20): a tile for each part, the Playground first.
    expect(page).toContain('data-testid="home-feature-map"');
    expect(page.indexOf("link-feature-playground")).toBeLessThan(page.indexOf("link-feature-projects"));
    expect(page).toContain('href="/reference"');
    expect(page).toContain('id="why-sign-up"');
    expect(page).toContain("What an ID gets you");
    expect(page).toContain('data-testid="button-signup-benefits"');
    expect(page).toContain(`href="${pathForLesson(LESSONS[0].id)}"`);
    expect(page).not.toContain('data-testid="button-up-next"');
  });

  it("gives a signed-in learner the today layer and drops the pitch", async () => {
    state.user = { id: 7 };
    state.lessons = { [LESSONS[0].id]: { completed: true } };
    const page = await html();
    expect(page).toContain('data-testid="home-today"');
    expect(page).toContain("Continue learning");
    expect(page).toContain(`1 of ${LESSONS.length} lessons complete`);
    expect(page).toMatch(new RegExp(`data-testid="button-up-next"[^>]*>${LESSONS[1].title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`));
    expect(page).not.toContain('id="why-sign-up"');
  });

  it("states the real numbers and draws one line per lesson", async () => {
    const page = await html();
    for (const value of [STATS.lessons, STATS.labTasks, STATS.questions]) {
      expect(page.includes(value.toLocaleString("en-US")) || page.includes(String(value))).toBe(true);
    }
    // One line per lesson in the course map, and the first course again as the certificate's seal.
    const firstCourse = courseModules(COURSES[0].id).flatMap((unit) => unit.lessons).length;
    expect(page.match(/class="mm-bar/g)?.length).toBe(LESSONS.length + firstCourse);
  });

  it("server-renders the Fix it demo solved", async () => {
    const page = await html();
    expect(page).toContain("Practice saved");
    expect(page).toContain('data-rolled="true"');
    expect(page).not.toContain("1 test failing");
  });
});

describe("Fix it demo", () => {
  it("starts with one failing test and prints 15", () => {
    render(<FixItDemo step={0} />);
    expect(screen.getByText("1 test failing")).toBeTruthy();
    expect(screen.getByText("15")).toBeTruthy();
    expect(screen.getAllByText(/, failed/)).toHaveLength(2);
  });

  it("marks the bug line, then passes after the run", () => {
    const { container, rerender } = render(<FixItDemo step={1} />);
    expect(container.querySelector('[data-mark="bug"]')?.textContent).toContain("if n % 2 ==");
    rerender(<FixItDemo step={4} />);
    expect(container.querySelector("[data-mark]")).toBeNull();
    expect(screen.getByText("30")).toBeTruthy();
    expect(screen.getAllByText(/, passed/)).toHaveLength(3);
  });
});

describe("trace demo", () => {
  it("works out every line from the program, for both remainders", () => {
    const even = traceSteps(0);
    expect(even.at(-1)).toMatchObject({ line: 6, output: "20" });
    expect(even.at(-1)?.rows.map((row) => row.total)).toEqual([0, 8, 8, 20]);
    const odd = traceSteps(1);
    expect(odd.at(-1)?.output).toBe("8");
    // Skipped lines are never visited: line 5 runs once per number that passes the test.
    expect(even.filter((step) => step.line === 5)).toHaveLength(2);
  });

  it("rests on the finished trace when motion is reduced, and says nothing until it is driven", () => {
    render(<TraceDemo />);
    expect(screen.getByText(`step ${traceSteps(0).length} of ${traceSteps(0).length}`)).toBeTruthy();
    expect(screen.getByRole("status").textContent).toBe("");
  });

  it("starts again, steps, goes back and announces the line", () => {
    const { container } = render(<TraceDemo />);
    fireEvent.click(screen.getByTestId("button-trace-step"));
    expect(screen.getByRole("status").textContent).toContain("Line 1: four numbers");
    expect((screen.getByTestId("button-trace-back") as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByTestId("button-trace-step"));
    expect(container.querySelector('[data-mark="now"]')?.textContent).toContain("total = 0");
    fireEvent.click(screen.getByTestId("button-trace-back"));
    expect(container.querySelector('[data-mark="now"]')?.textContent).toContain("numbers =");
    fireEvent.click(screen.getByTestId("button-trace-end"));
    expect(screen.getByRole("status").textContent).toContain("Output 20.");
  });

  it("changing the number on line 4 starts a new trace with the other result", () => {
    render(<TraceDemo />);
    fireEvent.click(screen.getByRole("button", { name: "Change 0 to 1 on line 4" }));
    expect(screen.getByText(/^step 1 of/)).toBeTruthy();
    fireEvent.click(screen.getByTestId("button-trace-end"));
    expect(screen.getByRole("status").textContent).toContain("Output 8.");
  });
});

describe("order-lines sample", () => {
  it("reports lines out of place, then solves with the arrow buttons", () => {
    render(<OrderLinesDemo />);
    fireEvent.click(screen.getByTestId("button-home-order-check"));
    expect(screen.getByRole("status").textContent).toMatch(/Not yet: 4 lines are out of place/);

    // Start: total += n, print(total), total = 0, for ... ; move to the working order.
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Move up: total = 0" }));
    });
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Move up: total = 0" }));
    });
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Move up: for n in range(1, 4):" }));
    });
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Move up: for n in range(1, 4):" }));
    });
    fireEvent.click(screen.getByTestId("button-home-order-check"));
    expect(screen.getByRole("status").textContent).toBe("Right: it prints 6.");
  });

  it("never offers a move past either end", () => {
    render(<OrderLinesDemo />);
    const ups = screen.getAllByRole("button", { name: /^Move up/ }) as HTMLButtonElement[];
    const downs = screen.getAllByRole("button", { name: /^Move down/ }) as HTMLButtonElement[];
    expect(ups[0].disabled).toBe(true);
    expect(downs[downs.length - 1].disabled).toBe(true);
  });
});
