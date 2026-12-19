// @vitest-environment jsdom
/**
 * WI-3a in the page: a term button in build-time HTML opens its definition,
 * works from the keyboard, closes on a second press or Escape, and the
 * terms the text never names are listed after the notes.
 */
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), prefetch: vi.fn() }), usePathname: () => "/" }));

const { GlossaryTerms, MoreTerms } = await import("@/components/lesson/glossary-terms");

const terms = [
  { id: "string-split", name: "split()", summary: "Split text into a list of pieces.", href: "/reference/string/string-split", inText: true },
  { id: "string-strip", name: "strip()", summary: "Remove whitespace from both ends.", href: "/reference/string/string-strip", inText: false },
];
const html = '<p>Use <button type="button" class="term" data-term="string-split" aria-haspopup="dialog"><code>split()</code></button> to cut text.</p>';

function page() {
  return render(
    <GlossaryTerms terms={terms}>
      <div className="prose-lesson" dangerouslySetInnerHTML={{ __html: html }} />
      <MoreTerms terms={terms.filter((term) => !term.inText)} />
    </GlossaryTerms>,
  );
}

afterEach(cleanup);

describe("glossary terms", () => {
  it("opens the definition with a link to the reference", async () => {
    page();
    const button = screen.getByRole("button", { name: "split()" });
    fireEvent.pointerOver(button);
    fireEvent.click(button);
    // The first open in a file loads the popover module; a slow machine needs more than the default second.
    const popover = await screen.findByTestId("glossary-popover", {}, { timeout: 10_000 });
    expect(popover.textContent).toContain("Split text into a list of pieces.");
    expect(screen.getByRole("link", { name: /Open in the reference/ }).getAttribute("href")).toBe("/reference/string/string-split");
    expect(button.getAttribute("aria-expanded")).toBe("true");
  });

  it("a second press on the term closes it", async () => {
    page();
    const button = screen.getByRole("button", { name: "split()" });
    fireEvent.click(button);
    await screen.findByTestId("glossary-popover");
    fireEvent.click(button);
    await waitFor(() => expect(screen.queryByTestId("glossary-popover")).toBeNull());
    expect(button.getAttribute("aria-expanded")).toBe("false");
  });

  it("opens from the keyboard and Escape returns focus to the term", async () => {
    page();
    const button = screen.getByRole("button", { name: "split()" });
    button.focus();
    fireEvent.focus(button);
    // Enter or Space on a button is a click with no pointer behind it.
    fireEvent.click(button, { detail: 0 });
    const popover = await screen.findByTestId("glossary-popover");
    await act(async () => {
      fireEvent.keyDown(popover, { key: "Escape" });
    });
    await waitFor(() => expect(screen.queryByTestId("glossary-popover")).toBeNull());
    expect(document.activeElement).toBe(button);
  });

  it("lists the terms the text never names, and they open too", async () => {
    page();
    expect(screen.getByTestId("more-terms").textContent).toBe("Also in the reference: strip()");
    fireEvent.click(screen.getByRole("button", { name: "strip()" }));
    expect((await screen.findByTestId("glossary-popover")).textContent).toContain("Remove whitespace from both ends.");
  });

  it("ignores clicks that are not on a term", () => {
    page();
    fireEvent.click(screen.getByText(/to cut text/));
    expect(screen.queryByTestId("glossary-popover")).toBeNull();
  });

  it("renders nothing for an empty list", () => {
    const { container } = render(<MoreTerms terms={[]} />);
    expect(container.innerHTML).toBe("");
  });
});
