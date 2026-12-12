// @vitest-environment jsdom
/**
 * "Show me on the leaderboard" on the account page (WI-22): one press flips
 * the switch, the server's answer is read out, and the switch follows the
 * server (a failed save goes back). Mocked action; the server rules are in
 * tests/integration/leaderboard-privacy.test.ts.
 */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

const actions = vi.hoisted(() => ({ setMyLeaderboardVisibility: vi.fn() }));
vi.mock("@/app/actions/auth", () => actions);

import { LeaderboardVisibilityForm } from "../src/components/leaderboard-visibility-form";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("LeaderboardVisibilityForm", () => {
  it("turns the learner off the board in one press and says so", async () => {
    actions.setMyLeaderboardVisibility.mockResolvedValue({ ok: true, message: "You have left the leaderboard. Others no longer see you there.", shown: false });
    render(<LeaderboardVisibilityForm initialShown />);
    const toggle = screen.getByTestId("switch-leaderboard-visibility");
    expect(toggle.getAttribute("role")).toBe("switch");
    expect(toggle.getAttribute("aria-checked")).toBe("true");
    expect(screen.getByText("Others see your first name, last initial and XP. Turn this off to leave the board.")).toBeTruthy();

    await act(async () => { fireEvent.click(toggle); });
    expect(actions.setMyLeaderboardVisibility).toHaveBeenCalledWith(false);
    expect(toggle.getAttribute("aria-checked")).toBe("false");
    expect(screen.getByTestId("text-leaderboard-visibility-status").textContent).toContain("You have left the leaderboard.");
  });

  it("goes back when the save is refused", async () => {
    actions.setMyLeaderboardVisibility.mockResolvedValue({ ok: false, message: "Please wait before trying again.", shown: true });
    render(<LeaderboardVisibilityForm initialShown={false} />);
    const toggle = screen.getByTestId("switch-leaderboard-visibility");
    await act(async () => { fireEvent.click(toggle); });
    expect(actions.setMyLeaderboardVisibility).toHaveBeenCalledWith(true);
    expect(toggle.getAttribute("aria-checked")).toBe("false");
    expect(screen.getByTestId("text-leaderboard-visibility-status").textContent).toBe("Please wait before trying again.");
  });
});
