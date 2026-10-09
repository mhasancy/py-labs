// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { NavXpBadge } from "../src/components/nav-xp-badge";
import { emitXpToast } from "../src/components/xp-toast";

// BroadcastChannel delivery is a macrotask; let it land inside act().
const settle = () => act(() => new Promise((r) => setTimeout(r, 20)));

describe("NavXpBadge mounted", () => {
  afterEach(cleanup);

  it("counts one emitted award exactly once", async () => {
    render(<NavXpBadge initialXp={100} />);
    emitXpToast(50, "Lesson completed");
    await settle();
    expect(screen.getByTestId("link-xp").textContent).toBe("150");
  });

  it("restarts from the fresh server value when keyed on it", async () => {
    const { rerender } = render(<NavXpBadge key={100} initialXp={100} />);
    emitXpToast(50, "Lesson completed");
    await settle();
    rerender(<NavXpBadge key={150} initialXp={150} />);
    expect(screen.getByTestId("link-xp").textContent).toBe("150");
  });
});
