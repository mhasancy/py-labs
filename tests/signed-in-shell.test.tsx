// @vitest-environment jsdom
// @vitest-environment-options {"url":"https://pylabs.mahadi.net/courses/python-foundations/basics/variables-constants"}
import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { SHELL_ATTRIBUTE, SHELL_REFRESH_LIMIT, SHELL_REFRESH_WINDOW_MS, SHELL_REVEAL_AFTER_MS, SignedInShell, hasShellCookie } from "@/components/signed-in-shell";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

const setShellCookie = () => {
  document.cookie = "pylabs_shell=1; Path=/; Secure; SameSite=Lax";
};

beforeEach(() => {
  refresh.mockReset();
  window.sessionStorage.clear();
  document.cookie = "pylabs_shell=; Path=/; Max-Age=0; Secure";
  document.documentElement.setAttribute(SHELL_ATTRIBUTE, "");
});

afterEach(() => {
  vi.useRealTimers();
  document.documentElement.removeAttribute(SHELL_ATTRIBUTE);
});

describe("SignedInShell", () => {
  it("reads only the exact shell cookie", () => {
    expect(hasShellCookie("a=1; pylabs_shell=1")).toBe(true);
    expect(hasShellCookie("pylabs_shell=0; xpylabs_shell=1")).toBe(false);
    expect(hasShellCookie("")).toBe(false);
  });

  it("does nothing on a normal page, so a full render makes no extra request", () => {
    render(<SignedInShell />);
    expect(refresh).not.toHaveBeenCalled();
  });

  it("asks for the signed-in parts once, removes the cookie and shows the header's buttons again", () => {
    vi.useFakeTimers();
    setShellCookie();
    const { rerender } = render(<SignedInShell />);
    rerender(<SignedInShell />);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(hasShellCookie(document.cookie)).toBe(false);
    act(() => {
      vi.advanceTimersByTime(SHELL_REVEAL_AFTER_MS);
    });
    expect(document.documentElement.hasAttribute(SHELL_ATTRIBUTE)).toBe(false);
  });

  it("stops a quick run of shell loads with one full render, so a failing refresh cannot loop", () => {
    vi.useFakeTimers();
    vi.setSystemTime(1_000_000);
    const reload = vi.fn();
    const original = window.location;
    Object.defineProperty(window, "location", { value: { ...original, pathname: original.pathname, reload }, configurable: true });
    try {
      for (let load = 0; load < SHELL_REFRESH_LIMIT; load++) {
        setShellCookie();
        render(<SignedInShell />).unmount();
        vi.advanceTimersByTime(1_000);
      }
      expect(refresh).toHaveBeenCalledTimes(SHELL_REFRESH_LIMIT);
      expect(reload).not.toHaveBeenCalled();
      setShellCookie();
      render(<SignedInShell />).unmount();
      expect(refresh).toHaveBeenCalledTimes(SHELL_REFRESH_LIMIT);
      expect(reload).toHaveBeenCalledTimes(1);
      expect(document.cookie).toContain("pylabs_noshell=1");
      // A reload of the page after the run has ended refreshes normally again.
      vi.advanceTimersByTime(SHELL_REFRESH_WINDOW_MS + 1);
      setShellCookie();
      render(<SignedInShell />).unmount();
      expect(refresh).toHaveBeenCalledTimes(SHELL_REFRESH_LIMIT + 1);
    } finally {
      Object.defineProperty(window, "location", { value: original, configurable: true });
    }
  });

  it("is wired into the layout, with the header's sign-in buttons hidden only while a shell page refreshes", () => {
    const layout = readFileSync("src/app/layout.tsx", "utf8");
    expect(layout).toContain("<SignedInShell />");
    expect(layout).toContain("c.trim()==='pylabs_shell=1'");
    expect(layout).toContain("setAttribute('data-shell','')");
    expect(readFileSync("src/components/shell/site-header.tsx", "utf8")).toContain('data-guest-auth=""');
    expect(readFileSync("src/app/globals.css", "utf8")).toMatch(/html\[data-shell\] \[data-guest-auth\] \{\s*visibility: hidden;/);
  });
});
