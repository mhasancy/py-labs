// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { CopyCodeButton } from "@/components/copy-code-button";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderWithCode() {
  render(
    <div>
      <pre id="row-1">print(&quot;hi&quot;)</pre>
      <CopyCodeButton code={'print("hi")'} targetId="row-1" label="row 1" />
    </div>,
  );
  return screen.getByTestId("button-copy-row");
}

describe("CopyCodeButton", () => {
  it("writes the code to the clipboard and says Copied", async () => {
    const writeText = vi.fn(async () => {});
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    const button = renderWithCode();
    await act(async () => {
      fireEvent.click(button);
    });
    expect(writeText).toHaveBeenCalledWith('print("hi")');
    expect(button.textContent).toContain("Copied");
  });

  it("selects the shown code when the clipboard is refused", async () => {
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: vi.fn(async () => Promise.reject(new Error("denied"))) },
      configurable: true,
    });
    const button = renderWithCode();
    await act(async () => {
      fireEvent.click(button);
    });
    expect(window.getSelection()?.toString()).toBe('print("hi")');
    expect(button.textContent).toContain("Selected, press Ctrl+C");
  });
});
