// @vitest-environment jsdom
/**
 * The Playground's Share button (WI-19 step 1): a new program is named and
 * saved first (playground.py by default), an unsaved change is saved under
 * its own file, and then the Files share dialog opens and reports where the
 * other learner finds the file. Proves component wiring in jsdom with mocked
 * server actions; the server checks themselves are in critical-paths.test.ts.
 */
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

const actions = vi.hoisted(() => ({
  listOwnFileShares: vi.fn(),
  revokeOwnFileShare: vi.fn(),
  shareOwnFileWithAdmin: vi.fn(),
  shareOwnFileWithUser: vi.fn(),
}));
vi.mock("@/app/actions/files", () => actions);

import { PlaygroundShare, SHARE_DEFAULT_NAME } from "../src/components/playground-share";

beforeEach(() => {
  actions.listOwnFileShares.mockResolvedValue({ ok: true, shares: [] });
  actions.shareOwnFileWithUser.mockResolvedValue({ ok: true, message: "Shared with flowfriend." });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("PlaygroundShare", () => {
  it("asks for a name before the first save, defaulting to playground.py, then opens the share dialog", async () => {
    const save = vi.fn().mockResolvedValue({ id: 7, name: SHARE_DEFAULT_NAME });
    render(<PlaygroundShare fileState={() => ({ id: null, name: "main.py", dirty: true })} save={save} />);

    fireEvent.click(screen.getByTestId("button-share-file"));
    const input = (await screen.findByTestId("input-share-name")) as HTMLInputElement;
    expect(input.value).toBe(SHARE_DEFAULT_NAME);

    await act(async () => { fireEvent.click(screen.getByTestId("button-share-save")); });
    expect(save).toHaveBeenCalledWith(SHARE_DEFAULT_NAME);
    expect(actions.listOwnFileShares).toHaveBeenCalledWith(7);
    expect(await screen.findByTestId("share-panel-7")).toBeTruthy();
  });

  it("saves unsaved changes to the same file and skips the name step", async () => {
    const save = vi.fn().mockResolvedValue({ id: 3, name: "loops.py" });
    render(<PlaygroundShare fileState={() => ({ id: 3, name: "loops.py", dirty: true })} save={save} />);

    await act(async () => { fireEvent.click(screen.getByTestId("button-share-file")); });
    expect(save).toHaveBeenCalledWith();
    expect(screen.queryByTestId("input-share-name")).toBeNull();
    expect(await screen.findByTestId("share-panel-3")).toBeTruthy();
  });

  it("opens a saved, unchanged file without saving again", async () => {
    const save = vi.fn();
    render(<PlaygroundShare fileState={() => ({ id: 4, name: "done.py", dirty: false })} save={save} />);

    await act(async () => { fireEvent.click(screen.getByTestId("button-share-file")); });
    expect(save).not.toHaveBeenCalled();
    expect(await screen.findByTestId("share-panel-4")).toBeTruthy();
  });

  it("shares with a learner by ID and says where they find the file", async () => {
    actions.listOwnFileShares
      .mockResolvedValueOnce({ ok: true, shares: [] })
      .mockResolvedValueOnce({ ok: true, shares: [{ shareKey: "user:9", recipientUsername: "flowfriend" }] });
    render(<PlaygroundShare fileState={() => ({ id: 4, name: "done.py", dirty: false })} save={vi.fn()} />);

    await act(async () => { fireEvent.click(screen.getByTestId("button-share-file")); });
    fireEvent.change(await screen.findByTestId("input-share-id-4"), { target: { value: "flowfriend" } });
    await act(async () => { fireEvent.click(screen.getByTestId("button-share-id-4")); });

    expect(actions.shareOwnFileWithUser).toHaveBeenCalledWith(4, "flowfriend");
    await waitFor(() =>
      expect(screen.getByTestId("text-share-status-4").textContent).toBe(
        "Shared with flowfriend. They will find it in Files, under Shared with you.",
      ),
    );
    expect(screen.getByTestId("button-revoke-share-4-user:9")).toBeTruthy();
  });

  it("says why sharing did not start when the file is not available", async () => {
    actions.listOwnFileShares.mockResolvedValue({ ok: false, message: "That file is not available." });
    render(<PlaygroundShare fileState={() => ({ id: 5, name: "x.py", dirty: false })} save={vi.fn()} />);

    await act(async () => { fireEvent.click(screen.getByTestId("button-share-file")); });
    expect((await screen.findByTestId("dialog-share-error")).textContent).toContain("That file is not available.");
  });
});
