// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { STALE_RELOAD_WINDOW_MS, StaleSession } from "@/components/stale-session";

const reload = vi.fn();
const original = window.location;

beforeEach(() => {
  reload.mockReset();
  window.sessionStorage.clear();
  window.history.replaceState(null, "", "/courses/python-foundations/basics/first-program");
  Object.defineProperty(window, "location", {
    value: { ...original, pathname: "/courses/python-foundations/basics/first-program", reload },
    configurable: true,
  });
  document.body.innerHTML = "";
});

afterEach(() => {
  vi.useRealTimers();
  Object.defineProperty(window, "location", { value: original, configurable: true });
});

const signedInHeader = () => {
  document.body.innerHTML = '<nav id="navigation" data-signed-in=""></nav>';
};

describe("StaleSession", () => {
  it("does nothing when the header is signed out", () => {
    document.body.innerHTML = '<nav id="navigation"></nav>';
    render(<StaleSession />);
    expect(reload).not.toHaveBeenCalled();
  });

  it("reloads once when the header still shows a learner", () => {
    signedInHeader();
    render(<StaleSession />);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("does not reload the same page again within a minute, so it cannot loop", () => {
    vi.useFakeTimers();
    signedInHeader();
    render(<StaleSession />);
    render(<StaleSession />);
    render(<StaleSession />);
    expect(reload).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(STALE_RELOAD_WINDOW_MS);
    render(<StaleSession />);
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it("does not reload when the browser has no session storage", () => {
    signedInHeader();
    const getItem = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    render(<StaleSession />);
    expect(reload).not.toHaveBeenCalled();
    getItem.mockRestore();
  });
});
