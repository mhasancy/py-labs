// @vitest-environment jsdom
/**
 * Improvement guide WI-2: the badge-earned moment and the lesson page's
 * streak and goal sentences. Component behaviour in jsdom, not a browser.
 */
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { emitBadgeEarned, XpToastContainer } from "@/components/xp-toast";
import { goalSentence, streakSentence } from "@/components/lesson-client";
import { ACHIEVEMENTS } from "@/lib/achievements";

vi.mock("server-only", () => ({}));
vi.mock("@/app/actions/learn", () => ({ touchLesson: vi.fn(), viewLesson: vi.fn() }));

afterEach(cleanup);

describe("badge earned moment", () => {
  it("shows the badge title and a link to all badges for each new code", () => {
    render(<XpToastContainer />);
    act(() => emitBadgeEarned(["first-lesson", "not-a-badge", "first-lesson"]));
    const cards = screen.getAllByTestId("badge-earned");
    expect(cards).toHaveLength(1);
    const title = ACHIEVEMENTS.find((badge) => badge.code === "first-lesson")!.title;
    expect(cards[0].textContent).toContain(title);
    expect(cards[0].textContent).toContain("Badge earned.");
    expect(screen.getByRole("link", { name: "See all your badges." }).getAttribute("href")).toBe("/achievements");
  });

  it("shows nothing for no codes and leaves after its time", () => {
    vi.useFakeTimers();
    try {
      render(<XpToastContainer />);
      act(() => emitBadgeEarned([]));
      act(() => emitBadgeEarned(undefined));
      expect(screen.queryByTestId("badge-earned")).toBeNull();
      act(() => emitBadgeEarned(["streak-3"]));
      expect(screen.getAllByTestId("badge-earned")).toHaveLength(1);
      act(() => { vi.advanceTimersByTime(6000); });
      expect(screen.queryByTestId("badge-earned")).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("can be dismissed", () => {
    render(<XpToastContainer />);
    act(() => emitBadgeEarned(["first-quiz"]));
    act(() => screen.getByRole("button", { name: "Dismiss badge" }).click());
    expect(screen.queryByTestId("badge-earned")).toBeNull();
  });
});

describe("lesson momentum sentences", () => {
  it("frames a new streak as a start, with no guilt", () => {
    expect(streakSentence(0)).toBe("You started a streak today. Come back tomorrow to keep it going.");
    expect(streakSentence(1)).toBe("You started a streak today. Come back tomorrow to keep it going.");
    expect(streakSentence(4)).toBe("Day 4 of your streak.");
  });

  it("states today's goal in the dashboard's terms", () => {
    expect(goalSentence({ goal: 2, done: 2, met: true })).toBe("Today: 2 of 2 activities, goal reached.");
    expect(goalSentence({ goal: 3, done: 1, met: false })).toBe("Today: 1 of 3 activities.");
    expect(goalSentence({ goal: 1, done: 1, met: true })).toBe("Today: 1 of 1 activity, goal reached.");
  });
});
