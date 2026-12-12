// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const requestAiHint = vi.hoisted(() => vi.fn());
vi.mock("@/app/actions/ai-hint", () => ({ requestAiHint }));
import { AiHint } from "@/components/ai-hint";

afterEach(() => {
  cleanup();
  requestAiHint.mockReset();
});

const props = { exerciseId: "lab:lists:last-item", code: "x = [1]\nprint(x[1])", error: "IndexError", shown: 0 };

describe("AiHint", () => {
  it("shows an AI hint as plain text with the caution and the count left", async () => {
    requestAiHint.mockResolvedValue({ ok: true, data: { hint: "<b>Look</b> at line 2.", source: "ai", left: 1 } });
    render(<AiHint {...props} onWrittenHint={vi.fn()} />);
    await act(async () => {
      fireEvent.click(screen.getByTestId("button-ai-hint"));
    });
    expect(requestAiHint).toHaveBeenCalledWith({ exerciseId: props.exerciseId, code: props.code, error: props.error, shown: 0 });
    const box = screen.getByTestId("text-ai-hint");
    expect(box.textContent).toContain("AI hint:");
    expect(box.textContent).toContain("<b>Look</b> at line 2.");
    expect(box.querySelector("b")).toBeNull();
    expect(box.textContent).toContain("AI can be wrong.");
    expect(screen.getByTestId("text-ai-hints-left").textContent).toBe("1 AI hint left today");
  });

  it("hands a written fallback to the card and shows only the reason", async () => {
    requestAiHint.mockResolvedValue({ ok: true, message: "Free AI help is used up for today. Here is the next written hint.", data: { hint: "Index -1 is the last item.", source: "written", index: 0 } });
    const onWrittenHint = vi.fn();
    render(<AiHint {...props} onWrittenHint={onWrittenHint} />);
    await act(async () => {
      fireEvent.click(screen.getByTestId("button-ai-hint"));
    });
    expect(onWrittenHint).toHaveBeenCalledWith(0, "Index -1 is the last item.");
    expect(screen.getByTestId("text-ai-hint-message").textContent).toContain("used up for today");
    expect(screen.queryByTestId("text-ai-hint")).toBeNull();
    expect(screen.queryByTestId("text-ai-hints-left")).toBeNull();
  });

  it("reports a refusal and a lost connection", async () => {
    requestAiHint.mockResolvedValueOnce({ ok: false, message: "Sign in to get AI hints." });
    render(<AiHint {...props} onWrittenHint={vi.fn()} />);
    await act(async () => {
      fireEvent.click(screen.getByTestId("button-ai-hint"));
    });
    expect(screen.getByRole("alert").textContent).toBe("Sign in to get AI hints.");
    requestAiHint.mockRejectedValueOnce(new Error("offline"));
    await act(async () => {
      fireEvent.click(screen.getByTestId("button-ai-hint"));
    });
    expect(screen.getByRole("alert").textContent).toContain("could not be loaded");
  });
});
