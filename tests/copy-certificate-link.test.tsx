// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CopyCertificateLinkButton } from "@/components/copy-certificate-link-button";

const PATH = "/certificate/verify/12345678-1234-4234-8234-123456789abc";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const setClipboard = (writeText: (text: string) => Promise<void>) =>
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });

describe("CopyCertificateLinkButton", () => {
  it("copies the full verification address and says so", async () => {
    const writeText = vi.fn(async () => {});
    setClipboard(writeText);
    render(<CopyCertificateLinkButton path={PATH} />);
    await act(async () => {
      fireEvent.click(screen.getByTestId("button-copy-certificate-link"));
    });
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}${PATH}`);
    expect(screen.getByTestId("button-copy-certificate-link").textContent).toBe("Link copied");
    expect(screen.getByRole("status").textContent).toContain("Link copied");
    expect(screen.queryByTestId("text-certificate-link")).toBeNull();
  });

  it("shows the address to copy by hand when the clipboard is blocked", async () => {
    setClipboard(async () => {
      throw new Error("blocked");
    });
    render(<CopyCertificateLinkButton path={PATH} />);
    await act(async () => {
      fireEvent.click(screen.getByTestId("button-copy-certificate-link"));
    });
    expect(screen.getByTestId("button-copy-certificate-link").textContent).toBe("Copy link");
    expect(screen.getByTestId("text-certificate-link").textContent).toContain(`${window.location.origin}${PATH}`);
  });
});
