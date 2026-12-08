// @vitest-environment jsdom
/**
 * The one-time message dialog: focus on Close, newest first, closes itself
 * after ten seconds, pointing at it stops the clock, and Escape closes it.
 * Proves component behaviour in jsdom, not a real browser or screen reader.
 */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { LearnerMessageModal, MESSAGE_AUTO_CLOSE_MS } from "../src/components/learner-message-modal";

const messages = [
  { id: 1, body: "Older reply", createdAt: Date.UTC(2026, 11, 1) },
  { id: 2, body: "Newer reply", createdAt: Date.UTC(2026, 11, 2) },
];

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("LearnerMessageModal", () => {
  it("opens as a labelled modal dialog with focus on Close and the newest message first", () => {
    render(<LearnerMessageModal messages={messages} onClose={() => {}} />);
    const dialog = screen.getByRole("dialog", { name: "Message from PyLabs" });
    expect(dialog).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Close" }));
    const bodies = screen.getAllByText(/reply$/).map((node) => node.textContent);
    expect(bodies).toEqual(["Newer reply", "Older reply"]);
  });

  it("closes itself after ten seconds", () => {
    const onClose = vi.fn();
    render(<LearnerMessageModal messages={messages} onClose={onClose} />);
    act(() => { vi.advanceTimersByTime(MESSAGE_AUTO_CLOSE_MS - 100); });
    expect(onClose).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(200); });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("stops the clock while the pointer is on it and resumes with the time left", () => {
    const onClose = vi.fn();
    render(<LearnerMessageModal messages={messages} onClose={onClose} />);
    const dialog = screen.getByRole("dialog");
    act(() => { vi.advanceTimersByTime(4_000); });
    fireEvent.pointerEnter(dialog);
    act(() => { vi.advanceTimersByTime(30_000); });
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.pointerLeave(dialog);
    act(() => { vi.advanceTimersByTime(5_900); });
    expect(onClose).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(200); });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes on Escape and on Close", () => {
    const onClose = vi.fn();
    render(<LearnerMessageModal messages={messages} onClose={onClose} />);
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
    cleanup();
    const again = vi.fn();
    render(<LearnerMessageModal messages={messages} onClose={again} />);
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(again).toHaveBeenCalledTimes(1);
  });
});
