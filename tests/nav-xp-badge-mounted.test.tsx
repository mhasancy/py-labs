// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { NavXpBadge } from "../src/components/nav-xp-badge";
import { XP_CHANNEL, XpToastContainer, emitXpToast } from "../src/components/xp-toast";

// BroadcastChannel delivery is a macrotask; let it land inside act().
const settle = () => act(() => new Promise((r) => setTimeout(r, 20)));
const xpText = () => screen.getByTestId("nav-xp").textContent;

describe("NavXpBadge mounted", () => {
  afterEach(cleanup);

  it("counts one emitted award exactly once, though it arrives by event and channel", async () => {
    render(<NavXpBadge initialXp={100} />);
    emitXpToast(50, "Lesson completed");
    await settle();
    expect(xpText()).toBe("150");
    // 150 is exactly the level 2 line (25 * 2 * 3).
    expect(screen.getByTestId("nav-level").textContent).toBe("Lv 2");
  });

  it("counts another tab's award from the channel", async () => {
    render(<NavXpBadge initialXp={100} />);
    const other = new BroadcastChannel(XP_CHANNEL);
    other.postMessage({ amount: 7, tab: "another-tab" });
    other.close();
    await settle();
    expect(xpText()).toBe("107");
  });

  it("restarts from the fresh server value when keyed on it", async () => {
    const { rerender } = render(<NavXpBadge key={100} initialXp={100} />);
    emitXpToast(50, "Lesson completed");
    await settle();
    rerender(<NavXpBadge key={150} initialXp={150} />);
    expect(xpText()).toBe("150");
  });
});

describe("XP moments", () => {
  afterEach(cleanup);

  it("shows the +XP toast and a level-up card when a same-tab award crosses a level line", async () => {
    render(
      <>
        <NavXpBadge initialXp={140} />
        <XpToastContainer />
      </>,
    );
    act(() => emitXpToast(24, "Quiz completed"));
    await settle();
    expect(screen.getByTestId("xp-toast").textContent).toContain("+24 XP");
    // 140 + 24 = 164 crosses level 2 at 150.
    const card = screen.getByTestId("level-up");
    expect(card.textContent).toContain("Level 2 reached");
    expect(card.textContent).toContain("164");
    expect(screen.getByRole("link", { name: /See your level/ }).getAttribute("href")).toBe("/xp");
  });

  it("shows no level-up card when the level stays, nor for another tab's award", async () => {
    render(
      <>
        <NavXpBadge initialXp={60} />
        <XpToastContainer />
      </>,
    );
    act(() => emitXpToast(10, "Lesson completed"));
    const other = new BroadcastChannel(XP_CHANNEL);
    other.postMessage({ amount: 500, tab: "another-tab" });
    other.close();
    await settle();
    expect(xpText()).toBe("570");
    expect(screen.queryByTestId("level-up")).toBeNull();
  });

  it("keeps one live region mounted before any award", () => {
    render(<XpToastContainer />);
    expect(screen.getByRole("status")).toBeTruthy();
  });
});
