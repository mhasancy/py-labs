// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vite-plus/test";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { BANGLA_STORAGE_KEY, BanglaHead, BanglaTakeaways } from "@/components/lesson/bangla";

const notes = { draft: true, why_this_matters: "পাইথন শেখা সহজ।", key_takeaways: ["`print()` লেখা দেখায়।"] };

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe("Bangla toggle (WI-8)", () => {
  it("starts closed, opens both notes together and remembers the choice", () => {
    render(
      <>
        <BanglaHead notes={notes} />
        <BanglaTakeaways notes={notes} />
      </>,
    );
    const button = screen.getByTestId("button-bangla");
    expect(button.getAttribute("aria-pressed")).toBe("false");
    expect(screen.queryByTestId("bangla-why")).toBeNull();
    expect(screen.queryByTestId("bangla-takeaways")).toBeNull();

    fireEvent.click(button);
    expect(button.getAttribute("aria-pressed")).toBe("true");
    expect(window.localStorage.getItem(BANGLA_STORAGE_KEY)).toBe("on");
    const why = screen.getByTestId("bangla-why");
    expect(why.querySelector('[lang="bn"]')?.textContent).toContain("পাইথন");
    expect(screen.getByTestId("bangla-takeaways").querySelector('ul[lang="bn"] code')?.textContent).toBe("print()");
    expect(screen.getAllByTestId("text-bangla-draft")).toHaveLength(2);

    fireEvent.click(button);
    expect(window.localStorage.getItem(BANGLA_STORAGE_KEY)).toBeNull();
    expect(screen.queryByTestId("bangla-why")).toBeNull();
  });

  it("opens on a later page when the choice is stored, and a checked note has no draft label", () => {
    window.localStorage.setItem(BANGLA_STORAGE_KEY, "on");
    render(<BanglaHead notes={{ ...notes, draft: false }} />);
    expect(screen.getByTestId("bangla-why")).toBeTruthy();
    expect(screen.queryByTestId("text-bangla-draft")).toBeNull();
  });
});
