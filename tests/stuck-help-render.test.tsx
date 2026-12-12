// @vitest-environment jsdom
/** WI-21: the "Still stuck?" panel asks for lines only when opened, marks the first wrong line, and reveals line by line. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

const startLabArrange = vi.fn();
const checkLabOrder = vi.fn();
const revealLabSolutionLines = vi.fn();
vi.mock("@/app/actions/learn", () => ({
  startLabArrange: (...args: unknown[]) => startLabArrange(...args),
  checkLabOrder: (...args: unknown[]) => checkLabOrder(...args),
  revealLabSolutionLines: (...args: unknown[]) => revealLabSolutionLines(...args),
}));

import { StuckHelp } from "@/components/lab/stuck-help";

afterEach(() => {
  cleanup();
  startLabArrange.mockReset();
  checkLabOrder.mockReset();
  revealLabSolutionLines.mockReset();
});

const lines = [
  { id: "l0", text: "print(total)" },
  { id: "l1", text: "total = 0" },
  { id: "l2", text: "total += 5" },
];

describe("StuckHelp", () => {
  it("asks the server for nothing until opened, then marks the first wrong line and fills the editor on a right order", async () => {
    startLabArrange.mockResolvedValue({ ok: true, data: { lines, total: 3 } });
    const onUseCode = vi.fn();
    render(<StuckHelp exerciseId="lab:x:y" solutionViewed={false} onUseCode={onUseCode} onRevealed={vi.fn()} />);
    expect(startLabArrange).not.toHaveBeenCalled();
    expect(screen.queryByTestId("arrange-lines")).toBeNull();

    fireEvent.click(screen.getByTestId("button-arrange"));
    await screen.findByTestId("arrange-lines");
    expect(startLabArrange).toHaveBeenCalledWith("lab:x:y");

    checkLabOrder.mockResolvedValueOnce({ ok: true, data: { correct: false, firstWrong: 0 } });
    fireEvent.click(screen.getByTestId("button-check-order"));
    await waitFor(() => expect(screen.getByTestId("arrange-lines-line-0").getAttribute("data-marked")).toBe("true"));
    expect(screen.getByTestId("text-arrange-status").textContent).toContain("Line 1 is the first line out of place");
    expect(screen.getByTestId("arrange-lines-line-1").getAttribute("data-marked")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Move line 1 down" }));
    expect(screen.getByTestId("arrange-lines-line-1").getAttribute("data-marked")).toBeNull();
    checkLabOrder.mockResolvedValueOnce({ ok: true, data: { correct: true, firstWrong: -1, code: "total = 0\ntotal += 5\nprint(total)\n" } });
    fireEvent.click(screen.getByTestId("button-check-order"));
    await waitFor(() => expect(onUseCode).toHaveBeenCalledWith("total = 0\ntotal += 5\nprint(total)\n"));
    expect(checkLabOrder).toHaveBeenLastCalledWith({ taskId: "lab:x:y", order: ["l1", "l0", "l2"] });
    expect(screen.queryByTestId("arrange-lines")).toBeNull();
  });

  it("goes straight to the line reveal when arrange is skipped, and reveals only after confirming", async () => {
    startLabArrange.mockResolvedValue({ ok: true, data: { lines: null, total: 2 } });
    revealLabSolutionLines.mockResolvedValueOnce({ ok: true, data: { code: "a = 1", shown: 1, total: 2 } });
    const onRevealed = vi.fn();
    render(<StuckHelp exerciseId="lab:x:y" solutionViewed={false} onUseCode={vi.fn()} onRevealed={onRevealed} />);
    fireEvent.click(screen.getByTestId("button-arrange"));
    await screen.findByTestId("button-next-line");
    expect(screen.queryByTestId("arrange-lines")).toBeNull();

    fireEvent.click(screen.getByTestId("button-next-line"));
    expect(revealLabSolutionLines).not.toHaveBeenCalled();
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Show the next line" }));
    await waitFor(() => expect(revealLabSolutionLines).toHaveBeenCalledWith({ taskId: "lab:x:y", count: 1 }));
    expect((await screen.findByTestId("text-revealed-lines")).querySelector("code")?.textContent).toBe("a = 1");
    expect(onRevealed).toHaveBeenCalledTimes(1);

    revealLabSolutionLines.mockResolvedValueOnce({ ok: true, data: { code: "a = 1\nprint(a)", shown: 2, total: 2 } });
    fireEvent.click(screen.getByTestId("button-show-all"));
    await waitFor(() => expect(revealLabSolutionLines).toHaveBeenLastCalledWith({ taskId: "lab:x:y", count: 2 }));
    await waitFor(() => expect(screen.queryByTestId("button-next-line")).toBeNull());
    expect(screen.getByTestId("text-lines-shown").textContent).toBe("Line 2 of 2");
  });

  it("shows the server's refusal", async () => {
    startLabArrange.mockResolvedValue({ ok: false, message: "Use the written hints first." });
    render(<StuckHelp exerciseId="lab:x:y" solutionViewed onUseCode={vi.fn()} onRevealed={vi.fn()} />);
    fireEvent.click(screen.getByTestId("button-arrange"));
    expect((await screen.findByTestId("text-stuck-error")).textContent).toBe("Use the written hints first.");
  });
});
